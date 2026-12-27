import { runInAction } from 'mobx';

import type { NoShowRecord } from '../models/no-show-history.ts';
import { PhoneRegistrations, type PhoneNumberRecord } from '../models/phone-registrations.ts';
import { SharedDevice, type SharedDeviceRecord } from '../models/shared-device.ts';
import type { AdminApi } from '../services/admin-api.ts';
import type { GuestDiagnostic, PhoneNumberFilter } from '../services/guest-diagnostics.ts';
import { makeReactive } from '../services/make-reactive.ts';

export type GuestDiagnosticsApi = Pick<
	AdminApi,
	'listPhoneNumbers' | 'listSharedDevices' | 'listFrequentNoShows'
>;

/**
 * The Guest Diagnostics screen. Each check is read when it is opened, not with the rest of the
 * dashboard, since each reads every visit on record. The filter and search live here rather than in
 * the screen so they are still set when a worker comes back from a guest's profile.
 */
export class GuestDiagnosticsStore {
	private _phoneRecords: PhoneNumberRecord[] | null = null;
	private _deviceRecords: SharedDeviceRecord[] | null = null;
	private _noShows: NoShowRecord[] | null = null;
	private readonly _failed = new Set<GuestDiagnostic>();
	private _phoneFilter: PhoneNumberFilter = 'same-session';
	private _phoneSearch = '';

	constructor(private readonly api: GuestDiagnosticsApi) {
		makeReactive(this, { api: false });
	}

	get phoneFilter(): PhoneNumberFilter {
		return this._phoneFilter;
	}

	get phoneSearch(): string {
		return this._phoneSearch;
	}

	/**
	 * The numbers to list, what stands out most first; `null` until read. A search looks through every
	 * number, since someone looking one up needs to find it whichever filter is on.
	 */
	get phoneNumbers(): PhoneRegistrations[] | null {
		return (
			this.allPhoneNumbers?.filter(
				(phone) =>
					phone.isIn(this._phoneSearch.trim() ? 'all' : this._phoneFilter) &&
					phone.matches(this._phoneSearch),
			) ?? null
		);
	}

	/** Every phone that held several people's records, the most people first; `null` until read. */
	get sharedDevices(): SharedDevice[] | null {
		return (
			this._deviceRecords
				?.map((record) => new SharedDevice(record))
				.sort((a, b) => SharedDevice.compare(a, b)) ?? null
		);
	}

	/** Everyone who has missed more than one session, the most missed first; `null` until read. */
	get noShows(): NoShowRecord[] | null {
		return this._noShows;
	}

	/** Whether a check could not be read, so the screen can say so and offer to try again. */
	hasFailed(diagnostic: GuestDiagnostic): boolean {
		return this._failed.has(diagnostic);
	}

	setPhoneFilter(filter: PhoneNumberFilter): void {
		this._phoneFilter = filter;
	}

	setPhoneSearch(search: string): void {
		this._phoneSearch = search;
	}

	/** Reads a check. Read again on every visit, keeping what is on screen until the answer comes. */
	async load(diagnostic: GuestDiagnostic): Promise<void> {
		this._failed.delete(diagnostic);

		try {
			await this.read(diagnostic);
		} catch {
			runInAction(() => this._failed.add(diagnostic));
		}
	}

	private get allPhoneNumbers(): PhoneRegistrations[] | null {
		return (
			this._phoneRecords
				?.map((record) => new PhoneRegistrations(record))
				.sort((a, b) => PhoneRegistrations.compare(a, b)) ?? null
		);
	}

	private read(diagnostic: GuestDiagnostic): Promise<void> {
		switch (diagnostic) {
			case 'phone-numbers':
				return this.loadPhoneNumbers();
			case 'shared-phones':
				return this.loadSharedDevices();
			case 'no-shows':
				return this.loadNoShows();
		}
	}

	private async loadPhoneNumbers(): Promise<void> {
		const records = await this.api.listPhoneNumbers();

		runInAction(() => (this._phoneRecords = records));
	}

	private async loadSharedDevices(): Promise<void> {
		const records = await this.api.listSharedDevices();

		runInAction(() => (this._deviceRecords = records));
	}

	private async loadNoShows(): Promise<void> {
		const records = await this.api.listFrequentNoShows();

		runInAction(() => (this._noShows = records));
	}
}
