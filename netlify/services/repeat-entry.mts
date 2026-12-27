import { and, eq, sql } from 'drizzle-orm';

import { db } from '../../db/index.mjs';
import { visitEvents } from '../../db/schema.mjs';
import { tracedQuery } from '../lib/sentry.mjs';
import { visitIdSql } from './draw-ledger.mjs';

/** Whether the draw left a visit out because an earlier one used its phone number. */
export const isRepeatEntrySql = sql<boolean>`exists (
	select 1 from ${visitEvents}
	where ${visitEvents.visitId} = ${visitIdSql} and ${visitEvents.kind} = 'repeat_entry'
)`;

/**
 * The same, for one visit. Its guest is never told they weren't drawn: the entry that counted may
 * have been, and a text about this one would go to the very same number.
 */
export async function isRepeatEntry(visitId: string): Promise<boolean> {
	const [event] = await tracedQuery('visit_events.read_repeat_entry', () =>
		db
			.select({ id: visitEvents.id })
			.from(visitEvents)
			.where(and(eq(visitEvents.visitId, visitId), eq(visitEvents.kind, 'repeat_entry')))
			.limit(1),
	);

	return event !== undefined;
}
