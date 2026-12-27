import { drizzle } from 'drizzle-orm/node-postgres';
import { describe, expect, it } from 'vitest';

import { visits } from '../../db/schema.mjs';
import { hasDrawEventSql, hasHistorySql, wasDrawnSql } from './draw-ledger.mjs';

describe('visit history lookups', () => {
	it.each([
		['hasDrawEventSql', hasDrawEventSql],
		['wasDrawnSql', wasDrawnSql],
		['hasHistorySql', hasHistorySql],
	])('%s matches events to the visit in a query over visits alone', (_name, lookup) => {
		// Act
		const query = drizzle.mock().select({ found: lookup }).from(visits).toSQL().sql;

		// Assert
		expect(query).toContain('"visit_id" = "visits"."id"');
	});
});
