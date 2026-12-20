import { randomUUID } from 'node:crypto';

import { getDeployStore } from '@netlify/blobs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '../../db/index.mjs';
import { guests, visits } from '../../db/schema.mjs';
import { isLocale, type Locale } from '../../src/locales.js';
import {
	isQrCardKind,
	type NameTagPrintJob,
	type PrintJob,
	type QrCardKind,
	type QrCardPrintJob,
} from '../../src/services/print-jobs.js';
import { isVisitTrack, type VisitTrack } from '../../src/services/visit-track.js';
import { tracedQuery } from '../lib/sentry.mjs';

/** The few operations the queue needs from a key-value store, so tests can hand it a map. */
export interface PrintQueueStorage {
	keys(prefix: string): Promise<string[]>;
	read(key: string): Promise<unknown>;
	write(key: string, value: unknown): Promise<void>;
	remove(key: string): Promise<void>;
}

export type PrintQueueOptions = {
	storage: PrintQueueStorage;
	now?: () => number;
};

const jobPrefix = 'jobs/';
const heartbeatKey = 'station/heartbeat';

/**
 * A tag older than this is dropped rather than printed: the guest has long since walked off, and a
 * station that comes back online should not print a backlog for a line that has moved on.
 */
const jobLifetimeMs = 5 * 60_000;

/** A station that has not checked in for this long is offline. Several of its 2-second polls. */
const stationTimeoutMs = 15_000;

/** What a job carries before the queue gives it an id and a time. */
type NewPrintJob<Job extends PrintJob = PrintJob> = Job extends unknown
	? Omit<Job, 'id' | 'requestedAt'>
	: never;

const nameTagSchema = z.object({
	kind: z.literal('name_tag'),
	id: z.string(),
	visitId: z.string(),
	firstName: z.string(),
	lastInitial: z.string(),
	// Defaulted for a tag a phone sent before pronunciations existed, still in the store.
	pronunciation: z.string().nullable().default(null),
	queuePosition: z.number().int().nullable(),
	// Defaulted for a tag a phone sent before priority numbers existed, still in the store.
	priorityNumber: z.number().int().nullable().default(null),
	// Defaulted for a tag a phone sent before standby existed, still in the store.
	standbyNumber: z.number().int().nullable().default(null),
	// Defaulted for a tag a phone sent before the premarket existed, still in the store.
	track: z.custom<VisitTrack>(isVisitTrack).default('lottery'),
	locale: z.custom<Locale>(isLocale),
	requestedAt: z.iso.datetime(),
});
const qrCardSchema = z.object({
	kind: z.custom<QrCardKind>(isQrCardKind),
	id: z.string(),
	locale: z.custom<Locale>(isLocale),
	standbyCode: z.string().nullable(),
	requestedAt: z.iso.datetime(),
});
/** A job stored before there were QR code cards has no kind, and is a name tag. */
const jobSchema = z.preprocess(
	(value) =>
		typeof value === 'object' && value !== null && !('kind' in value)
			? { ...value, kind: 'name_tag' }
			: value,
	z.union([nameTagSchema, qrCardSchema]),
);
const heartbeatSchema = z.object({ at: z.number().finite() });

/**
 * Name tags sent from volunteers' phones, waiting for the print station to print them.
 *
 * Built for one station per market. The station reads every waiting tag, prints them in order, and
 * removes each only after printing it — so a station that crashes mid-print prints a tag twice
 * rather than losing one, and a duplicate sticker is the cheaper failure. There is no claiming:
 * two stations would both print every tag.
 */
export class PrintQueue {
	/**
	 * A sample tag a worker sends from the dashboard to check the printer before the market opens.
	 * Number 0 and the reference code TEST (the visit id's tail) match no guest, so a stray test
	 * sticker can't be mistaken for a real one. The pronunciation line is filled so the whole
	 * layout prints.
	 */
	static readonly testTag: Omit<NameTagPrintJob, 'id' | 'requestedAt'> = {
		kind: 'name_tag',
		visitId: 'printer-test',
		firstName: 'Printer Test',
		lastInitial: '',
		pronunciation: 'PRIN-ter test',
		queuePosition: 0,
		priorityNumber: null,
		standbyNumber: null,
		track: 'lottery',
		locale: 'en',
	};

	/** Whether a tag is the sample one, which belongs to no visit and so has no history. */
	static isTestTag(tag: Pick<NameTagPrintJob, 'visitId'>): boolean {
		return tag.visitId === PrintQueue.testTag.visitId;
	}

	/** Whether a printed job was a real guest's name tag, which goes into their visit's history. */
	static isGuestTag(job: PrintJob): job is NameTagPrintJob {
		return job.kind === 'name_tag' && !PrintQueue.isTestTag(job);
	}

	private readonly storage: PrintQueueStorage;
	private readonly now: () => number;

	constructor(options: PrintQueueOptions) {
		this.storage = options.storage;
		this.now = options.now ?? (() => Date.now());
	}

	/** Queues a job. The id leads with the time so waiting jobs list in the order they were sent. */
	async enqueue<Job extends NewPrintJob>(
		job: Job,
	): Promise<Job & Pick<PrintJob, 'id' | 'requestedAt'>> {
		const now = this.now();
		const queued = {
			...job,
			id: `${String(now).padStart(15, '0')}-${randomUUID()}`,
			requestedAt: new Date(now).toISOString(),
		};

		await this.storage.write(`${jobPrefix}${queued.id}`, queued);

		return queued;
	}

	/**
	 * Queues `copies` of a QR code card, one job each, so the station prints and removes them one at
	 * a time like tags. Copies share a millisecond at most, and are alike, so their order is moot.
	 */
	async enqueueCards(
		card: Omit<QrCardPrintJob, 'id' | 'requestedAt'>,
		copies: number,
	): Promise<void> {
		for (let copy = 0; copy < copies; copy++) {
			await this.enqueue(card);
		}
	}

	/** Every job still worth printing, oldest first. Expired or unreadable entries are cleared. */
	async pending(): Promise<PrintJob[]> {
		const keys = (await this.storage.keys(jobPrefix)).sort();
		const jobs: PrintJob[] = [];

		for (const key of keys) {
			const job = jobSchema.safeParse(await this.storage.read(key));

			if (job.success && this.now() - Date.parse(job.data.requestedAt) < jobLifetimeMs) {
				jobs.push(job.data);
			} else {
				await this.storage.remove(key);
			}
		}

		return jobs;
	}

	/**
	 * Removes a printed job and hands it back, so the caller can record what printed. Null for one
	 * already gone, which is not an error: a station retrying a removal that went through.
	 */
	async complete(id: string): Promise<PrintJob | null> {
		const key = `${jobPrefix}${id}`;
		const job = jobSchema.safeParse(await this.storage.read(key));

		await this.storage.remove(key);

		return job.success ? job.data : null;
	}

	/** Records that the station just checked in. */
	async heartbeat(): Promise<void> {
		await this.storage.write(heartbeatKey, { at: this.now() });
	}

	/** Whether a station has checked in recently enough to print a tag sent now. */
	async isStationOnline(): Promise<boolean> {
		const heartbeat = heartbeatSchema.safeParse(await this.storage.read(heartbeatKey));

		return heartbeat.success && this.now() - heartbeat.data.at < stationTimeoutMs;
	}
}

/**
 * The deploy's Blobs store. Strongly consistent, as the market overview cache is, so the station
 * sees a tag the moment it is sent rather than when a CDN copy expires.
 */
function blobStorage(): PrintQueueStorage {
	const store = getDeployStore({ name: 'name-tag-printing', consistency: 'strong' });

	return {
		keys: async (prefix) => (await store.list({ prefix })).blobs.map(({ key }) => key),
		read: (key) => store.get(key, { type: 'json' }),
		write: async (key, value) => {
			await store.setJSON(key, value);
		},
		remove: (key) => store.delete(key),
	};
}

export function printQueue(): PrintQueue {
	return new PrintQueue({ storage: blobStorage() });
}

/**
 * What a visit's name tag needs, read from the database rather than taken from the phone: the
 * first name, the last name's initial, how to say the name, the place in line, and the language. Null for no such visit.
 */
export async function nameTagFor(
	visitId: string,
): Promise<Omit<NameTagPrintJob, 'id' | 'requestedAt'> | null> {
	const [row] = await tracedQuery('print_queue.read_tag', () =>
		db
			.select({
				firstName: guests.firstName,
				lastName: guests.lastName,
				pronunciation: guests.pronunciation,
				queuePosition: visits.queuePosition,
				priorityNumber: visits.priorityNumber,
				standbyNumber: visits.standbyNumber,
				track: visits.track,
				locale: guests.locale,
			})
			.from(visits)
			.innerJoin(guests, eq(guests.id, visits.guestId))
			.where(eq(visits.id, visitId))
			.limit(1),
	);

	if (!row) {
		return null;
	}

	return {
		kind: 'name_tag',
		visitId,
		firstName: row.firstName.trim(),
		lastInitial: row.lastName.trim().charAt(0).toLocaleUpperCase(),
		pronunciation: row.pronunciation?.trim() || null,
		queuePosition: row.queuePosition,
		priorityNumber: row.priorityNumber,
		standbyNumber: row.standbyNumber,
		track: row.track,
		locale: isLocale(row.locale) ? row.locale : 'en',
	};
}
