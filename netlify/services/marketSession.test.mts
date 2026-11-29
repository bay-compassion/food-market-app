import { afterEach, describe, expect, it, vi } from 'vitest';

import { db, queueResult, resetDbStub } from '../test/dbStub.mjs';
import { baseEvent } from '../test/marketEventFixture.mjs';

vi.mock('../../db/index.mjs', () => ({ db }));
vi.mock('./pushNotifications.mjs', () => ({ notificationsEnabled: vi.fn(() => true) }));
vi.mock('./notificationDispatch.mjs', () => ({ requestNotificationDispatch: vi.fn() }));
vi.mock('./sessionTimers.mjs', () => ({
	scheduleSessionTimers: vi.fn(),
	scheduleSessionTimersQuietly: vi.fn(),
	upcomingSessionTimers: ['registration_close', 'auto_close'],
}));

import { getCurrentEvent, marketOverview } from './marketSession.mjs';
import { notificationsEnabled } from './pushNotifications.mjs';
import { scheduleSessionTimersQuietly } from './sessionTimers.mjs';

afterEach(() => {
	resetDbStub();
	vi.mocked(notificationsEnabled).mockReturnValue(true);
});

describe('getCurrentEvent', () => {
	it('returns the event unchanged when its automatic status already matches', async () => {
		queueResult([baseEvent()]);

		const event = await getCurrentEvent();

		expect(event?.status).toBe('registration_open');
		expect(db.transaction).not.toHaveBeenCalled();
	});

	it(
		'transitions status as a side effect of a plain read — a scheduled session whose ' +
			'opening time has arrived flips to registration_open even on an unauthenticated GET',
		async () => {
			queueResult([
				baseEvent({
					status: 'scheduled',
					registrationOpensAt: new Date(Date.now() - 1000),
					registrationClosesAt: new Date(Date.now() + 3_600_000),
				}),
			]);
			queueResult([baseEvent({ status: 'registration_open' })]); // tx.update ... returning

			const event = await getCurrentEvent();

			expect(db.transaction).toHaveBeenCalledTimes(1);
			expect(event?.status).toBe('registration_open');
		},
	);

	it('enqueues registration_closed notifications when the automatic transition closes registration', async () => {
		queueResult([
			baseEvent({
				status: 'registration_open',
				registrationOpensAt: new Date(Date.now() - 3_600_000),
				registrationClosesAt: new Date(Date.now() - 1000),
			}),
		]);
		queueResult([baseEvent({ status: 'registration_closed' })]); // tx.update ... returning
		queueResult([{ visitId: 'visit-1' }]); // registered visits
		queueResult(undefined); // insert notificationDeliveries

		const event = await getCurrentEvent();

		expect(event?.status).toBe('registration_closed');
		expect(db.insert).toHaveBeenCalledTimes(1);
	});

	it('freezes registration as lottery_pending when the grace deadline passes', async () => {
		const closed = baseEvent({
			status: 'registration_closed',
			registrationGraceEndsAt: new Date(Date.now() - 1000),
		});

		queueResult([closed]);
		queueResult([{ ...closed, status: 'lottery_pending' }]);

		const event = await getCurrentEvent();

		expect(event?.status).toBe('lottery_pending');
	});
});

describe('getCurrentEvent auto-close', () => {
	it('ends an overdue session on read and returns the session created in its place', async () => {
		// Arrange
		const overdue = baseEvent({
			status: 'service_started',
			registrationOpensAt: new Date(Date.now() - 13 * 3_600_000),
			registrationClosesAt: new Date(Date.now() - 12 * 3_600_000),
			autoCloseAfterMinutes: 720,
			recurrencePatternId: 'pattern-1',
		});
		const next = baseEvent({
			id: 'next-event',
			status: 'scheduled',
			registrationOpensAt: new Date(Date.now() + 6 * 24 * 3_600_000),
			registrationClosesAt: new Date(Date.now() + 6 * 24 * 3_600_000 + 3_600_000),
		});

		queueResult([overdue]); // latest active event
		queueResult([overdue]); // endSession lock
		queueResult(undefined); // end
		queueResult([]); // nobody waiting or called
		queueResult([]); // nobody registered
		queueResult([
			{
				id: 'pattern-1',
				locationId: 'location-1',
				startsOn: '2026-09-19',
				registrationOpensAt: '10:30:00',
				registrationDurationMinutes: 60,
				capacity: 30,
				lotteryDelayMinutes: null,
				autoCloseAfterMinutes: 720,
			},
		]);
		queueResult([{ id: 'location-1', name: 'The Bay Church', timeZone: 'America/Los_Angeles' }]);
		queueResult([]); // no closures
		queueResult([next]); // insert ... returning
		queueResult([]); // no pattern questions

		// Act
		const event = await getCurrentEvent();

		// Assert
		expect(event?.id).toBe('next-event');
		expect(scheduleSessionTimersQuietly).toHaveBeenCalledWith(next, [
			'registration_close',
			'auto_close',
		]);
	});

	it('returns no session when an overdue one-off session ends and there is no pattern', async () => {
		// Arrange
		const overdue = baseEvent({
			status: 'registration_open',
			registrationOpensAt: new Date(Date.now() - 2 * 3_600_000),
			registrationClosesAt: new Date(Date.now() + 3_600_000),
			autoCloseAfterMinutes: 60,
		});

		queueResult([overdue]); // latest active event
		queueResult([overdue]); // endSession lock
		queueResult(undefined); // end
		queueResult([]); // nobody waiting or called
		queueResult([]); // nobody registered
		queueResult([]); // no pattern
		queueResult([]); // nothing else unfinished

		// Act
		const event = await getCurrentEvent();

		// Assert
		expect(event).toBeNull();
	});
});

describe('marketOverview next registration', () => {
	const location = { id: 'location-1', name: 'The Bay Church', timeZone: 'America/Los_Angeles' };
	const pattern = {
		id: 'pattern-1',
		locationId: 'location-1',
		startsOn: '2026-09-19',
		registrationOpensAt: '10:30:00',
		registrationDurationMinutes: 15,
		capacity: 30,
		lotteryDelayMinutes: null,
		autoCloseAfterMinutes: 720,
	};

	it('names the session itself while it has yet to open', async () => {
		// Arrange
		const scheduled = baseEvent({
			status: 'scheduled',
			registrationOpensAt: new Date(Date.now() + 3_600_000),
			registrationClosesAt: new Date(Date.now() + 4_500_000),
		});

		queueResult([scheduled]); // latest active event
		queueResult([]); // questions
		queueResult([]); // counts
		queueResult([location]);
		queueResult([]); // no pattern

		// Act
		const overview = await marketOverview();

		// Assert
		expect(overview.nextRegistration).toEqual({
			registrationOpensAt: scheduled.registrationOpensAt.toISOString(),
			registrationClosesAt: scheduled.registrationClosesAt.toISOString(),
			timeZone: 'America/Los_Angeles',
		});
	});

	it('passes over closed Saturdays and tells guests about them', async () => {
		// Arrange: Saturday Nov 28's market, with Dec 5 and Dec 12 closed.
		const today = baseEvent({
			status: 'service_started',
			registrationOpensAt: new Date('2026-11-28T18:30:00.000Z'),
			registrationClosesAt: new Date('2026-11-28T18:45:00.000Z'),
			recurrencePatternId: 'pattern-1',
		});
		const closures = [
			{ date: '2026-12-05', reason: 'general' },
			{ date: '2026-12-12', reason: 'general' },
			{ date: '2027-01-02', reason: 'general' },
		];

		vi.useFakeTimers({ now: new Date('2026-11-28T20:00:00.000Z'), toFake: ['Date'] });
		queueResult([today]); // latest active event
		queueResult([]); // questions
		queueResult([]); // counts
		queueResult([location]);
		queueResult([pattern]);
		queueResult(closures);

		// Act
		const overview = await marketOverview();

		// Assert
		vi.useRealTimers();
		expect(overview.nextRegistration?.registrationOpensAt).toBe('2026-12-19T18:30:00.000Z');
		// January's closure is told once the session before it ends.
		expect(overview.closures).toEqual(closures.slice(0, 2));
	});

	it('works out the pattern’s next occurrence on market day, before that session exists', async () => {
		// Arrange
		const today = baseEvent({
			status: 'service_started',
			registrationOpensAt: new Date('2026-10-31T17:30:00.000Z'),
			registrationClosesAt: new Date('2026-10-31T17:45:00.000Z'),
			recurrencePatternId: 'pattern-1',
		});

		vi.useFakeTimers({ now: new Date('2026-10-31T19:00:00.000Z'), toFake: ['Date'] });
		queueResult([today]); // latest active event
		queueResult([]); // questions
		queueResult([]); // counts
		queueResult([location]);
		queueResult([pattern]);
		queueResult([]); // no closures

		// Act
		const overview = await marketOverview();

		// Assert
		vi.useRealTimers();
		expect(overview.nextRegistration).toEqual({
			registrationOpensAt: '2026-11-07T18:30:00.000Z',
			registrationClosesAt: '2026-11-07T18:45:00.000Z',
			timeZone: 'America/Los_Angeles',
		});
	});
});
