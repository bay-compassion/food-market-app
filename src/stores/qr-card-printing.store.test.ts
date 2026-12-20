import { describe, expect, it, vi } from 'vitest';

import { adminTranslations } from '../adminLocales.ts';
import { maxQrCardCopies } from '../services/print-jobs.ts';
import { NotificationStore } from './notification.store.ts';
import { QrCardPrintingStore } from './qr-card-printing.store.ts';

const t = adminTranslations.en.qrCards;

function storeWith(sendQrCards = vi.fn().mockResolvedValue({ queued: true })) {
	const notifications = new NotificationStore();
	const onStationOffline = vi.fn();
	const store = new QrCardPrintingStore({ sendQrCards }, notifications, onStationOffline);

	vi.spyOn(notifications, 'success');
	vi.spyOn(notifications, 'error');

	return { store, sendQrCards, notifications, onStationOffline };
}

describe('QrCardPrintingStore', () => {
	it('sends the chosen card, language and copies, and says they went', async () => {
		// Arrange
		const { store, sendQrCards, notifications } = storeWith();

		store.chooseKind('standby_code');
		store.chooseLocale('zh');
		store.chooseCopies(4);

		// Act
		await store.send();

		// Assert
		expect(sendQrCards).toHaveBeenCalledWith({ kind: 'standby_code', locale: 'zh', copies: 4 });
		expect(notifications.success).toHaveBeenCalledWith(t.sent);
		expect(store.isSending).toBe(false);
	});

	it('prints the premarket card in English, whatever language was chosen', async () => {
		// Arrange
		const { store, sendQrCards } = storeWith();

		store.chooseLocale('ar');
		store.chooseKind('premarket_code');

		// Act
		await store.send();

		// Assert
		expect(store.hasLanguage).toBe(false);
		expect(sendQrCards).toHaveBeenCalledWith({ kind: 'premarket_code', locale: 'en', copies: 1 });
	});

	it('keeps copies between one and the most a request may print', () => {
		// Arrange
		const { store } = storeWith();

		// Act
		const counts = [0, 2.6, 999, Number.NaN].map((copies) => {
			store.chooseCopies(copies);

			return store.copies;
		});

		// Assert
		expect(counts).toEqual([1, 3, maxQrCardCopies, 1]);
	});

	it('marks the station offline when it turns out to be gone', async () => {
		// Arrange
		const { store, notifications, onStationOffline } = storeWith(
			vi.fn().mockResolvedValue({ queued: false, reason: 'station_offline' }),
		);

		// Act
		await store.send();

		// Assert
		expect(onStationOffline).toHaveBeenCalledOnce();
		expect(notifications.error).toHaveBeenCalledWith(t.stationOffline);
	});

	it('says there is no standby code without a session', async () => {
		// Arrange
		const { store, notifications, onStationOffline } = storeWith(
			vi.fn().mockResolvedValue({ queued: false, reason: 'no_session' }),
		);

		// Act
		await store.send();

		// Assert
		expect(notifications.error).toHaveBeenCalledWith(t.noSession);
		expect(onStationOffline).not.toHaveBeenCalled();
	});

	it('says the cards could not be sent when the request fails', async () => {
		// Arrange
		const { store, notifications } = storeWith(vi.fn().mockRejectedValue(new Error('offline')));

		// Act
		await store.send();

		// Assert
		expect(notifications.error).toHaveBeenCalledWith(t.failed);
		expect(store.isSending).toBe(false);
	});
});
