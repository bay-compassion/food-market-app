import { directionOf, type Locale } from '../locales.ts';
import { premarketUrl } from '../services/premarket.ts';
import type { QrCardKind, QrCardPrintJob } from '../services/print-jobs.ts';
import { standbyUrl } from '../services/standby.ts';
import { NameTag } from './name-tag.ts';

/**
 * A QR code card the print station prints: the premarket's code for volunteers, the session's
 * standby code, or a small market flyer for guests. A value object built from the job, so the
 * station and its stories agree on the card's address, language and size.
 */
export class QrCard {
	/**
	 * The name tag's own label, stood upright: a card is read top to bottom, with the QR code across
	 * the 57 mm width the printer feeds, so no second roll is needed. The desktop app prints a
	 * label taller than it is wide in portrait.
	 */
	static readonly label = {
		widthMm: NameTag.label.heightMm,
		heightMm: NameTag.label.widthMm,
	} as const;

	/** The card's date reads in the card's language. */
	private readonly dateFormat: Intl.DateTimeFormat;

	constructor(private readonly job: QrCardPrintJob) {
		this.dateFormat = new Intl.DateTimeFormat(job.locale, {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
		});
	}

	get kind(): QrCardKind {
		return this.job.kind;
	}

	get locale(): Locale {
		return this.job.locale;
	}

	get dir(): 'ltr' | 'rtl' {
		return directionOf(this.job.locale);
	}

	/**
	 * The address the code opens, on the station's own origin: the premarket's check-in page, the
	 * session's standby page, or the app's home page, where a guest signs up. Null for a standby
	 * card that somehow lost its code, which prints nothing rather than a code that opens nothing.
	 */
	urlAt(origin: string): string | null {
		switch (this.job.kind) {
			case 'premarket_code':
				return premarketUrl(origin);
			case 'standby_code':
				return this.job.standbyCode ? standbyUrl(origin, this.job.standbyCode) : null;
			case 'market_flyer':
				return `${origin}/`;
		}
	}

	/**
	 * The day it was printed. A standby code works for one session only, so its card carries the
	 * date to tell this week's from last week's.
	 */
	get date(): string {
		return this.dateFormat.format(new Date(this.job.requestedAt));
	}
}
