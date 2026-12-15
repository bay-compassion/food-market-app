import { afterEach, describe, expect, it, type vi } from 'vitest';

import { AcknowledgementStatement } from '../../src/models/acknowledgement.js';
import { db, queueResult, resetDbStub } from '../test/dbStub.mjs';
import { acknowledgementEnforced, GuestAcknowledgements } from './guest-acknowledgements.mjs';

const { foodNeed } = AcknowledgementStatement;

afterEach(() => {
	resetDbStub();
	delete process.env.ACKNOWLEDGEMENT_ENFORCED;
});

describe('GuestAcknowledgements.latest', () => {
	it("reads the guest's latest acknowledgement of the statement", async () => {
		// Arrange
		const acknowledgedAt = new Date('2026-12-12T17:00:00Z');

		queueResult([{ statement: foodNeed.id, version: foodNeed.version, acknowledgedAt }]);

		// Act
		const latest = await new GuestAcknowledgements(db as never, 'guest-1').latest(foodNeed);

		// Assert
		expect(latest?.acknowledgedAt).toEqual(acknowledgedAt);
		expect(latest?.version).toBe(foodNeed.version);
	});

	it('is null for a guest who never acknowledged it', async () => {
		// Arrange
		queueResult([]);

		// Act
		const latest = await new GuestAcknowledgements(db as never, 'guest-1').latest(foodNeed);

		// Assert
		expect(latest).toBeNull();
	});
});

describe('GuestAcknowledgements.record', () => {
	it('stores the current version with the language and browser it came from', async () => {
		// Arrange
		const acknowledgedAt = new Date('2026-12-12T17:00:00Z');

		queueResult([{ acknowledgedAt }]);

		// Act
		const recorded = await new GuestAcknowledgements(db as never, 'guest-1').record(foodNeed, {
			locale: 'es',
			installId: 'install-1',
		});

		// Assert
		const insert = db.insert.mock.results[0]!.value as { values: ReturnType<typeof vi.fn> };

		expect(insert.values).toHaveBeenCalledExactlyOnceWith({
			guestId: 'guest-1',
			statement: foodNeed.id,
			version: foodNeed.version,
			locale: 'es',
			installId: 'install-1',
		});
		expect(recorded.toRecord()).toEqual({
			statement: foodNeed.id,
			version: foodNeed.version,
			acknowledgedAt: acknowledgedAt.toISOString(),
		});
	});
});

describe('acknowledgementEnforced', () => {
	it.each([
		[undefined, false],
		['false', false],
		['TRUE ', true],
	])('reads %j as %s', (value, expected) => {
		// Arrange
		if (value !== undefined) {
			process.env.ACKNOWLEDGEMENT_ENFORCED = value;
		}

		// Act
		const enforced = acknowledgementEnforced();

		// Assert
		expect(enforced).toBe(expected);
	});
});
