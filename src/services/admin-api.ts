import type { Locale } from '../locales.ts';
import type {
	GuestNoteCategoryRecord,
	GuestNoteDraft,
	GuestNoteRecord,
	GuestNoteRevision,
} from '../models/guest-note.ts';
import type { GuestProfileRecord, RelatedGuestRecord } from '../models/guest-profile.ts';
import type { NoShowRecord } from '../models/no-show-history.ts';
import type { PhoneNumberRecord } from '../models/phone-registrations.ts';
import type { SharedDeviceRecord } from '../models/shared-device.ts';
import type { SessionOverview } from '../stores/market-session.store.ts';
import type { AgeRange } from './ageRanges.ts';
import type { DemoRoster } from './demo-preview';
import type { ServiceProgress } from './demoScenario.ts';
import type { GuestDeletionPreview } from './guest-deletion.ts';
import type { ManualAdmission, QueuePlacement } from './guestAdmission.ts';
import type {
	HouseholdServiceEntry,
	HouseholdServiceSubmission,
	HouseholdServiceCorrection,
} from './household-service';
import type { KioskUnlockCode } from './kiosk-unlock.ts';
import { lotteryWeightFor, type LotteryWeightTier } from './lotteryWeight.ts';
import type { PrintJobSubmission, QrCardRequest } from './print-jobs.ts';
import type { SessionDeletionPreview } from './session-deletion.ts';
import type { SessionStatus } from './sessionStateMachine.ts';
import type { VisitEvent } from './visit-events.ts';
import type { VisitTrack } from './visit-track.ts';
import type { VisitCommand, VisitStatus } from './visitStateMachine.ts';

/** One visit as the queue screens render it. */
export type QueueGuest = {
	/** The visit. What a visit command acts on (`runGuestCommand`). */
	id: string;
	/**
	 * The guest the visit belongs to. What a phone claim acts on (`createGuestClaim`) — never pass
	 * one of these ids where the other is expected: one moves a visit, the other hands over a guest.
	 */
	guestId: string;
	firstName: string;
	lastName: string;
	/** How to say the guest's name, as the guest or a worker wrote it. */
	pronunciation: string | null;
	phone: string;
	householdSize: number;
	locale: Locale;
	/** With `priorityNumber` and `standbyNumber`, the guest's number — read it through `QueueNumber.of`. */
	queuePosition: number | null;
	priorityNumber: number | null;
	/** A standby guest's S number; absent from older responses. */
	standbyNumber?: number | null;
	/** Where the guest stands in line — sort with `LineOrder.compare`. */
	queueFront: boolean;
	queueOrder: number | null;
	calledAt: string | null;
	status: VisitStatus;
	/**
	 * A `premarket` volunteer shopped before the line: served, with no number, outside the draw. A
	 * `postmarket` guest is on standby, after the line.
	 */
	track: VisitTrack;
};

/** A queue guest together with the session they belong to, as the admin endpoints return them. */
export type AdminGuest = QueueGuest & { marketEventId: string | null };

/** What a worker can change about a guest from an open ticket. Empty text clears it. */
export type GuestDetails = { pronunciation: string };

/** One registration question, as the question bank edits it. */
export type Question = {
	id?: string;
	prompt: string;
	type: 'text' | 'scale';
	required: boolean;
};

/** What the manual guest form collects for a guest a worker adds by hand. */
export type ManualGuest = {
	firstName: string;
	lastName: string;
	ageRange: AgeRange | '';
	householdSize: string | number;
	childrenCount: string | number;
	seniorsCount: string | number;
	phone: string;
	queuePlacement: QueuePlacement;
	admission: ManualAdmission;
	lotteryWeightTier: LotteryWeightTier;
};

/** The records a manual add created: the visit (none when only details were saved), and the guest. */
export type AddedGuest = { id: string | null; guestId: string };

/**
 * A guest on record who has never had a visit — someone who only saved their details through
 * `/signup`, or whom a worker added without admitting them to a session. With no visit, every
 * visit field is `null`, and `guestId` is the only identifier.
 */
export type UnvisitedGuest = Omit<
	AdminGuest,
	| 'id'
	| 'status'
	| 'householdSize'
	| 'queuePosition'
	| 'priorityNumber'
	| 'queueFront'
	| 'queueOrder'
	| 'calledAt'
	| 'marketEventId'
	| 'track'
> & {
	id: null;
	guestId: string;
	status: null;
	householdSize: null;
	queuePosition: null;
	priorityNumber: null;
	queueFront: null;
	queueOrder: null;
	calledAt: null;
	marketEventId: null;
	track: null;
};

/** A guest's latest visit, or the guest alone when they have none: what a database row acts on. */
export type DatabaseGuest = QueueGuest | UnvisitedGuest;

/** What a guest's whole record adds up to, across every visit and staff note. */
export type GuestRecordTotals = {
	visitCount: number;
	servedCount: number;
	noShowCount: number;
	/** The `YYYY-MM-DD` date of the guest's latest visit; null for a guest who has had none. */
	lastVisitDate: string | null;
	noteCount: number;
	/** The category of the guest's newest note; null when it has none, or they have no notes. */
	latestNoteCategory: string | null;
};

/** One row of the guest database: a guest, their latest visit (if any), and their totals. */
export type GuestSummary = (AdminGuest | UnvisitedGuest) & GuestRecordTotals;

/**
 * A code a worker shows as a QR code. `expiresAt` is an ISO timestamp; `replacesDevice` says the
 * guest is already on another phone, which loses the record once this code is scanned.
 */
export type GuestClaimCode = { token: string; expiresAt: string; replacesDevice: boolean };

/** The market event as the admin screens render it. */
export type AdminMarketEvent = {
	id: string;
	registrationOpensAt: string;
	registrationClosesAt: string;
	capacity: number;
	status: SessionStatus;
};

/** A finished session as the history view renders it. */
export type HistoricalEvent = AdminMarketEvent & { guestCount: number };

export type AdminApiOptions = {
	/** Supplies authentication headers without coupling this module to Auth0. */
	requestHeaders?: () => HeadersInit | Promise<HeadersInit>;
	request?: typeof fetch;
};

/**
 * Every call the admin screens make to the market API.
 *
 * This exists so the admin area gets the same separation the guest side already has in
 * `guestVisitApi.ts`: endpoints, request shapes, and response parsing live here, and the stores
 * and components above deal in domain types rather than in `fetch`.
 */
/** A request the server refused, carrying the server's own explanation when it gave one. */
export class AdminRequestError extends Error {
	constructor(
		label: string,
		/** The response's `error`, written for a worker to read. */
		readonly reason: string | null,
	) {
		super(label);
		this.name = 'AdminRequestError';
	}

	/** Reads the `{ error }` body the API answers a refusal with, tolerating any other body. */
	static async from(response: Response, label: string): Promise<AdminRequestError> {
		const body: unknown = await response.json().catch(() => null);
		const reason =
			typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
				? body.error
				: null;

		return new AdminRequestError(label, reason);
	}
}

export class AdminApi {
	private readonly requestHeaders: () => HeadersInit | Promise<HeadersInit>;
	private readonly request: typeof fetch;

	constructor(options: AdminApiOptions = {}) {
		this.requestHeaders = options.requestHeaders ?? (() => ({}));
		this.request = options.request ?? ((input, init) => fetch(input, init));
	}

	/** Every guest on record, one summary each, optionally narrowed by a free-text search. */
	async listAllGuests(search = ''): Promise<GuestSummary[]> {
		const params = new URLSearchParams({ scope: 'all' });

		if (search.trim()) {
			params.set('q', search.trim());
		}

		return this.readJson<GuestSummary[]>(await this.get(`/api/admin/guests?${params}`), 'guests');
	}

	/** One guest's record for their profile: who they are and every visit, newest first. */
	async getGuestProfile(guestId: string): Promise<GuestProfileRecord> {
		return this.readOrRefuse<GuestProfileRecord>(
			await this.get(`/api/admin/guests/${encodeURIComponent(guestId)}`),
			'guest_profile',
		);
	}

	/** The other records likely the same person as a guest, or in their household. */
	async listRelatedGuests(guestId: string): Promise<RelatedGuestRecord[]> {
		return this.readOrRefuse<RelatedGuestRecord[]>(
			await this.get(`/api/admin/guests/${encodeURIComponent(guestId)}/related`),
			'related_guests',
		);
	}

	/** Every phone number with more than one registration, and each registration made with it. */
	async listPhoneNumbers(): Promise<PhoneNumberRecord[]> {
		return this.readOrRefuse<PhoneNumberRecord[]>(
			await this.get('/api/admin/guest-diagnostics/phone-numbers'),
			'phone_numbers',
		);
	}

	/** Every phone that has held records for guests with different names. */
	async listSharedDevices(): Promise<SharedDeviceRecord[]> {
		return this.readOrRefuse<SharedDeviceRecord[]>(
			await this.get('/api/admin/guest-diagnostics/shared-phones'),
			'shared_phones',
		);
	}

	/** Everyone who has missed more than one session they had a place in. */
	async listFrequentNoShows(): Promise<NoShowRecord[]> {
		return this.readOrRefuse<NoShowRecord[]>(
			await this.get('/api/admin/guest-diagnostics/no-shows'),
			'no_shows',
		);
	}

	/** The guests attached to one session. */
	async listSessionGuests(marketEventId: string): Promise<AdminGuest[]> {
		const params = new URLSearchParams({ marketEventId });

		return this.readJson<AdminGuest[]>(
			await this.get(`/api/admin/guests?${params}`),
			'session-guests',
		);
	}

	/** Sessions that have finished, for the history screen. */
	/** Sends a visit's name tag to the print station. Says so when no station is online to print it. */
	async sendNameTag(visitId: string): Promise<PrintJobSubmission> {
		return this.readJson<PrintJobSubmission>(
			await this.send('POST', '/api/admin/print-jobs', { visitId }),
			'print_job',
		);
	}

	/** Sends a sample name tag to the print station, to check the label printer. */
	async sendTestNameTag(): Promise<PrintJobSubmission> {
		return this.readJson<PrintJobSubmission>(
			await this.send('POST', '/api/admin/print-jobs/test', {}),
			'print_job',
		);
	}

	/** Sends QR code cards to the print station, to print upright on its labels. */
	async sendQrCards(request: QrCardRequest): Promise<PrintJobSubmission> {
		return this.readJson<PrintJobSubmission>(
			await this.send('POST', '/api/admin/print-jobs/cards', request),
			'print_job',
		);
	}

	/** Whether a print station is online to take name tags. */
	async isPrintStationOnline(): Promise<boolean> {
		const { online } = await this.readJson<{ online: boolean }>(
			await this.get('/api/admin/print-station'),
			'print_station',
		);

		return online;
	}

	/** A code that unlocks a room display for the next five to ten minutes. */
	async issueKioskUnlockCode(): Promise<KioskUnlockCode> {
		return this.readJson<KioskUnlockCode>(
			await this.send('POST', '/api/admin/kiosk/unlock-codes', {}),
			'kiosk_unlock_code',
		);
	}

	/** One visit's history, oldest first. */
	async listVisitEvents(visitId: string): Promise<VisitEvent[]> {
		const { events } = await this.readJson<{ events: VisitEvent[] }>(
			await this.get(`/api/admin/visits/${encodeURIComponent(visitId)}/events`),
			'visit_events',
		);

		return events;
	}

	async listHistory(): Promise<HistoricalEvent[]> {
		return this.readJson<HistoricalEvent[]>(
			await this.get('/api/admin/market?view=history'),
			'history',
		);
	}

	/** Moves one guest through the visit lifecycle — calling, serving, marking a no-show. */
	/**
	 * Runs a visit command. `placement` says where `return_to_queue` puts the guest; without one they
	 * go back to the place they had.
	 */
	async runGuestCommand(
		id: string,
		command: VisitCommand,
		placement?: QueuePlacement,
	): Promise<void> {
		this.assertOk(
			await this.send('PATCH', '/api/admin/guests', { id, command, placement }),
			'command',
		);
	}

	/**
	 * Adds a guest by hand. `marketEventId` names the session to attach them to: the live one for
	 * a walk-in, or a finished one when the history view records someone served outside the app.
	 */
	async addGuest(
		guest: ManualGuest,
		context: { marketEventId: string | null; locale: Locale },
	): Promise<AddedGuest> {
		const response = await this.send('POST', '/api/admin/guests', {
			...guest,
			// The form speaks in named tiers; the API takes the multiplier behind one.
			lotteryWeight: lotteryWeightFor(guest.lotteryWeightTier),
			locale: context.locale,
			marketEventId: context.marketEventId,
			answers: {},
			source: 'admin',
		});

		// The dialog has closed by the time this answers, so the server's reason is all a worker
		// has to go on when it refuses the guest.
		if (!response.ok) {
			throw await AdminRequestError.from(response, 'guest');
		}

		const { id, guestId } = (await response.json()) as AddedGuest;

		return { id, guestId };
	}

	/** Saves a worker's edits to a guest's pronunciation and notes. */
	async updateGuestDetails(guestId: string, details: GuestDetails): Promise<void> {
		this.assertOk(
			await this.send('PATCH', `/api/admin/guests/${encodeURIComponent(guestId)}`, details),
			'guest_details',
		);
	}

	/** A guest's staff notes, oldest first, each saying whether this worker may change it. */
	async listGuestNotes(guestId: string): Promise<GuestNoteRecord[]> {
		return this.readJson<GuestNoteRecord[]>(
			await this.get(`/api/admin/guests/${encodeURIComponent(guestId)}/notes`),
			'guest_notes',
		);
	}

	async addGuestNote(guestId: string, draft: GuestNoteDraft): Promise<GuestNoteRecord> {
		return this.readOrRefuse<GuestNoteRecord>(
			await this.send('POST', `/api/admin/guests/${encodeURIComponent(guestId)}/notes`, draft),
			'guest_note',
		);
	}

	async reviseGuestNote(noteId: string, revision: GuestNoteRevision): Promise<GuestNoteRecord> {
		return this.readOrRefuse<GuestNoteRecord>(
			await this.send('PATCH', `/api/admin/guest-notes/${encodeURIComponent(noteId)}`, revision),
			'guest_note',
		);
	}

	async deleteGuestNote(noteId: string): Promise<void> {
		const response = await this.send(
			'DELETE',
			`/api/admin/guest-notes/${encodeURIComponent(noteId)}`,
			{},
		);

		if (!response.ok) {
			throw await AdminRequestError.from(response, 'guest_note');
		}
	}

	/** Every note category, offered ones first. */
	async listGuestNoteCategories(): Promise<GuestNoteCategoryRecord[]> {
		return this.readJson<GuestNoteCategoryRecord[]>(
			await this.get('/api/admin/guest-note-categories'),
			'guest_note_categories',
		);
	}

	async addGuestNoteCategory(label: string): Promise<GuestNoteCategoryRecord> {
		return this.readOrRefuse<GuestNoteCategoryRecord>(
			await this.send('POST', '/api/admin/guest-note-categories', { label }),
			'guest_note_category',
		);
	}

	/** Renames a category, or retires (`archived: true`) or restores it. */
	async changeGuestNoteCategory(
		categoryId: string,
		change: { label?: string; archived?: boolean },
	): Promise<GuestNoteCategoryRecord> {
		return this.readOrRefuse<GuestNoteCategoryRecord>(
			await this.send(
				'PATCH',
				`/api/admin/guest-note-categories/${encodeURIComponent(categoryId)}`,
				change,
			),
			'guest_note_category',
		);
	}

	/** What permanently deleting a guest would remove, for the admin to read before confirming. */
	async previewGuestDeletion(guestId: string): Promise<GuestDeletionPreview> {
		return this.readJson<GuestDeletionPreview>(
			await this.get(`/api/admin/guests/${encodeURIComponent(guestId)}/deletion`),
			'guest_deletion',
		);
	}

	/**
	 * Permanently deletes a guest. `phone` is the number the admin typed to confirm, which the server
	 * checks again; a refusal carries its reason, written for the admin to read.
	 */
	async deleteGuest(guestId: string, phone: string): Promise<void> {
		const response = await this.send('DELETE', `/api/admin/guests/${encodeURIComponent(guestId)}`, {
			phone,
		});

		if (!response.ok) {
			throw await AdminRequestError.from(response, 'guest_deletion');
		}
	}

	/** What permanently deleting a finished test session would remove, read before confirming. */
	async previewSessionDeletion(marketEventId: string): Promise<SessionDeletionPreview> {
		return this.readJson<SessionDeletionPreview>(
			await this.get(`/api/admin/sessions/${encodeURIComponent(marketEventId)}/deletion`),
			'session_deletion',
		);
	}

	/**
	 * Permanently deletes a finished session. `confirmation` is the session's date and start time as
	 * typed, which the server checks; `force` also removes the warehouse snapshots covering it, which
	 * otherwise block the deletion. A refusal carries its reason, written for the steward to read.
	 */
	async deleteSession(
		marketEventId: string,
		confirmation: string,
		{ force = false }: { force?: boolean } = {},
	): Promise<void> {
		const response = await this.send(
			'DELETE',
			`/api/admin/sessions/${encodeURIComponent(marketEventId)}`,
			{ confirmation, force },
		);

		if (!response.ok) {
			throw await AdminRequestError.from(response, 'session_deletion');
		}
	}

	/**
	 * Sets the status a visit in an ended session should have had. `fromStatus` is the status the
	 * list showed; the server refuses if it has changed since. A refusal carries its reason.
	 */
	async correctVisitStatus(
		marketEventId: string,
		visitId: string,
		correction: { fromStatus: VisitStatus; status: VisitStatus },
	): Promise<void> {
		const response = await this.send(
			'PATCH',
			`/api/admin/sessions/${encodeURIComponent(marketEventId)}/visits/${encodeURIComponent(visitId)}`,
			correction,
		);

		if (!response.ok) {
			throw await AdminRequestError.from(response, 'status_correction');
		}
	}

	/**
	 * A single-use code that lets a guest take their record onto their own phone. Resolves to `null`
	 * when this worker may not do that for this guest — only a manager may for one who was not just
	 * added, or who is already on a phone.
	 */
	async createGuestClaim(guestId: string): Promise<GuestClaimCode | null> {
		const response = await this.send('POST', '/api/admin/guest-claims', { guestId });

		if (response.status === 403 || response.status === 409) {
			return null;
		}

		return this.readJson<GuestClaimCode>(response, 'guest-claim');
	}

	/** Calls the next `count` waiting guests forward. Resolves to the visit ids actually called. */
	async callNext(count: number): Promise<string[]> {
		const response = await this.send('POST', '/api/admin/queue', { action: 'call_next', count });
		const { called } = await this.readJson<{ called: string[] }>(response, 'call_next');

		return called;
	}

	/**
	 * Serves a called guest and calls the next one in line, in one transaction on the server.
	 * Resolves to the visits called — empty when nobody was waiting.
	 */
	async serveAndCallNext(visitId: string): Promise<string[]> {
		const response = await this.send('POST', '/api/admin/queue', {
			action: 'serve_and_call_next',
			visitId,
		});
		const { called } = await this.readJson<{ called: string[] }>(response, 'serve_and_call_next');

		return called;
	}

	/** Sends a push and SMS broadcast. Resolves to how many recipients it was queued for. */
	async sendBroadcast(message: { title: string; body: string }): Promise<number> {
		const response = await this.send('POST', '/api/admin/broadcast', message);
		const { queued } = await this.readJson<{ queued: number }>(response, 'broadcast');

		return queued;
	}

	/** Whether the deployment will serve demo data at all. */
	async isDemoDataEnabled(): Promise<boolean> {
		try {
			const response = await this.get('/api/admin/demo-data');

			return response.ok ? (await response.json()).enabled === true : false;
		} catch {
			return false;
		}
	}

	/** Replaces the current session with fake data staged at `stage`. Destructive. */
	async loadDemoScenario(
		stage: SessionStatus,
		serviceProgress?: ServiceProgress,
	): Promise<SessionOverview & { demoRoster: DemoRoster }> {
		const response = await this.send('POST', '/api/admin/demo-data', { stage, serviceProgress });

		return this.readJson<SessionOverview & { demoRoster: DemoRoster }>(response, 'demo-data');
	}

	async householdServiceEntries(marketEventId: string): Promise<HouseholdServiceEntry[]> {
		return this.readJson(
			await this.get(
				`/api/admin/household-service?marketEventId=${encodeURIComponent(marketEventId)}`,
			),
			'household-service',
		);
	}

	async recordHouseholdService(
		submission: HouseholdServiceSubmission,
	): Promise<HouseholdServiceEntry> {
		return this.readJson(
			await this.send('POST', '/api/admin/household-service', submission),
			'household-service',
		);
	}

	async correctHouseholdService(
		id: string,
		correction: HouseholdServiceCorrection,
	): Promise<HouseholdServiceEntry> {
		return this.readJson(
			await this.send(
				'PATCH',
				`/api/admin/household-service/${encodeURIComponent(id)}`,
				correction,
			),
			'household-service',
		);
	}

	private async get(url: string): Promise<Response> {
		return this.request(url, { headers: await this.requestHeaders() });
	}

	private async send(
		method: 'POST' | 'PATCH' | 'DELETE',
		url: string,
		body: object,
	): Promise<Response> {
		const headers = new Headers(await this.requestHeaders());

		headers.set('Content-Type', 'application/json');

		return this.request(url, { method, headers, body: JSON.stringify(body) });
	}

	private assertOk(response: Response, label: string): void {
		if (!response.ok) {
			throw new Error(label);
		}
	}

	/** Like `readJson`, but a refusal carries the server's reason as an `AdminRequestError`. */
	private async readOrRefuse<T>(response: Response, label: string): Promise<T> {
		if (!response.ok) {
			throw await AdminRequestError.from(response, label);
		}

		return (await response.json()) as T;
	}

	private async readJson<T>(response: Response, label: string): Promise<T> {
		this.assertOk(response, label);

		return (await response.json()) as T;
	}
}
