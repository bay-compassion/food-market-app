import { runInAction } from 'mobx';

import { adminTranslations } from '../adminLocales.ts';
import type { Locale } from '../locales.ts';
import type { AdminApi } from '../services/admin-api.ts';
import { makeReactive } from '../services/make-reactive.ts';
import { maxQrCardCopies, type QrCardKind, type QrCardRequest } from '../services/print-jobs.ts';
import type { NotificationStore } from './notification.store.ts';

export type QrCardPrintingApi = Pick<AdminApi, 'sendQrCards'>;

/**
 * Printing QR code cards at the print station, from the Today screen: which card, in what
 * language, how many, and sending them. Its own store rather than more of `AdminStore`, which hands
 * it the API and is told, through `onStationOffline`, when the station turned out to be gone.
 */
export class QrCardPrintingStore {
	private _kind: QrCardKind = 'market_flyer';
	private _locale: Locale = 'en';
	private _copies = 1;
	private _isSending = false;

	constructor(
		private readonly api: QrCardPrintingApi,
		private readonly notifications: NotificationStore,
		private readonly onStationOffline: () => void,
	) {
		makeReactive(this, { api: false, notifications: false, onStationOffline: false });
	}

	get kind(): QrCardKind {
		return this._kind;
	}

	/** The language the card prints in. The premarket's is read by volunteers, in English. */
	get locale(): Locale {
		return this.hasLanguage ? this._locale : 'en';
	}

	/** Whether the chosen card is a guest's, printed in the language chosen for it. */
	get hasLanguage(): boolean {
		return this._kind !== 'premarket_code';
	}

	get copies(): number {
		return this._copies;
	}

	get isSending(): boolean {
		return this._isSending;
	}

	chooseKind(kind: QrCardKind): void {
		this._kind = kind;
	}

	chooseLocale(locale: Locale): void {
		this._locale = locale;
	}

	/** Takes how many to print, kept between one and the most one request may print. */
	chooseCopies(copies: number): void {
		this._copies = Number.isFinite(copies)
			? Math.min(maxQrCardCopies, Math.max(1, Math.round(copies)))
			: 1;
	}

	/** Sends the chosen cards to the print station, and says how it went. */
	async send(): Promise<void> {
		const t = adminTranslations.en.qrCards;
		const request: QrCardRequest = { kind: this.kind, locale: this.locale, copies: this.copies };

		this._isSending = true;

		try {
			const result = await this.api.sendQrCards(request);

			runInAction(() => {
				if (result.queued) {
					this.notifications.success(t.sent);
				} else if (result.reason === 'no_session') {
					this.notifications.error(t.noSession);
				} else {
					this.onStationOffline();
					this.notifications.error(t.stationOffline);
				}
			});
		} catch {
			runInAction(() => this.notifications.error(t.failed));
		} finally {
			runInAction(() => (this._isSending = false));
		}
	}
}
