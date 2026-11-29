import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';

import { db } from '../../db/index.mjs';
import { marketEvents, registrationQuestions, visits } from '../../db/schema.mjs';
import type { MarketClosure } from '../../src/models/market-closure.js';
import type { MarketLocation } from '../../src/models/market-location.js';
import type { NextRegistrationWindow } from '../../src/models/next-registration.js';
import type { RecurrencePattern } from '../../src/models/recurrence-pattern.js';
import { SessionTimeline } from '../../src/models/session-timeline.js';
import { tracedQuery } from '../lib/sentry.mjs';
import { locationById } from './marketLocation.mjs';
import { requestNotificationDispatch } from './notificationDispatch.mjs';
import { queueNotification } from './notifications.mjs';
import { notificationsEnabled } from './pushNotifications.mjs';
import { locationPattern } from './recurrencePattern.mjs';
import { endSession } from './sessionEnding.mjs';
import { scheduleSessionTimersQuietly, upcomingSessionTimers } from './sessionTimers.mjs';

export type MarketEventRow = typeof marketEvents.$inferSelect;

export type ActionResult = { ok: true } | { ok: false; status: number; error: string };

async function getLatestActiveEvent() {
	const [event] = await tracedQuery('market_session.latest_active_event', () =>
		db
			.select()
			.from(marketEvents)
			.where(ne(marketEvents.status, 'ended'))
			.orderBy(desc(marketEvents.createdAt))
			.limit(1),
	);

	return event ?? null;
}

/**
 * Fetches the current market event, lazily transitioning its status (e.g. to
 * `registration_closed`) if wall-clock time has passed it by. Note: this means a plain,
 * unauthenticated `GET /api/market` can trigger a database write as a side effect of a read.
 * It's guarded by an optimistic-concurrency `WHERE`, so it's race-safe, but callers/tests should
 * not assume this is a pure read.
 *
 * An overdue auto-close is applied here too, so a lost timer heals the next time anyone opens the
 * app — and like any auto-close it creates the pattern's next session. A read never creates a
 * session on its own, though: with no session at all (after a reset) it returns `null`. Nor does it
 * ever draw the lottery, which is irreversible and notifies every registered guest.
 */
export async function getCurrentEvent() {
	let event = await getLatestActiveEvent();

	if (!event) {
		return null;
	}

	const now = new Date();

	if (new SessionTimeline(event).isOverdueForAutoClose(now)) {
		const overdue = event;
		const { nextSession } = await tracedQuery('market_session.auto_close', () =>
			db.transaction((tx) => endSession(tx, overdue, 'auto_close', now)),
		);

		if (nextSession) {
			await scheduleSessionTimersQuietly(nextSession, upcomingSessionTimers);
		}

		event = nextSession ?? (await getLatestActiveEvent());

		if (!event) {
			return null;
		}
	}

	const automaticStatus = new SessionTimeline(event).statusAt(now);

	if (automaticStatus !== event.status) {
		// `event` is a `let` reassigned below, so TypeScript drops its non-null narrowing inside the
		// transaction closure. Capturing it as a const keeps the narrowing without changing behaviour.
		const current = event;
		const graceEndsAt = new SessionTimeline(current).graceDeadline;
		const transition = await tracedQuery('market_session.apply_automatic_status', () =>
			db.transaction(async (tx) => {
				const [changed] = await tx
					.update(marketEvents)
					.set({
						status: automaticStatus,
						...(automaticStatus === 'registration_closed' || automaticStatus === 'lottery_pending'
							? { registrationGraceEndsAt: graceEndsAt }
							: {}),
					})
					.where(and(eq(marketEvents.id, current.id), eq(marketEvents.status, current.status)))
					.returning();

				const notificationQueued = Boolean(
					changed &&
					(current.status === 'scheduled' || current.status === 'registration_open') &&
					(automaticStatus === 'registration_closed' || automaticStatus === 'lottery_pending') &&
					notificationsEnabled(),
				);

				if (notificationQueued) {
					const registrations = await tx
						.select({ visitId: visits.id })
						.from(visits)
						.where(and(eq(visits.marketEventId, current.id), eq(visits.status, 'registered')));

					await queueNotification(
						tx,
						registrations.map(({ visitId }) => visitId),
						'registration_closed',
						'registration_closed',
					);
				}

				return { changed, notificationQueued };
			}),
		);

		// The draw can only be timed once the grace deadline is known, which is this moment.
		if (transition.changed && transition.changed.status !== 'registration_open') {
			await scheduleSessionTimersQuietly(transition.changed, ['lottery_draw']);
		}

		if (transition.notificationQueued) {
			await requestNotificationDispatch({
				marketEventId: current.id,
				types: ['registration_closed'],
			});
		}

		event = transition.changed ?? (await getLatestActiveEvent()) ?? current;
	}

	return event;
}

/**
 * When registration next opens, for the guest's copy to name the day: the session itself while it
 * is still to open, otherwise the pattern's next occurrence after it, passing over closed dates.
 * That next session is only created once this one ends, so on market day it is worked out rather
 * than looked up. `null` for a one-off session with no pattern to follow.
 */
function nextRegistrationAfter(
	event: MarketEventRow,
	location: MarketLocation,
	pattern: RecurrencePattern | null,
): NextRegistrationWindow | null {
	const next =
		event.status === 'scheduled'
			? event
			: (pattern?.nextOccurrence(event.registrationOpensAt) ?? null);

	return next
		? {
				registrationOpensAt: next.registrationOpensAt.toISOString(),
				registrationClosesAt: next.registrationClosesAt.toISOString(),
				timeZone: location.timeZone,
			}
		: null;
}

/**
 * The closures a guest should hear about: from today up to the day registration next opens — the
 * Saturdays they might otherwise come for. A closure further off is told once the session before it
 * ends.
 */
function upcomingClosures(
	location: MarketLocation,
	pattern: RecurrencePattern | null,
	nextRegistration: NextRegistrationWindow | null,
	now: Date,
): MarketClosure[] {
	const until = nextRegistration
		? location.localDateOf(new Date(nextRegistration.registrationOpensAt))
		: null;

	return (pattern?.closuresFrom(location.localDateOf(now)) ?? []).filter(
		({ date }) => until === null || date < until,
	);
}

export async function marketOverview(now = new Date()) {
	const event = await getCurrentEvent();

	if (!event) {
		return { event: null, questions: [], counts: {} as Record<string, number>, closures: [] };
	}

	const questions = await tracedQuery('market_session.overview_questions', () =>
		db
			.select()
			.from(registrationQuestions)
			.where(eq(registrationQuestions.marketEventId, event.id))
			.orderBy(asc(registrationQuestions.position)),
	);

	// The line's progress counts the line only: premarket volunteers are reported on their own.
	const rows = await tracedQuery('market_session.overview_counts', () =>
		db
			.select({
				status: visits.status,
				track: visits.track,
				count: sql<number>`count(*)::int`,
			})
			.from(visits)
			.where(eq(visits.marketEventId, event.id))
			.groupBy(visits.status, visits.track),
	);
	const line = rows.filter((row) => row.track === 'lottery');
	const location = await locationById(db, event.locationId);
	const pattern = await locationPattern(db, event.locationId, location);
	const nextRegistration = nextRegistrationAfter(event, location, pattern);

	const timeline = new SessionTimeline(event);

	return {
		event: {
			...event,
			lotteryDrawsAt: timeline.lotteryDrawsAt,
			autoClosesAt: timeline.autoClosesAt,
		},
		nextRegistration,
		closures: upcomingClosures(location, pattern, nextRegistration, now),
		questions,
		counts: Object.fromEntries(line.map((row) => [row.status, row.count])),
		premarketCount: rows
			.filter((row) => row.track === 'premarket' && row.status === 'served')
			.reduce((total, row) => total + row.count, 0),
	};
}

export async function marketHistory() {
	const events = await tracedQuery('market_session.history_events', () =>
		db
			.select()
			.from(marketEvents)
			.where(eq(marketEvents.status, 'ended'))
			.orderBy(desc(marketEvents.createdAt))
			.limit(100),
	);

	if (!events.length) {
		return [];
	}

	const rows = await tracedQuery('market_session.history_counts', () =>
		db
			.select({ marketEventId: visits.marketEventId, count: sql<number>`count(*)::int` })
			.from(visits)
			.where(
				inArray(
					visits.marketEventId,
					events.map(({ id }) => id),
				),
			)
			.groupBy(visits.marketEventId),
	);

	const guestCounts = new Map(rows.map((row) => [row.marketEventId, row.count]));

	return events.map((event) => ({
		...event,
		guestCount: guestCounts.get(event.id) ?? 0,
	}));
}
