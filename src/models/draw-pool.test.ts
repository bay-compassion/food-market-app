import { describe, expect, it } from 'vitest';

import { DrawPool, type PoolEntry } from './draw-pool.ts';

const phone = '+15105550123';

function entry(id: string, overrides: Partial<PoolEntry> = {}): PoolEntry {
	return {
		id,
		source: 'self',
		normalizedPhone: phone,
		createdAt: new Date('2026-12-26T18:31:00.000Z'),
		...overrides,
	};
}

function idsOf(entries: PoolEntry[]) {
	return entries.map(({ id }) => id);
}

describe('DrawPool', () => {
	it('draws from the earliest entry for a phone number, whatever order they are read in', () => {
		// Arrange
		const entries = [
			entry('third', { createdAt: new Date('2026-12-26T18:32:00.000Z') }),
			entry('first', { createdAt: new Date('2026-12-26T18:30:00.000Z') }),
			entry('second'),
		];

		// Act
		const pool = new DrawPool(entries);

		// Assert
		expect(idsOf(pool.entrants)).toEqual(['first']);
		expect(idsOf(pool.repeats)).toEqual(['third', 'second']);
	});

	it('leaves different phone numbers alone', () => {
		// Arrange
		const entries = [entry('a'), entry('b', { normalizedPhone: '+15105550199' })];

		// Act
		const pool = new DrawPool(entries);

		// Assert
		expect(idsOf(pool.entrants)).toEqual(['a', 'b']);
		expect(pool.repeats).toEqual([]);
	});

	it('never leaves out an entry a worker added, nor counts it against the guest’s own', () => {
		// Arrange
		const entries = [
			entry('worker-early', { source: 'admin', createdAt: new Date('2026-12-26T18:00:00.000Z') }),
			entry('guest'),
			entry('worker-late', { source: 'admin', createdAt: new Date('2026-12-26T18:40:00.000Z') }),
		];

		// Act
		const pool = new DrawPool(entries);

		// Assert
		expect(idsOf(pool.entrants)).toEqual(['worker-early', 'guest', 'worker-late']);
	});

	it('does not treat entries with no number on them as the same guest', () => {
		// Arrange
		const entries = [entry('a', { normalizedPhone: null }), entry('b', { normalizedPhone: null })];

		// Act
		const pool = new DrawPool(entries);

		// Assert
		expect(idsOf(pool.entrants)).toEqual(['a', 'b']);
	});

	it('settles entries saved at the same instant by id', () => {
		// Act
		const pool = new DrawPool([entry('b'), entry('a')]);

		// Assert
		expect(idsOf(pool.entrants)).toEqual(['a']);
	});
});
