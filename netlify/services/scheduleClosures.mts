import { and, eq } from 'drizzle-orm';

import { db } from '../../db/index.mjs';
import { recurrencePatternClosures } from '../../db/schema.mjs';
import type { MarketClosure } from '../../src/models/market-closure.js';
import type { LocalDate } from '../../src/models/market-location.js';
import type { RecurrencePattern } from '../../src/models/recurrence-pattern.js';
import { tracedQuery } from '../lib/sentry.mjs';
import { currentLocation } from './marketLocation.mjs';
import type { ActionResult, MarketEventRow } from './marketSession.mjs';
import { recurrencePatternOf } from './recurrencePattern.mjs';
import {
	deletePendingSession,
	lockUnfinishedSession,
	sessionHasVisits,
	type Transaction,
} from './schedule.mjs';
import { lockPattern } from './schedulePattern.mjs';
import { createNextSession } from './sessionEnding.mjs';
import { scheduleSessionTimers, upcomingSessionTimers } from './sessionTimers.mjs';

type Refusal = Extract<ActionResult, { ok: false }>;

function refused(status: number, error: string): Refusal {
	return { ok: false, status, error };
}

const noPattern = refused(409, 'There is no recurring pattern to close a date of.');

async function lockedPattern(tx: Transaction): Promise<RecurrencePattern | null> {
	const location = await currentLocation(tx);
	const row = await lockPattern(tx, location.id);

	return row ? recurrencePatternOf(tx, row, location) : null;
}

/**
 * The Pending session the pattern created, if `replaces` says it should give way — locked, and
 * only if nobody has joined it. `undefined` when there is nothing to replace; a refusal when there
 * is, but guests have already joined.
 */
async function replaceablePendingSession(
	tx: Transaction,
	pattern: RecurrencePattern,
	replaces: (sessionDate: LocalDate) => boolean,
): Promise<MarketEventRow | Refusal | undefined> {
	const unfinished = await lockUnfinishedSession(tx, pattern.location.id);

	if (
		!unfinished ||
		unfinished.status !== 'scheduled' ||
		unfinished.recurrencePatternId !== pattern.id ||
		!replaces(pattern.location.localDateOf(unfinished.registrationOpensAt))
	) {
		return undefined;
	}

	if (await sessionHasVisits(tx, unfinished.id)) {
		return refused(
			409,
			`Guests have already joined the session on ${pattern.location.formatLongDate(
				pattern.location.localDateOf(unfinished.registrationOpensAt),
			)}. It has to be handled from the session itself.`,
		);
	}

	return unfinished;
}

/** Swaps the pattern's Pending session for the one the pattern now produces next. */
async function regenerate(tx: Transaction, pending: MarketEventRow, now: Date) {
	await deletePendingSession(tx, pending.id);

	return createNextSession(tx, pending.locationId, now);
}

async function armTimers(session: MarketEventRow | null) {
	if (session) {
		await scheduleSessionTimers(session, upcomingSessionTimers);
	}
}

/**
 * Closes the market on one of the pattern's dates, or changes the reason a closed date gives.
 *
 * If that date's Pending session already exists and nobody has joined it, it is replaced by the
 * pattern's next open date. Refused for a date whose registration has opened, and for a date whose
 * session guests have already joined. A one-off session on the date is left alone.
 */
export async function closeDate(closure: MarketClosure, now = new Date()): Promise<ActionResult> {
	const outcome = await tracedQuery('schedule.close_date', () =>
		db.transaction(async (tx): Promise<MarketEventRow | null | Refusal> => {
			const pattern = await lockedPattern(tx);

			if (!pattern) {
				return noPattern;
			}

			if (!pattern.fallsOn(closure.date)) {
				return refused(400, 'The recurring pattern does not occur on that date.');
			}

			if (pattern.windowOn(closure.date).registrationOpensAt <= now) {
				return refused(409, 'Registration for that date has already opened.');
			}

			const pending = await replaceablePendingSession(
				tx,
				pattern,
				(sessionDate) => sessionDate === closure.date,
			);

			if (pending && 'ok' in pending) {
				return pending;
			}

			await tx
				.insert(recurrencePatternClosures)
				.values({ recurrencePatternId: pattern.id, ...closure })
				.onConflictDoUpdate({
					target: [recurrencePatternClosures.recurrencePatternId, recurrencePatternClosures.date],
					set: { reason: closure.reason },
				});

			return pending ? regenerate(tx, pending, now) : null;
		}),
	);

	if (outcome && 'ok' in outcome) {
		return outcome;
	}

	await armTimers(outcome);

	return { ok: true };
}

/**
 * Opens a closed date again. If the pattern's Pending session falls after it — because the closure
 * had passed it over — and nobody has joined that session, it moves back to this date.
 */
export async function reopenDate(date: LocalDate, now = new Date()): Promise<ActionResult> {
	const outcome = await tracedQuery('schedule.reopen_date', () =>
		db.transaction(async (tx): Promise<MarketEventRow | null | Refusal> => {
			const pattern = await lockedPattern(tx);

			if (!pattern) {
				return noPattern;
			}

			if (!pattern.closureOn(date)) {
				return refused(404, 'The market is not closed on that date.');
			}

			const reopensInTime = pattern.windowOn(date).registrationOpensAt > now;
			const pending = reopensInTime
				? await replaceablePendingSession(tx, pattern, (sessionDate) => sessionDate > date)
				: undefined;

			if (pending && 'ok' in pending) {
				return pending;
			}

			await tx
				.delete(recurrencePatternClosures)
				.where(
					and(
						eq(recurrencePatternClosures.recurrencePatternId, pattern.id),
						eq(recurrencePatternClosures.date, date),
					),
				);

			return pending ? regenerate(tx, pending, now) : null;
		}),
	);

	if (outcome && 'ok' in outcome) {
		return outcome;
	}

	await armTimers(outcome);

	return { ok: true };
}
