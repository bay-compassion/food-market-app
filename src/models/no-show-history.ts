import { GuestReconciliation } from './guest-reconciliation.ts';

/**
 * Who marked a no-show: staff, or the session closing because nobody had marked the visit.
 * `unknown` for a visit older than the visit history, which has no record of it.
 */
export type NoShowMarker = 'staff' | 'close' | 'unknown';

/** One visit to an ended session that was served or missed. */
export type AttendanceVisit = {
	guestId: string;
	firstName: string;
	lastName: string;
	phone: string;
	marketEventId: string;
	/** When the session's registration opened, as an ISO timestamp: the day of the market. */
	sessionOpensAt: string;
	status: 'served' | 'no_show';
	/** Who marked the no-show; means nothing for a served visit. */
	markedBy: NoShowMarker;
};

/** A session a person missed. */
export type MissedSession = {
	marketEventId: string;
	sessionOpensAt: string;
	markedBy: NoShowMarker;
	/** The guest record they were expected under. */
	guestId: string;
};

/** A person who was called and did not come, more than once. */
export type NoShowRecord = {
	/** The record they used most recently, which is the one to open. */
	guestId: string;
	firstName: string;
	lastName: string;
	phone: string;
	/** Newest first. */
	missed: MissedSession[];
	/** The sessions they had a place in and that ended: missed and served together. */
	expectedCount: number;
};

/**
 * Who has repeatedly had a place in line and not come for it.
 *
 * Counted by person rather than by guest record, since one person routinely holds several (see
 * `GuestReconciliation`), and once per session: someone served under one record did come, whatever
 * became of another. Sessions they were not drawn for, or cancelled, are neither for nor against.
 */
export class NoShowHistory {
	/** Missing one market happens to anyone; the list starts at the second. */
	static readonly minimumMissed = 2;

	constructor(
		private readonly visits: readonly AttendanceVisit[],
		private readonly people: GuestReconciliation,
	) {}

	/** The people who have missed enough sessions to list, the most missed first. */
	get frequent(): NoShowRecord[] {
		return this.byPerson
			.map((visits) => NoShowHistory.recordOf(visits))
			.filter(({ missed }) => missed.length >= NoShowHistory.minimumMissed)
			.sort(
				(a, b) =>
					b.missed.length - a.missed.length ||
					a.expectedCount - b.expectedCount ||
					b.missed[0]!.sessionOpensAt.localeCompare(a.missed[0]!.sessionOpensAt),
			);
	}

	private get byPerson(): AttendanceVisit[][] {
		const byPerson = new Map<string, AttendanceVisit[]>();

		for (const visit of this.visits) {
			const person = this.people.personOf(visit.guestId);

			byPerson.set(person, [...(byPerson.get(person) ?? []), visit]);
		}

		return [...byPerson.values()];
	}

	private static recordOf(visits: AttendanceVisit[]): NoShowRecord {
		const newestFirst = [...visits].sort((a, b) =>
			b.sessionOpensAt.localeCompare(a.sessionOpensAt),
		);
		const { guestId, firstName, lastName, phone } = newestFirst[0]!;
		const sessions = new Map<string, AttendanceVisit>();

		for (const visit of newestFirst) {
			const known = sessions.get(visit.marketEventId);

			if (!known || NoShowHistory.outranks(visit, known)) {
				sessions.set(visit.marketEventId, visit);
			}
		}

		return {
			guestId,
			firstName,
			lastName,
			phone,
			missed: [...sessions.values()]
				.filter(({ status }) => status === 'no_show')
				.map((visit) => ({
					marketEventId: visit.marketEventId,
					sessionOpensAt: visit.sessionOpensAt,
					markedBy: visit.markedBy,
					guestId: visit.guestId,
				})),
			expectedCount: sessions.size,
		};
	}

	/** Of two visits to one session: being served settles it, then a no-show a worker marked. */
	private static outranks(visit: AttendanceVisit, known: AttendanceVisit): boolean {
		if (visit.status !== known.status) {
			return visit.status === 'served';
		}

		return known.markedBy !== 'staff' && visit.markedBy === 'staff';
	}
}
