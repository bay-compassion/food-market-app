import { describe, expect, it } from 'vitest';

import { GuestReconciliation } from './guest-reconciliation.ts';
import { NoShowHistory, type AttendanceVisit } from './no-show-history.ts';

function visit(day: number, overrides: Partial<AttendanceVisit> = {}): AttendanceVisit {
	return {
		guestId: 'omar',
		firstName: 'Omar',
		lastName: 'Haddad',
		phone: '(510) 555-0117',
		marketEventId: `nov-${day}`,
		sessionOpensAt: `2026-11-${day}T17:00:00.000Z`,
		status: 'no_show',
		markedBy: 'staff',
		...overrides,
	};
}

function historyOf(visits: AttendanceVisit[]): NoShowHistory {
	return new NoShowHistory(
		visits,
		new GuestReconciliation(visits.map((entry) => ({ ...entry, phones: [entry.phone] }))),
	);
}

describe('NoShowHistory', () => {
	it('starts at the second missed session, out of those they had a place in', () => {
		// Arrange
		const once = { guestId: 'li', firstName: 'Li', phone: '(650) 555-0108' };
		const history = historyOf([
			visit(14),
			visit(21),
			visit(28, { status: 'served' }),
			visit(21, once),
		]);

		// Act
		const frequent = history.frequent;

		// Assert
		expect(frequent).toHaveLength(1);
		expect(frequent[0]).toMatchObject({ guestId: 'omar', expectedCount: 3 });
		expect(frequent[0]!.missed.map(({ marketEventId }) => marketEventId)).toEqual([
			'nov-21',
			'nov-14',
		]);
	});

	it('counts one person’s several records together, and opens the latest', () => {
		// Arrange
		const history = historyOf([visit(14), visit(21, { guestId: 'omar-by-hand' })]);

		// Act
		const frequent = history.frequent;

		// Assert
		expect(frequent).toHaveLength(1);
		expect(frequent[0]!.guestId).toBe('omar-by-hand');
	});

	it('does not count a session the person was served in under another record', () => {
		// Arrange
		const history = historyOf([
			visit(14),
			visit(21),
			visit(21, { guestId: 'omar-by-hand', status: 'served' }),
		]);

		// Act and Assert
		expect(history.frequent).toEqual([]);
	});

	it('counts a session missed under two records once, as staff marked it', () => {
		// Arrange
		const history = historyOf([
			visit(14),
			visit(21, { markedBy: 'close' }),
			visit(21, { guestId: 'omar-by-hand' }),
		]);

		// Act
		const [person] = history.frequent;

		// Assert
		expect(person!.missed).toHaveLength(2);
		expect(person!.missed[0]!.markedBy).toBe('staff');
	});
});
