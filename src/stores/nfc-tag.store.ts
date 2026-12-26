import { runInAction } from 'mobx';

import { adminTranslations } from '../adminLocales.ts';
import { makeReactive } from '../services/make-reactive.ts';
import type { NotificationStore } from './notification.store.ts';

/** The link the printed signs carry, through the redirector that counts their scans and taps. */
export const placardUrl = 'https://go.thebaycompassion.org/food-market/placard';

/** The part of Web NFC's `NDEFReader` this uses. TypeScript's DOM types don't include it. */
export type NfcTagWriter = {
	write(
		message: { records: { recordType: 'url'; data: string }[] },
		options: { signal: AbortSignal },
	): Promise<void>;
};

/**
 * This browser's NFC writer, or `null` where there is none. Only Chrome on Android has Web NFC, and
 * only on a secure origin.
 */
export function browserNfcTagWriter(): NfcTagWriter | null {
	const { NDEFReader } = globalThis as { NDEFReader?: new () => NfcTagWriter };

	return NDEFReader ? new NDEFReader() : null;
}

/**
 * Writing a link to an NFC tag held against this phone, from the Dev Mode screen. The write stays
 * pending until a tag touches the phone, so it can be cancelled. Tags are never locked: that can't
 * be undone, and a locked tag can't be pointed at a new link.
 */
export class NfcTagStore {
	private _url = placardUrl;
	/** The write waiting for a tag, if there is one. */
	private pending: AbortController | null = null;

	constructor(
		private readonly notifications: NotificationStore,
		private readonly writer: NfcTagWriter | null = browserNfcTagWriter(),
	) {
		makeReactive(this, { notifications: false, writer: false });
	}

	get isSupported(): boolean {
		return this.writer !== null;
	}

	get url(): string {
		return this._url;
	}

	/** The link as it will be written, or `null` when it isn't a full https address. */
	get link(): string | null {
		try {
			const url = new URL(this._url.trim());

			return url.protocol === 'https:' ? url.href : null;
		} catch {
			return null;
		}
	}

	get isWaitingForTag(): boolean {
		return this.pending !== null;
	}

	chooseUrl(url: string): void {
		this._url = url;
	}

	/**
	 * Waits for a tag and writes the link to it, replacing what it held. Must be called straight from
	 * a tap: Chrome asks for NFC permission the first time, and only in answer to one.
	 */
	async write(): Promise<void> {
		const { link, writer } = this;

		if (!link || !writer || this.pending) {
			return;
		}

		const t = adminTranslations.en.nfcTag;
		const controller = new AbortController();

		this.pending = controller;

		try {
			await writer.write(
				{ records: [{ recordType: 'url', data: link }] },
				{ signal: controller.signal },
			);
			runInAction(() => this.notifications.success(t.written));
		} catch (error) {
			if (!controller.signal.aborted) {
				runInAction(() => this.notifications.error(NfcTagStore.failureText(error)));
			}
		} finally {
			runInAction(() => {
				// A write cancelled and started again has already put its own controller here.
				if (this.pending === controller) {
					this.pending = null;
				}
			});
		}
	}

	/** Stops waiting for a tag. */
	cancel(): void {
		this.pending?.abort();
		this.pending = null;
	}

	/** What to tell the worker, by the names Web NFC gives its failures. */
	private static failureText(error: unknown): string {
		const t = adminTranslations.en.nfcTag;

		switch (error instanceof DOMException ? error.name : null) {
			case 'NotAllowedError':
				return t.notAllowed;
			case 'NotReadableError':
				return t.turnedOff;
			case 'NotSupportedError':
				return t.notSupported;
			default:
				return t.failed;
		}
	}
}
