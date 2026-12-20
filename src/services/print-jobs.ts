import type { Locale } from '../locales.ts';
import type { VisitTrack } from './visit-track.ts';

/**
 * A name tag waiting at the print station, as `GET /api/admin/print-jobs` returns it. Only what the
 * label shows travels: the first name, the last name's initial, how to say the name, the queue
 * number, and the language.
 */
export type NameTagPrintJob = {
	kind: 'name_tag';
	/** Sorts in the order the tags were sent. */
	id: string;
	visitId: string;
	firstName: string;
	lastInitial: string;
	pronunciation: string | null;
	queuePosition: number | null;
	priorityNumber: number | null;
	/** A standby guest's S number. */
	standbyNumber: number | null;
	/** A premarket volunteer's tag shows `V` in place of a number. */
	track: VisitTrack;
	locale: Locale;
	/** ISO timestamp. */
	requestedAt: string;
};

/**
 * The QR code cards a worker prints on the label printer, upright rather than across: the
 * premarket's code, the session's standby code, and a small market flyer for guests, for when the
 * paper ones run out.
 */
export const qrCardKinds = ['premarket_code', 'standby_code', 'market_flyer'] as const;

export type QrCardKind = (typeof qrCardKinds)[number];

export function isQrCardKind(value: unknown): value is QrCardKind {
	return qrCardKinds.some((kind) => kind === value);
}

/**
 * A QR code card waiting at the print station. The station builds each card's address from its own
 * origin, as the posters do; only the standby code, which the station's account may not read,
 * travels with the job. `locale` is the language a guest card prints in; the premarket's card is
 * read by volunteers, in English.
 */
export type QrCardPrintJob = {
	kind: QrCardKind;
	id: string;
	locale: Locale;
	/** The session's standby code, on a `standby_code` card; null on any other. */
	standbyCode: string | null;
	/** ISO timestamp. */
	requestedAt: string;
};

/** Anything the print station prints. */
export type PrintJob = NameTagPrintJob | QrCardPrintJob;

/** What a worker asks for when printing QR code cards: which card, in what language, how many. */
export type QrCardRequest = { kind: QrCardKind; locale: Locale; copies: number };

/** The most cards one request prints: a stack to hand out, not a roll's worth. */
export const maxQrCardCopies = 25;

/**
 * What `POST /api/admin/print-jobs` (and its `test` and `cards` siblings) answer: sent to the
 * station; no station to send it to; or, for a standby card, no session with a code to print.
 */
export type PrintJobSubmission =
	| { queued: true }
	| { queued: false; reason: 'station_offline' | 'no_session' };
