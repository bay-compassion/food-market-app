import { and, eq, inArray, sql } from 'drizzle-orm';

import { db } from '../../db/index.mjs';
import { marketEvents, visits } from '../../db/schema.mjs';
import { DrawPool } from '../../src/models/draw-pool.js';
import { LineOrder } from '../../src/models/line-order.js';
import { SessionTimeline } from '../../src/models/session-timeline.js';
import {
	canRunSessionCommand,
	sessionCommandTarget,
} from '../../src/services/sessionStateMachine.js';
import { tracedQuery } from '../lib/sentry.mjs';
import { settleDrawOdds } from './draw-odds.mjs';
import type { ActionResult, MarketEventRow } from './marketSession.mjs';
import { queueNotification } from './notifications.mjs';
import { notificationsEnabled } from './pushNotifications.mjs';
import { recordVisitEvents, systemActor } from './visit-events.mjs';

/**
 * Orders visits for the draw, giving a heavier `lotteryWeight` proportionally better odds of
 * landing near the front.
 *
 * Each visit gets the key `random^(1/weight)` and the list is sorted by that key, descending.
 * Sorting by that key is equivalent to drawing entries one at a time without replacement, each
 * time in proportion to the weights still in the pool (Efraimidis–Spirakis), so a visit weighted 2
 * really is twice as likely as a 1 to come out ahead — not merely sorted ahead of it.
 *
 * With every weight left at the default 1 this is a plain uniform shuffle.
 */
export function weightedShuffle<T extends { lotteryWeight: number }>(items: T[]) {
	return items
		.map((item) => {
			const random = crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

			return { item, key: random ** (1 / Math.max(1, item.lotteryWeight)) };
		})
		.sort((first, second) => second.key - first.key)
		.map(({ item }) => item);
}

export async function runLottery(
	event: MarketEventRow,
	shuffleFn: <T extends { lotteryWeight: number }>(items: T[]) => T[] = weightedShuffle,
	expectedDrawAt?: string,
): Promise<ActionResult> {
	if (!canRunSessionCommand(event.status, 'run_lottery')) {
		return {
			ok: false,
			status: 409,
			error: 'The lottery can only run after the registration grace period ends.',
		};
	}
	const lotteryTarget = sessionCommandTarget('run_lottery');

	if (!lotteryTarget) {
		return { ok: false, status: 500, error: 'The lottery transition is not configured.' };
	}

	const completed = await tracedQuery('market_session.run_lottery', () =>
		db
			.transaction(async (tx) => {
				// Registration takes this same row lock before its final eligibility check. Once this
				// transaction observes `lottery_pending`, no late visit can enter the frozen pool.
				const [lockedEvent] = await tx
					.select()
					.from(marketEvents)
					.where(eq(marketEvents.id, event.id))
					.limit(1)
					.for('update');

				if (!lockedEvent || lockedEvent.status !== 'lottery_pending') {
					throw new Error('INVALID_SESSION_TRANSITION');
				}

				if (
					expectedDrawAt &&
					new SessionTimeline(lockedEvent).lotteryDrawsAt?.toISOString() !== expectedDrawAt
				) {
					throw new Error('INVALID_SESSION_TRANSITION');
				}

				const registrations = await tx
					.select({
						id: visits.id,
						guestId: visits.guestId,
						lotteryWeight: visits.lotteryWeight,
						source: visits.source,
						normalizedPhone: visits.normalizedPhone,
						createdAt: visits.createdAt,
					})
					.from(visits)
					.where(and(eq(visits.marketEventId, event.id), eq(visits.status, 'registered')));
				const pool = new DrawPool(registrations);
				const repeats = pool.repeats.map(({ id }) => id);
				const shuffled = shuffleFn(await settleDrawOdds(tx, lockedEvent, pool.entrants));
				// A worker can place a guest straight into the line before the draw. Those guests are
				// already `waiting`, so they use capacity and the winners queue behind them.
				const [line] = await tx
					.select({
						waiting: sql<number>`count(*) FILTER (WHERE ${visits.status} = 'waiting' AND ${visits.track} = 'lottery')::int`,
						highestNumber: sql<number | null>`max(${visits.queuePosition})`,
						highestOrder: sql<number | null>`max(${visits.queueOrder})`,
					})
					.from(visits)
					.where(eq(visits.marketEventId, event.id));
				const reservedCount = line?.waiting ?? 0;
				const remainingCapacity = Math.max(0, lockedEvent.capacity - reservedCount);
				const selectedRegistrations = shuffled.slice(0, remainingCapacity);
				const placements = new LineOrder({
					highestNumber: line?.highestNumber ?? null,
					highestPriorityNumber: null,
					highestOrder: line?.highestOrder ?? null,
					othersWaiting: reservedCount,
				}).draw(selectedRegistrations.length);
				const selected = selectedRegistrations.map(({ id }) => id);
				const notPlaced = shuffled.slice(remainingCapacity).map(({ id }) => id);

				const [started] = await tx
					.update(marketEvents)
					.set({ status: lotteryTarget })
					.where(and(eq(marketEvents.id, event.id), eq(marketEvents.status, 'lottery_pending')))
					.returning({ id: marketEvents.id });

				if (!started) {
					throw new Error('INVALID_SESSION_TRANSITION');
				}

				if (selected.length) {
					const positions = selectedRegistrations.map(
						(registration, index) =>
							sql`(${registration.id}::uuid, ${placements[index]!.queuePosition}::integer, ${placements[index]!.queueOrder}::integer)`,
					);

					await tx.execute(sql`
					UPDATE ${visits} AS visit
					SET status = 'waiting', queue_position = positions.position, queue_order = positions.line_order
					FROM (VALUES ${sql.join(positions, sql`, `)}) AS positions(id, position, line_order)
					WHERE visit.id = positions.id
				`);

					if (notificationsEnabled()) {
						await queueNotification(tx, selected, 'lottery_selected', 'lottery_selected');
					}
				}

				if (notPlaced.length) {
					await tx
						.update(visits)
						.set({ status: 'not_placed' })
						.where(inArray(visits.id, notPlaced));

					if (notificationsEnabled()) {
						await queueNotification(tx, notPlaced, 'lottery_not_selected', 'lottery_not_selected');
					}
				}

				// No notification: the entry that counted gets the result, on the same phone number.
				if (repeats.length) {
					await tx.update(visits).set({ status: 'not_placed' }).where(inArray(visits.id, repeats));
				}

				// The draw is the app's own act, whether the timer ran it or a worker pressed the button.
				await recordVisitEvents(tx, [
					...selectedRegistrations.map((registration, index) => ({
						visitId: registration.id,
						kind: 'drawn' as const,
						toStatus: 'waiting' as const,
						actor: systemActor,
						details: { queuePosition: placements[index]!.queuePosition! },
					})),
					...notPlaced.map((visitId) => ({
						visitId,
						kind: 'not_drawn' as const,
						toStatus: 'not_placed' as const,
						actor: systemActor,
					})),
					...repeats.map((visitId) => ({
						visitId,
						kind: 'repeat_entry' as const,
						toStatus: 'not_placed' as const,
						actor: systemActor,
					})),
				]);

				return true;
			})
			.catch((cause: unknown) => {
				if (cause instanceof Error && cause.message === 'INVALID_SESSION_TRANSITION') {
					return false;
				}
				throw cause;
			}),
	);

	if (!completed) {
		return {
			ok: false,
			status: 409,
			error: 'That session transition is not allowed from the current state.',
		};
	}

	return { ok: true };
}
