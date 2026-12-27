import { describe, expect, it, vi } from 'vitest';

import type { PhoneNumberRecord } from '../models/phone-registrations.ts';
import { GuestDiagnosticsStore } from './guest-diagnostics.store.ts';

const shared: PhoneNumberRecord = {
	phone: '+14155550142',
	registrations: ['maria', 'ana'].map((guestId) => ({
		visitId: guestId,
		guestId,
		firstName: guestId,
		lastName: 'Lopez',
		marketEventId: 'nov-14',
		sessionOpensAt: '2026-11-14T17:00:00.000Z',
		status: 'served',
		source: 'self',
		createdAt: '2026-11-14T17:01:00.000Z',
	})),
};
const weekly: PhoneNumberRecord = {
	phone: '+16505550108',
	registrations: [{ ...shared.registrations[0]!, visitId: 'li', guestId: 'li' }],
};

describe('GuestDiagnosticsStore', () => {
	it('starts on numbers shared within a session, and searches every number whichever filter is on', async () => {
		// Arrange
		const store = new GuestDiagnosticsStore({
			listPhoneNumbers: async () => [weekly, shared],
			listSharedDevices: async () => [],
			listFrequentNoShows: async () => [],
		});
		const phones = () => store.phoneNumbers?.map(({ phone }) => phone);

		// Act
		const before = phones();

		await store.load('phone-numbers');
		const first = phones();

		store.setPhoneFilter('all');
		const all = phones();

		store.setPhoneFilter('same-session');
		store.setPhoneSearch('650');

		// Assert
		expect(before).toBeUndefined();
		expect(first).toEqual([shared.phone]);
		expect(all).toEqual([shared.phone, weekly.phone]);
		expect(phones()).toEqual([weekly.phone]);
	});

	it('says which check could not be read, until it is tried again', async () => {
		// Arrange
		const listFrequentNoShows = vi
			.fn()
			.mockRejectedValueOnce(new Error('network'))
			.mockResolvedValueOnce([]);
		const store = new GuestDiagnosticsStore({
			listPhoneNumbers: async () => [],
			listSharedDevices: async () => [],
			listFrequentNoShows,
		});

		// Act
		await store.load('no-shows');
		const failed = [store.hasFailed('no-shows'), store.hasFailed('phone-numbers')];

		await store.load('no-shows');

		// Assert
		expect(failed).toEqual([true, false]);
		expect(store.hasFailed('no-shows')).toBe(false);
		expect(store.noShows).toEqual([]);
	});
});
