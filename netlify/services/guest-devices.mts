import { sql } from 'drizzle-orm';

import type { db as appDatabase } from '../../db/index.mjs';
import { guestDevices } from '../../db/schema.mjs';
import { type GuestDeviceSource, userAgentMaxLength } from '../../src/services/guest-devices.js';
import { INSTALL_ID_HEADER, isInstallId } from '../../src/services/install-id.js';

type Transaction = Parameters<Parameters<(typeof appDatabase)['transaction']>[0]>[0];

/**
 * The browser a guest's own request came from: its install ID and user agent, as it sent them.
 * Built only from a request that carries a well-formed install ID; anything else is no device, and
 * nothing is recorded for it.
 */
export class GuestDevice {
	private constructor(
		readonly installId: string,
		readonly userAgent: string | null,
	) {}

	static fromRequest(request: Request): GuestDevice | null {
		const installId = request.headers.get(INSTALL_ID_HEADER);

		if (!isInstallId(installId)) {
			return null;
		}

		const userAgent = request.headers.get('user-agent')?.trim().slice(0, userAgentMaxLength);

		return new GuestDevice(installId.toLowerCase(), userAgent || null);
	}

	/**
	 * Records that this browser holds `guestId`'s record: a new row the first time, and after that
	 * one more use, a fresh user agent, and a new last-seen time. Runs inside the caller's
	 * transaction, so it lands or fails with the registration, sign-up, or claim it describes.
	 */
	async recordFor(tx: Transaction, guestId: string, source: GuestDeviceSource): Promise<void> {
		await tx
			.insert(guestDevices)
			.values({
				guestId,
				installId: this.installId,
				firstSource: source,
				userAgent: this.userAgent,
			})
			.onConflictDoUpdate({
				target: [guestDevices.guestId, guestDevices.installId],
				set: {
					userAgent: this.userAgent,
					uses: sql`${guestDevices.uses} + 1`,
					lastSeenAt: sql`now()`,
				},
			});
	}
}
