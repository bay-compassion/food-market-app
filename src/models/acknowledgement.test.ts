import { describe, expect, it } from 'vitest';

import { Acknowledgement, AcknowledgementStatement } from './acknowledgement';

const { foodNeed } = AcknowledgementStatement;

describe('Acknowledgement', () => {
	it('stands for a year after it was given', () => {
		// Arrange
		const acknowledgement = new Acknowledgement(
			foodNeed.id,
			foodNeed.version,
			new Date('2026-12-12T17:00:00Z'),
		);

		// Act
		const dayBefore = acknowledgement.standingAt(new Date('2027-12-12T16:59:59Z'));
		const anniversary = acknowledgement.standingAt(new Date('2027-12-12T17:00:00Z'));

		// Assert
		expect(dayBefore).toBe('current');
		expect(anniversary).toBe('expired');
	});

	it('runs a leap-day acknowledgement to 1 March', () => {
		// Arrange
		const acknowledgement = new Acknowledgement(
			foodNeed.id,
			foodNeed.version,
			new Date('2028-02-29T12:00:00Z'),
		);

		// Act
		const { expiresAt } = acknowledgement;

		// Assert
		expect(expiresAt.toISOString()).toBe('2029-03-01T12:00:00.000Z');
	});

	it('is outdated once its statement has a newer version', () => {
		// Arrange
		const acknowledgement = new Acknowledgement(
			foodNeed.id,
			foodNeed.version - 1,
			new Date('2026-12-12T17:00:00Z'),
		);

		// Act
		const standing = acknowledgement.standingAt(new Date('2026-12-13T00:00:00Z'));

		// Assert
		expect(standing).toBe('outdated');
		expect(acknowledgement.isCurrentAt(new Date('2026-12-13T00:00:00Z'))).toBe(false);
	});

	it('is outdated when its statement is no longer asked', () => {
		// Arrange
		const acknowledgement = new Acknowledgement('retired', 1, new Date('2026-12-12T17:00:00Z'));

		// Act
		const standing = acknowledgement.standingAt(new Date('2026-12-13T00:00:00Z'));

		// Assert
		expect(standing).toBe('outdated');
	});

	it('round-trips through its record', () => {
		// Arrange
		const acknowledgement = new Acknowledgement(
			foodNeed.id,
			foodNeed.version,
			new Date('2026-12-12T17:00:00Z'),
		);

		// Act
		const restored = Acknowledgement.from(acknowledgement.toRecord());

		// Assert
		expect(restored).toEqual(acknowledgement);
	});

	it.each([
		['nothing', null],
		['a string', 'food-need'],
		['no date', { statement: 'food-need', version: 1 }],
		['an unreadable date', { statement: 'food-need', version: 1, acknowledgedAt: 'soon' }],
		[
			'a fractional version',
			{ statement: 'food-need', version: 1.5, acknowledgedAt: '2026-12-12' },
		],
	])('reads %s as no acknowledgement', (_, value) => {
		// Arrange
		const stored: unknown = value;

		// Act
		const acknowledgement = Acknowledgement.from(stored);

		// Assert
		expect(acknowledgement).toBeNull();
	});
});
