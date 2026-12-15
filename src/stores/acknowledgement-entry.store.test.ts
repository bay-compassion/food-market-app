import { describe, expect, it, vi } from 'vitest';

import {
	Acknowledgement,
	AcknowledgementStatement,
	type AcknowledgementRecord,
} from '../models/acknowledgement';
import { AcknowledgementEntryStore } from './acknowledgement-entry.store';

const { foodNeed } = AcknowledgementStatement;
const now = new Date('2026-12-14T17:00:00Z');

function storeWith(acknowledgement: AcknowledgementRecord | null, identified = true) {
	const guestStore = {
		identity: identified
			? {
					firstName: 'Ada',
					lastName: 'Lovelace',
					phone: '555-123-4567',
					pronunciation: '',
					raceEthnicityAnswered: false,
					acknowledgement,
				}
			: null,
		clearAcknowledgement: vi.fn(),
	};

	return { guestStore, store: new AcknowledgementEntryStore(guestStore, () => now) };
}

function given(at: string, version = foodNeed.version) {
	return new Acknowledgement(foodNeed.id, version, new Date(at)).toRecord();
}

describe('AcknowledgementEntryStore', () => {
	it.each([
		['a guest this phone does not know', null, false],
		['a guest who never acknowledged it', null, true],
		['an acknowledgement over a year old', given('2025-12-14T16:59:59Z'), true],
		['an acknowledgement of an older version', given('2026-12-01T00:00:00Z', 0), true],
	])('shows the statement for %s', (_, acknowledgement, identified) => {
		// Arrange
		const { store } = storeWith(acknowledgement, identified);

		// Act
		const { showsStep, isRequired } = store;

		// Assert
		expect(isRequired).toBe(true);
		expect(showsStep).toBe(true);
	});

	it('skips the statement for a guest who acknowledged it within the year', () => {
		// Arrange
		const { store } = storeWith(given('2026-01-02T00:00:00Z'));

		// Act
		const { showsStep, submission } = store;

		// Assert
		expect(showsStep).toBe(false);
		expect(submission).toBeUndefined();
	});

	it('sends the current version once the guest accepts', () => {
		// Arrange
		const { store } = storeWith(null);

		// Act
		store.accept();

		// Assert
		expect(store.showsStep).toBe(false);
		expect(store.submission).toEqual({ statement: foodNeed.id, version: foodNeed.version });
	});

	it('forgets what the phone believed, and asks again, when the server holds none', () => {
		// Arrange
		const { store, guestStore } = storeWith(null);

		store.accept();

		// Act
		store.askAgain();

		// Assert
		expect(guestStore.clearAcknowledgement).toHaveBeenCalledOnce();
		expect(store.showsStep).toBe(true);
		expect(store.askedAgain).toBe(true);
	});
});
