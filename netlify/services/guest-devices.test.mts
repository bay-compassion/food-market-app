import { afterEach, describe, expect, it, type vi } from 'vitest';

import { guestDevices } from '../../db/schema.mjs';
import { userAgentMaxLength } from '../../src/services/guest-devices.js';
import { INSTALL_ID_HEADER } from '../../src/services/install-id.js';
import { db, queueResult, resetDbStub } from '../test/dbStub.mjs';
import { GuestDevice } from './guest-devices.mjs';

const installId = '3E0AEF08-EE71-4A6A-9566-87F1F7E93F73';
const safari =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

function request(headers: Record<string, string>) {
	return new Request('https://example.test/api/lottery-registration', { method: 'POST', headers });
}

afterEach(() => {
	resetDbStub();
});

describe('GuestDevice.fromRequest', () => {
	it('reads the install ID, in lower case, and the user agent', () => {
		// Arrange
		const sent = request({ [INSTALL_ID_HEADER]: installId, 'User-Agent': safari });

		// Act
		const device = GuestDevice.fromRequest(sent);

		// Assert
		expect(device?.installId).toBe(installId.toLowerCase());
		expect(device?.userAgent).toBe(safari);
	});

	it.each<{ name: string; headers: Record<string, string> }>([
		{ name: 'no install ID', headers: { 'User-Agent': safari } },
		{ name: 'a malformed one', headers: { [INSTALL_ID_HEADER]: 'not-a-uuid' } },
	])('is no device for a request with $name', ({ headers }) => {
		// Act
		const device = GuestDevice.fromRequest(request(headers));

		// Assert
		expect(device).toBeNull();
	});

	it('cuts an overlong user agent, and keeps none for a blank one', () => {
		// Arrange
		const long = request({ [INSTALL_ID_HEADER]: installId, 'User-Agent': 'x'.repeat(2000) });
		const blank = request({ [INSTALL_ID_HEADER]: installId, 'User-Agent': '   ' });

		// Act
		const cut = GuestDevice.fromRequest(long);
		const none = GuestDevice.fromRequest(blank);

		// Assert
		expect(cut?.userAgent).toHaveLength(userAgentMaxLength);
		expect(none?.userAgent).toBeNull();
	});
});

describe('GuestDevice.recordFor', () => {
	it('adds the browser to the guest, or counts one more use of it', async () => {
		// Arrange
		const device = GuestDevice.fromRequest(
			request({ [INSTALL_ID_HEADER]: installId, 'User-Agent': safari }),
		)!;

		queueResult(undefined);

		// Act
		await device.recordFor(db as never, 'guest-1', 'registration');

		// Assert
		expect(db.insert).toHaveBeenCalledWith(guestDevices);
		const insert = db.insert.mock.results[0]!.value as Record<string, ReturnType<typeof vi.fn>>;

		expect(insert.values).toHaveBeenCalledWith({
			guestId: 'guest-1',
			installId: installId.toLowerCase(),
			firstSource: 'registration',
			userAgent: safari,
		});
		expect(insert.onConflictDoUpdate).toHaveBeenCalledWith(
			expect.objectContaining({ target: [guestDevices.guestId, guestDevices.installId] }),
		);
	});
});
