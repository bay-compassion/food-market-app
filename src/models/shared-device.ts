import type { GuestDeviceSource } from '../services/guest-devices.ts';
import { GuestReconciliation } from './guest-reconciliation.ts';

/** One guest record a phone has held. */
export type HeldRecord = {
	guestId: string;
	firstName: string;
	lastName: string;
	phone: string;
	/** How the phone first came to hold the record. */
	firstSource: GuestDeviceSource;
	/** When that was; an ISO timestamp. */
	firstSeenAt: string;
	/** When the phone last registered, signed up, or claimed for this guest; an ISO timestamp. */
	lastSeenAt: string;
	userAgent: string | null;
};

/** A phone, by its browser's install ID, with every guest record it has held, newest first. */
export type SharedDeviceRecord = {
	installId: string;
	held: HeldRecord[];
};

/** The kinds of device a user agent is told apart as: enough to recognize whose phone it might be. */
export type DeviceKind = 'iphone' | 'ipad' | 'android' | 'computer' | 'unknown';

/**
 * A phone that has held records for guests with different names.
 *
 * A household on one phone looks like this, and so does a volunteer who signed guests up on their
 * own. The second leaves the volunteer's phone holding someone else's record, so their next check-in
 * is saved under that guest's name. Different phone numbers point to the second.
 *
 * A phone here is a browser: clearing its data, or using another browser, starts a new one.
 */
export class SharedDevice {
	constructor(private readonly record: SharedDeviceRecord) {}

	/**
	 * The devices that held records under more than one name. The same name twice is one person whose
	 * browser lost their record, which is what the install ID exists to show and nothing to chase.
	 */
	static group(rows: Iterable<HeldRecord & { installId: string }>): SharedDeviceRecord[] {
		const byDevice = new Map<string, HeldRecord[]>();

		for (const { installId, ...held } of rows) {
			byDevice.set(installId, [...(byDevice.get(installId) ?? []), held]);
		}

		return [...byDevice]
			.map(([installId, held]) => ({
				installId,
				held: held.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt)),
			}))
			.filter((record) => new SharedDevice(record).names.length > 1);
	}

	/** Orders devices by how many people they registered, then by the latest use. */
	static compare(a: SharedDevice, b: SharedDevice): number {
		return (
			b.names.length - a.names.length ||
			b.phoneNumberCount - a.phoneNumberCount ||
			b.lastSeenAt.localeCompare(a.lastSeenAt)
		);
	}

	get installId(): string {
		return this.record.installId;
	}

	/** Every record the device has held, the latest used first. */
	get held(): HeldRecord[] {
		return this.record.held;
	}

	/** The different names it has held, latest used first. */
	get names(): string[] {
		const names = new Map<string, string>();

		for (const held of this.record.held) {
			const key = GuestReconciliation.nameKey(held);

			if (!names.has(key)) {
				names.set(key, `${held.firstName} ${held.lastName}`.trim());
			}
		}

		return [...names.values()];
	}

	/** How many different phone numbers its guests gave. */
	get phoneNumberCount(): number {
		return new Set(this.record.held.map(({ phone }) => phone)).size;
	}

	get lastSeenAt(): string {
		return this.record.held[0]?.lastSeenAt ?? '';
	}

	/** What it appears to be. An iPad set to desktop sites says it is a Mac, so it reads as one. */
	get kind(): DeviceKind {
		const userAgent = this.record.held.find((held) => held.userAgent)?.userAgent ?? '';

		if (/iPhone|iPod/.test(userAgent)) {
			return 'iphone';
		}

		if (userAgent.includes('iPad')) {
			return 'ipad';
		}

		if (userAgent.includes('Android')) {
			return 'android';
		}

		return /Macintosh|Windows|CrOS|Linux/.test(userAgent) ? 'computer' : 'unknown';
	}
}
