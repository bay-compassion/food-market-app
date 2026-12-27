import { describe, expect, it } from 'vitest';

import { PhoneRegistrations, type PhoneRegistration } from './phone-registrations.ts';

type Row = PhoneRegistration & { phone: string | null };

function row(visitId: string, overrides: Partial<Row> = {}): Row {
	return {
		phone: '+14155550142',
		visitId,
		guestId: 'maria',
		firstName: 'Maria',
		lastName: 'Lopez',
		marketEventId: 'nov-14',
		sessionOpensAt: '2026-11-14T17:00:00.000Z',
		status: 'served',
		source: 'self',
		createdAt: '2026-11-14T17:01:00.000Z',
		...overrides,
	};
}

const nextWeek = {
	marketEventId: 'nov-21',
	sessionOpensAt: '2026-11-21T17:00:00.000Z',
	createdAt: '2026-11-21T17:01:00.000Z',
};

function only(rows: Row[]): PhoneRegistrations {
	const records = PhoneRegistrations.group(rows);

	expect(records).toHaveLength(1);

	return new PhoneRegistrations(records[0]!);
}

describe('PhoneRegistrations', () => {
	it('leaves out numbers used once, and never groups guests with no number', () => {
		// Arrange
		const rows = [
			row('once', { phone: '+16505550108' }),
			row('null-1', { phone: null }),
			row('null-2', { phone: null }),
			row('blank-1', { phone: '+' }),
			row('blank-2', { phone: '+' }),
		];

		// Act
		const records = PhoneRegistrations.group(rows);

		// Assert
		expect(records).toEqual([]);
	});

	it('does not flag one guest coming back each week', () => {
		// Arrange
		const phone = only([row('a'), row('b', nextWeek)]);

		// Act and Assert
		expect(phone.sharedSessions).toEqual([]);
		expect(phone.isIn('same-session')).toBe(false);
		expect(phone.isIn('several-names')).toBe(false);
		expect(phone.isIn('all')).toBe(true);
	});

	it('flags a session the number entered two guest records in, even under one name', () => {
		// Arrange
		const phone = only([row('a'), row('b', { guestId: 'maria-2', firstName: 'María' })]);

		// Act and Assert
		expect(phone.sharedSessions.map(({ marketEventId }) => marketEventId)).toEqual(['nov-14']);
		expect(phone.names).toHaveLength(1);
	});

	it('does not flag one record registering again in the same session', () => {
		// Arrange
		const phone = only([row('a', { status: 'cancelled' }), row('b')]);

		// Act and Assert
		expect(phone.sharedSessions).toEqual([]);
	});

	it('lists sessions newest first', () => {
		// Arrange
		const phone = only([row('a'), row('b', nextWeek)]);

		// Act
		const sessions = phone.sessions.map(({ marketEventId }) => marketEventId);

		// Assert
		expect(sessions).toEqual(['nov-21', 'nov-14']);
	});

	it.each([
		['(415) 555', true],
		['0142', true],
		['lópez', true],
		['chen', false],
		['999', false],
		['()', false],
		['  ', true],
	])('searches numbers and names: %s', (search, expected) => {
		// Arrange
		const phone = only([row('a'), row('b', nextWeek)]);

		// Act
		const found = phone.matches(search);

		// Assert
		expect(found).toBe(expected);
	});

	it('puts numbers shared within a session before those with more names', () => {
		// Arrange
		const shared = only([row('a'), row('b', { guestId: 'ana' })]);
		const manyNames = only([
			row('c', { firstName: 'Ana' }),
			row('d', { ...nextWeek, firstName: 'Bea' }),
		]);

		// Act
		const order = [manyNames, shared].sort((a, b) => PhoneRegistrations.compare(a, b));

		// Assert
		expect(order).toEqual([shared, manyNames]);
	});
});
