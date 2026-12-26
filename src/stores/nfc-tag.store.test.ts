import { describe, expect, it, vi } from 'vitest';

import { adminTranslations } from '../adminLocales.ts';
import { NfcTagStore, placardUrl, type NfcTagWriter } from './nfc-tag.store.ts';
import { NotificationStore } from './notification.store.ts';

const t = adminTranslations.en.nfcTag;

/** Waits for a tag that never comes, until the write is cancelled. */
const waitForever: NfcTagWriter['write'] = (_message, { signal }) =>
	new Promise((_resolve, reject) => {
		signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
	});

function storeWith(write = vi.fn<NfcTagWriter['write']>().mockResolvedValue(undefined)) {
	const notifications = new NotificationStore();
	const store = new NfcTagStore(notifications, { write });
	const success = vi.spyOn(notifications, 'success');
	const error = vi.spyOn(notifications, 'error');

	return { store, write, success, error };
}

describe('NfcTagStore', () => {
	it('writes the placard’s link unless another is entered, and says it was written', async () => {
		// Arrange
		const { store, write, success } = storeWith();

		// Act
		await store.write();

		// Assert
		expect(write).toHaveBeenCalledWith(
			{ records: [{ recordType: 'url', data: placardUrl }] },
			{ signal: expect.any(AbortSignal) as AbortSignal },
		);
		expect(success).toHaveBeenCalledWith(t.written);
		expect(store.isWaitingForTag).toBe(false);
	});

	it.each(['', 'go.thebaycompassion.org', 'http://example.org', 'https://', 'javascript:alert(1)'])(
		'refuses to write %j',
		async (url) => {
			// Arrange
			const { store, write } = storeWith();

			store.chooseUrl(url);

			// Act
			await store.write();

			// Assert
			expect(store.link).toBeNull();
			expect(write).not.toHaveBeenCalled();
		},
	);

	it.each([
		['NotAllowedError', t.notAllowed],
		['NotReadableError', t.turnedOff],
		['NotSupportedError', t.notSupported],
		['NetworkError', t.failed],
		// Chrome stops a write itself when the page is hidden; nobody cancelled, so it is a failure.
		['AbortError', t.failed],
	])('explains a %s', async (name, message) => {
		// Arrange
		const write = vi.fn<NfcTagWriter['write']>().mockRejectedValue(new DOMException('', name));
		const { store, error } = storeWith(write);

		// Act
		await store.write();

		// Assert
		expect(error).toHaveBeenCalledWith(message);
		expect(store.isWaitingForTag).toBe(false);
	});

	it('stops waiting when cancelled, without calling it a failure', async () => {
		// Arrange
		const { store, error } = storeWith(vi.fn(waitForever));
		const writing = store.write();

		// Act
		store.cancel();
		await writing;

		// Assert
		expect(store.isWaitingForTag).toBe(false);
		expect(error).not.toHaveBeenCalled();
	});

	it('keeps waiting on a write started right after one was cancelled', async () => {
		// Arrange
		const { store } = storeWith(vi.fn(waitForever));
		const cancelled = store.write();

		store.cancel();

		// Act
		void store.write();
		await cancelled;

		// Assert
		expect(store.isWaitingForTag).toBe(true);
	});

	it('is unsupported in a browser without Web NFC', () => {
		// Act
		const store = new NfcTagStore(new NotificationStore());

		// Assert
		expect(store.isSupported).toBe(false);
	});
});
