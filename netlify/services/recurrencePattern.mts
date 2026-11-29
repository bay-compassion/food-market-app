import { asc, eq } from 'drizzle-orm';

import type { db } from '../../db/index.mjs';
import { recurrencePatternClosures, recurrencePatterns } from '../../db/schema.mjs';
import type { MarketClosure } from '../../src/models/market-closure.js';
import type { MarketLocation } from '../../src/models/market-location.js';
import { RecurrencePattern } from '../../src/models/recurrence-pattern.js';
import { tracedQuery } from '../lib/sentry.mjs';
import { locationById } from './marketLocation.mjs';

type Executor = Pick<typeof db, 'select'>;

export type RecurrencePatternRow = typeof recurrencePatterns.$inferSelect;

/** The closures of a stored pattern, earliest first. */
export async function patternClosures(
	executor: Executor,
	patternId: string,
): Promise<MarketClosure[]> {
	const rows = await tracedQuery('recurrence_pattern.closures', () =>
		executor
			.select({ date: recurrencePatternClosures.date, reason: recurrencePatternClosures.reason })
			.from(recurrencePatternClosures)
			.where(eq(recurrencePatternClosures.recurrencePatternId, patternId))
			.orderBy(asc(recurrencePatternClosures.date)),
	);

	return rows;
}

/** A stored pattern as the domain class, built with its location and closures. */
export async function recurrencePatternOf(
	executor: Executor,
	row: RecurrencePatternRow,
	location: MarketLocation,
): Promise<RecurrencePattern> {
	return new RecurrencePattern(row, location, await patternClosures(executor, row.id));
}

/**
 * The location's pattern, or `null` when it has none. The location is read only once a pattern is
 * found, unless the caller already has it.
 */
export async function locationPattern(
	executor: Executor,
	locationId: string,
	location?: MarketLocation,
): Promise<RecurrencePattern | null> {
	const [row] = await tracedQuery('recurrence_pattern.for_location', () =>
		executor
			.select()
			.from(recurrencePatterns)
			.where(eq(recurrencePatterns.locationId, locationId))
			.limit(1),
	);

	if (!row) {
		return null;
	}

	return recurrencePatternOf(executor, row, location ?? (await locationById(executor, locationId)));
}
