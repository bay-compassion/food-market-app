import { afterEach, describe, expect, it, vi } from 'vitest';

import { MarketLocation } from '../../src/models/market-location.js';
import { db, queueResult, resetDbStub } from '../test/dbStub.mjs';
import { baseEvent } from '../test/marketEventFixture.mjs';

vi.mock('../../db/index.mjs', () => ({ db }));
vi.mock('./marketLocation.mjs', () => ({ currentLocation: vi.fn(), locationById: vi.fn() }));
vi.mock('./sessionEnding.mjs', () => ({ createNextSession: vi.fn() }));
vi.mock('./sessionTimers.mjs', () => ({
	scheduleSessionTimers: vi.fn(),
	upcomingSessionTimers: ['registration_close', 'auto_close'],
}));

import { currentLocation } from './marketLocation.mjs';
import { closeDate, reopenDate } from './scheduleClosures.mjs';
import { createNextSession } from './sessionEnding.mjs';
import { scheduleSessionTimers } from './sessionTimers.mjs';

const location = new MarketLocation({
	id: 'location-1',
	name: 'The Bay Church',
	timeZone: 'America/Los_Angeles',
});
const pattern = {
	id: 'pattern-1',
	locationId: 'location-1',
	// Saturdays, registration at 10:30 AM.
	startsOn: '2026-09-19',
	registrationOpensAt: '10:30:00',
	registrationDurationMinutes: 15,
	capacity: 30,
	lotteryDelayMinutes: null,
	autoCloseAfterMinutes: 720,
	shoppingStartsAt: '11:30:00',
	createdAt: new Date(),
	updatedAt: new Date(),
};
// Saturday Nov 28, 2026, 4 PM Pacific: today's market is over.
const now = new Date('2026-11-29T00:00:00.000Z');
// The Pending session the pattern created for Saturday Dec 5.
const decemberFifth = baseEvent({
	id: 'dec-5',
	status: 'scheduled',
	recurrencePatternId: 'pattern-1',
	registrationOpensAt: new Date('2026-12-05T18:30:00.000Z'),
	registrationClosesAt: new Date('2026-12-05T18:45:00.000Z'),
});

function arrangePattern(closures: { date: string; reason: string }[] = []) {
	vi.mocked(currentLocation).mockResolvedValue(location);
	queueResult([pattern]); // lock the pattern
	queueResult(closures); // its closures
}

function insertedClosure() {
	const values = db.insert.mock.results[0]!.value.values as ReturnType<typeof vi.fn>;

	return values.mock.calls[0]![0];
}

afterEach(() => {
	resetDbStub();
	vi.clearAllMocks();
});

describe('closeDate', () => {
	it('closes the date and replaces its Pending session with the next open one', async () => {
		// Arrange
		const next = baseEvent({ id: 'dec-19', status: 'scheduled' });

		arrangePattern();
		queueResult([decemberFifth]); // the unfinished session
		queueResult([{ visits: 0 }]); // nobody joined
		queueResult(undefined); // insert the closure
		queueResult([{ visits: 0 }]); // deletePendingSession checks again
		queueResult([{ id: 'dec-5' }]); // deleted
		vi.mocked(createNextSession).mockResolvedValueOnce(next);

		// Act
		const result = await closeDate({ date: '2026-12-05', reason: 'general' }, now);

		// Assert
		expect(result).toEqual({ ok: true });
		expect(insertedClosure()).toEqual({
			recurrencePatternId: 'pattern-1',
			date: '2026-12-05',
			reason: 'general',
		});
		expect(createNextSession).toHaveBeenCalledWith(db, 'location-1', now);
		expect(scheduleSessionTimers).toHaveBeenCalledWith(next, ['registration_close', 'auto_close']);
	});

	it('closes a later date without touching the Pending session', async () => {
		// Arrange
		arrangePattern();
		queueResult([decemberFifth]); // the unfinished session, on another date
		queueResult(undefined); // insert the closure

		// Act
		const result = await closeDate({ date: '2026-12-12', reason: 'general' }, now);

		// Assert
		expect(result).toEqual({ ok: true });
		expect(db.delete).not.toHaveBeenCalled();
		expect(createNextSession).not.toHaveBeenCalled();
	});

	it('refuses to close a date whose session guests have joined, and records nothing', async () => {
		// Arrange
		arrangePattern();
		queueResult([decemberFifth]);
		queueResult([{ visits: 3 }]);

		// Act
		const result = await closeDate({ date: '2026-12-05', reason: 'general' }, now);

		// Assert
		expect(result).toMatchObject({ ok: false, status: 409 });
		expect(db.insert).not.toHaveBeenCalled();
	});

	it('refuses a date the pattern does not occur on', async () => {
		// Arrange
		arrangePattern();

		// Act
		const result = await closeDate({ date: '2026-12-06', reason: 'general' }, now);

		// Assert
		expect(result).toMatchObject({ ok: false, status: 400 });
		expect(db.insert).not.toHaveBeenCalled();
	});

	it('refuses a date whose registration has already opened', async () => {
		// Arrange
		arrangePattern();

		// Act
		const result = await closeDate({ date: '2026-11-28', reason: 'general' }, now);

		// Assert
		expect(result).toMatchObject({ ok: false, status: 409 });
	});

	it('refuses when there is no pattern', async () => {
		// Arrange
		vi.mocked(currentLocation).mockResolvedValue(location);
		queueResult([]);

		// Act
		const result = await closeDate({ date: '2026-12-05', reason: 'general' }, now);

		// Assert
		expect(result).toMatchObject({ ok: false, status: 409 });
	});
});

describe('reopenDate', () => {
	const closed = [
		{ date: '2026-12-05', reason: 'general' },
		{ date: '2026-12-12', reason: 'general' },
	];
	const decemberNineteenth = baseEvent({
		id: 'dec-19',
		status: 'scheduled',
		recurrencePatternId: 'pattern-1',
		registrationOpensAt: new Date('2026-12-19T18:30:00.000Z'),
		registrationClosesAt: new Date('2026-12-19T18:45:00.000Z'),
	});

	it('moves the Pending session back to the reopened date', async () => {
		// Arrange
		const reopened = baseEvent({ id: 'dec-12', status: 'scheduled' });

		arrangePattern(closed);
		queueResult([decemberNineteenth]); // the unfinished session, after the date
		queueResult([{ visits: 0 }]); // nobody joined
		queueResult(undefined); // delete the closure
		queueResult([{ visits: 0 }]); // deletePendingSession checks again
		queueResult([{ id: 'dec-19' }]); // deleted
		vi.mocked(createNextSession).mockResolvedValueOnce(reopened);

		// Act
		const result = await reopenDate('2026-12-12', now);

		// Assert
		expect(result).toEqual({ ok: true });
		expect(db.delete).toHaveBeenCalledTimes(2); // the closure, then the Pending session
		expect(scheduleSessionTimers).toHaveBeenCalledWith(reopened, [
			'registration_close',
			'auto_close',
		]);
	});

	it('refuses to move a Pending session guests have joined, and keeps the closure', async () => {
		// Arrange
		arrangePattern(closed);
		queueResult([decemberNineteenth]);
		queueResult([{ visits: 1 }]);

		// Act
		const result = await reopenDate('2026-12-12', now);

		// Assert
		expect(result).toMatchObject({ ok: false, status: 409 });
		expect(db.delete).not.toHaveBeenCalled();
	});

	it('answers 404 for a date that is not closed', async () => {
		// Arrange
		arrangePattern(closed);

		// Act
		const result = await reopenDate('2026-12-26', now);

		// Assert
		expect(result).toMatchObject({ ok: false, status: 404 });
	});
});
