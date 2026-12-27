import { describe, expect, it } from 'vitest';

import { SharedDevice, type HeldRecord } from './shared-device.ts';

function held(guestId: string, overrides: Partial<HeldRecord> = {}) {
	return {
		installId: 'phone-1',
		guestId,
		firstName: guestId,
		lastName: 'Lopez',
		phone: '+14155550142',
		firstSource: 'registration' as const,
		firstSeenAt: '2026-11-07T17:01:00.000Z',
		lastSeenAt: '2026-11-14T17:01:00.000Z',
		userAgent: null,
		...overrides,
	};
}

describe('SharedDevice', () => {
	it('lists a phone that held two people, and not one that held a person twice', () => {
		// Arrange
		const rows = [
			held('Maria'),
			held('Ana', { lastSeenAt: '2026-11-21T17:01:00.000Z' }),
			{ ...held('li-1', { firstName: 'José' }), installId: 'phone-2' },
			{ ...held('li-2', { firstName: 'jose' }), installId: 'phone-2' },
			{ ...held('Omar'), installId: 'phone-3' },
		];

		// Act
		const devices = SharedDevice.group(rows).map((record) => new SharedDevice(record));

		// Assert
		expect(devices.map(({ installId }) => installId)).toEqual(['phone-1']);
		expect(devices[0]!.names).toEqual(['Ana Lopez', 'Maria Lopez']);
		expect(devices[0]!.phoneNumberCount).toBe(1);
	});

	it('puts a phone with more people first', () => {
		// Arrange
		const two = new SharedDevice({ installId: 'two', held: [held('Maria'), held('Ana')] });
		const three = new SharedDevice({
			installId: 'three',
			held: [held('Li'), held('Omar'), held('Rosa')],
		});

		// Act
		const order = [two, three].sort((a, b) => SharedDevice.compare(a, b));

		// Assert
		expect(order).toEqual([three, two]);
	});

	it.each([
		['Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1', 'iphone'],
		['Mozilla/5.0 (iPad; CPU OS 16_6 like Mac OS X) Safari/604.1', 'ipad'],
		['Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile', 'android'],
		['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1', 'computer'],
		[null, 'unknown'],
	])('reads %s as %s', (userAgent, kind) => {
		// Arrange
		const device = new SharedDevice({ installId: 'phone', held: [held('Maria', { userAgent })] });

		// Act and Assert
		expect(device.kind).toBe(kind);
	});
});
