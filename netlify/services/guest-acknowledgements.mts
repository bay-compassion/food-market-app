import { and, desc, eq } from 'drizzle-orm';

import type { db as appDatabase } from '../../db/index.mjs';
import { guestAcknowledgements } from '../../db/schema.mjs';
import {
	Acknowledgement,
	type AcknowledgementStatement,
} from '../../src/models/acknowledgement.js';

type Database = typeof appDatabase;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Whether an entry without a current acknowledgement is refused. Off until set to `true`: an app
 * opened from a phone's home screen keeps running the bundle it last loaded, which sends none and
 * cannot recover from a refusal, so enforcement waits until those bundles have aged out. While off,
 * every acknowledgement a phone sends is still recorded.
 */
export function acknowledgementEnforced(): boolean {
	return process.env.ACKNOWLEDGEMENT_ENFORCED?.trim().toLowerCase() === 'true';
}

/** Where an acknowledgement came from: the language it was read in and the browser that sent it. */
export type AcknowledgementContext = {
	locale: string;
	installId: string | null;
};

/** One guest's acknowledgements, read and written inside the caller's transaction. */
export class GuestAcknowledgements {
	constructor(
		private readonly database: Database | Transaction,
		private readonly guestId: string,
	) {}

	/** The latest time the guest accepted `statement`, whatever its version and however long ago. */
	async latest(statement: AcknowledgementStatement): Promise<Acknowledgement | null> {
		const [row] = await this.database
			.select({
				statement: guestAcknowledgements.statement,
				version: guestAcknowledgements.version,
				acknowledgedAt: guestAcknowledgements.acknowledgedAt,
			})
			.from(guestAcknowledgements)
			.where(
				and(
					eq(guestAcknowledgements.guestId, this.guestId),
					eq(guestAcknowledgements.statement, statement.id),
				),
			)
			.orderBy(desc(guestAcknowledgements.acknowledgedAt))
			.limit(1);

		return row ? Acknowledgement.from(row) : null;
	}

	/** Records that the guest has just accepted the current version of `statement`. */
	async record(
		statement: AcknowledgementStatement,
		context: AcknowledgementContext,
	): Promise<Acknowledgement> {
		const [row] = await this.database
			.insert(guestAcknowledgements)
			.values({
				guestId: this.guestId,
				statement: statement.id,
				version: statement.version,
				locale: context.locale,
				installId: context.installId,
			})
			.returning({ acknowledgedAt: guestAcknowledgements.acknowledgedAt });

		return new Acknowledgement(statement.id, statement.version, row?.acknowledgedAt ?? new Date());
	}
}
