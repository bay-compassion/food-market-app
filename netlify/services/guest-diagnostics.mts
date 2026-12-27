import { and, eq, inArray, sql } from 'drizzle-orm';

import type { db as appDatabase } from '../../db/index.mjs';
import { guestDevices, guests, marketEvents, visitEvents, visits } from '../../db/schema.mjs';
import { GuestReconciliation } from '../../src/models/guest-reconciliation.js';
import {
	NoShowHistory,
	type AttendanceVisit,
	type NoShowMarker,
	type NoShowRecord,
} from '../../src/models/no-show-history.js';
import {
	PhoneRegistrations,
	type PhoneNumberRecord,
} from '../../src/models/phone-registrations.js';
import { SharedDevice, type SharedDeviceRecord } from '../../src/models/shared-device.js';
import { readGuestIdentities, visitIdSql } from './draw-ledger.mjs';

/**
 * Who marked a no-show, from the visit's history. A correction means someone has looked at it since,
 * so it counts as staff's. Visits older than the history have none, and nothing says who marked them.
 */
const markedBySql = sql<NoShowMarker>`case
	when exists (
		select 1 from ${visitEvents}
		where ${visitEvents.visitId} = ${visitIdSql} and ${visitEvents.kind} = 'corrected'
	) then 'staff'
	when exists (
		select 1 from ${visitEvents}
		where ${visitEvents.visitId} = ${visitIdSql}
			and ${visitEvents.kind} = 'no_show'
			and ${visitEvents.details} ->> 'cause' = 'session_ended'
	) then 'close'
	when exists (
		select 1 from ${visitEvents}
		where ${visitEvents.visitId} = ${visitIdSql} and ${visitEvents.kind} = 'no_show'
	) then 'staff'
	else 'unknown'
end`;

/**
 * Reads what the Guest Diagnostics screen checks across sessions. The grouping is done by the
 * models rather than in SQL, since matching records to people already happens there.
 *
 * Neither odds nor race and ethnicity are read: odds are for stewards, and the other leaves the
 * guest table only as aggregate counts.
 */
export class GuestDiagnosticsReader {
	constructor(private readonly db: typeof appDatabase) {}

	/** Every phone number with more than one registration, the current session's included. */
	async phoneNumbers(): Promise<PhoneNumberRecord[]> {
		const rows = await this.db
			.select({
				// The number the visit was made with; the guest's may have changed since.
				phone: sql<string | null>`coalesce(${visits.normalizedPhone}, ${guests.normalizedPhone})`,
				visitId: visits.id,
				guestId: guests.id,
				firstName: guests.firstName,
				lastName: guests.lastName,
				marketEventId: visits.marketEventId,
				sessionOpensAt: marketEvents.registrationOpensAt,
				status: visits.status,
				source: visits.source,
				createdAt: visits.createdAt,
			})
			.from(visits)
			.innerJoin(guests, eq(guests.id, visits.guestId))
			.innerJoin(marketEvents, eq(marketEvents.id, visits.marketEventId));

		return PhoneRegistrations.group(
			rows.map((row) => ({
				...row,
				sessionOpensAt: row.sessionOpensAt.toISOString(),
				createdAt: row.createdAt.toISOString(),
			})),
		);
	}

	/** Every phone that has held records for guests with different names. */
	async sharedDevices(): Promise<SharedDeviceRecord[]> {
		const rows = await this.db
			.select({
				installId: guestDevices.installId,
				guestId: guests.id,
				firstName: guests.firstName,
				lastName: guests.lastName,
				phone: guests.normalizedPhone,
				firstSource: guestDevices.firstSource,
				firstSeenAt: guestDevices.firstSeenAt,
				lastSeenAt: guestDevices.lastSeenAt,
				userAgent: guestDevices.userAgent,
			})
			.from(guestDevices)
			.innerJoin(guests, eq(guests.id, guestDevices.guestId));

		return SharedDevice.group(
			rows.map((row) => ({
				...row,
				firstSeenAt: row.firstSeenAt.toISOString(),
				lastSeenAt: row.lastSeenAt.toISOString(),
			})),
		);
	}

	/** Everyone who has missed more than one ended session they had a place in. */
	async noShows(): Promise<NoShowRecord[]> {
		const rows = await this.db
			.select({
				guestId: guests.id,
				firstName: guests.firstName,
				lastName: guests.lastName,
				phone: guests.phone,
				marketEventId: visits.marketEventId,
				sessionOpensAt: marketEvents.registrationOpensAt,
				status: visits.status,
				markedBy: markedBySql,
			})
			.from(visits)
			.innerJoin(guests, eq(guests.id, visits.guestId))
			.innerJoin(marketEvents, eq(marketEvents.id, visits.marketEventId))
			.where(and(eq(marketEvents.status, 'ended'), inArray(visits.status, ['served', 'no_show'])));
		const people = new GuestReconciliation(await readGuestIdentities(this.db));

		return new NoShowHistory(
			rows.map((row) => ({
				...row,
				status: row.status as AttendanceVisit['status'],
				sessionOpensAt: row.sessionOpensAt.toISOString(),
			})),
			people,
		).frequent;
	}
}
