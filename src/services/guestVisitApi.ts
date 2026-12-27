import type { GuestFormState } from '../components/types';
import type { AcknowledgementRecord, AcknowledgementSubmission } from '../models/acknowledgement';
import type { RaceEthnicityAnswer } from '../models/race-ethnicity';
import type { VisitTrack } from './visit-track';
import type { VisitStatus } from './visitStateMachine';

/**
 * Guest-facing API calls, kept out of `GuestView` so its component stays about orchestrating
 * state rather than parsing responses.
 */

export type CurrentVisit = {
	id: string;
	marketEventId: string;
	status: VisitStatus;
	/** How the guest takes part; absent from older responses, which were all on the lottery's. */
	track?: VisitTrack;
	/** With `priorityNumber` and `standbyNumber`, the guest's number — read it through `QueueNumber.of`. */
	queuePosition: number | null;
	priorityNumber: number | null;
	/** A standby guest's S number; absent from older responses. */
	standbyNumber?: number | null;
	/**
	 * Whether the draw left this visit out because an earlier one used its phone number; absent from
	 * older responses.
	 */
	isRepeatEntry?: boolean;
	aheadOfYou: number | null;
	/** When the guest was called, as an ISO timestamp; `null` until then, and after a return to the queue. */
	calledAt: string | null;
	/** The highest main-series number called in this session; reported while waiting or called. */
	nowCalling: number | null;
	/**
	 * The main numbers called and not yet at the table, most recently called first; reported while
	 * waiting or called. Several at once when a worker calls a batch.
	 */
	called: number[];
	/** The priority numbers (`P1`, …) called and not yet at the table; reported while waiting or called. */
	calledPriority: number[];
};

/**
 * Sent only when the guest changed it on this phone. Absent leaves the stored one alone, so a
 * correction a worker made is not overwritten by a phone that never saw it.
 */
type PronunciationChange = { pronunciation?: string };

export type GuestRegistrationInput = Omit<GuestFormState, 'pronunciation'> &
	PronunciationChange & {
		locale: string;
		marketEventId: string | null;
		answers: Record<string, string | number>;
		/** Sent only while the guest is asked, and only once they have ticked something. */
		raceEthnicity?: RaceEthnicityAnswer;
		/** Sent only when the guest has just accepted the statement on this phone. */
		acknowledgement?: AcknowledgementSubmission;
		source: 'self';
		/** A volunteer checking in for the premarket rather than entering the lottery. The server chooses the session. */
		premarket?: boolean;
		/** The standby ticket a guest pulled at the market: they join the standby list instead. */
		standbyTicket?: string;
	};

export type GuestRegistrationPayload = GuestRegistrationInput & { deviceToken: string | null };

export type GuestRegistrationResult = {
	id: string;
	status: VisitStatus;
	visitToken: string;
	/** Present when the server establishes or replaces this browser's guest credential. */
	deviceToken?: string;
	/** The session a premarket registration joined, which the phone did not name. */
	marketEventId?: string;
	/** Whether the guest's record holds a race and ethnicity answer, so this phone stops asking. */
	raceEthnicityAnswered?: boolean;
	/**
	 * The guest's current acknowledgement, `null` when they have none. Absent for an entry that does
	 * not ask for one — a premarket check-in — which leaves what this phone knew alone.
	 */
	acknowledgement?: AcknowledgementRecord | null;
};

/** The server refused an entry because the guest has not accepted the statement it needs. */
export class AcknowledgementRequiredError extends Error {
	constructor() {
		super('Acknowledgement required');
		this.name = 'AcknowledgementRequiredError';
	}
}

/** Whether a refusal's body names the acknowledgement as what was missing. */
async function refusedForAcknowledgement(response: Response): Promise<boolean> {
	const body: unknown = await response.json().catch(() => null);

	return (
		typeof body === 'object' &&
		body !== null &&
		'fields' in body &&
		typeof body.fields === 'object' &&
		body.fields !== null &&
		'acknowledgement' in body.fields
	);
}

/** Submits a guest's registration, for the lottery or the premarket. Throws if it is refused. */
export async function submitGuestRegistration(
	payload: GuestRegistrationPayload,
): Promise<GuestRegistrationResult> {
	const { premarket, standbyTicket, ...registration } = payload;
	const response = await fetch(
		standbyTicket
			? '/api/standby-registration'
			: premarket
				? '/api/premarket-registration'
				: '/api/lottery-registration',
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(
				standbyTicket ? { ...registration, ticket: standbyTicket } : registration,
			),
		},
	);

	if (!response.ok) {
		throw (await refusedForAcknowledgement(response))
			? new AcknowledgementRequiredError()
			: new Error('Guest submission failed');
	}

	return (await response.json()) as GuestRegistrationResult;
}

export type GuestSignupInput = {
	firstName: string;
	lastName: string;
	phone: string;
	locale: string;
} & PronunciationChange;

export type GuestSignupPayload = GuestSignupInput & { deviceToken: string | null };

export type GuestSignupResult = {
	guestId: string;
	/** Present when the server establishes or replaces this browser's guest credential. */
	deviceToken?: string;
};

/** Submits an identity-only sign-up: no session, no household data. Throws if the server rejects it. */
export async function submitGuestSignup(payload: GuestSignupPayload): Promise<GuestSignupResult> {
	const response = await fetch('/api/guest-information', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload),
	});

	if (!response.ok) {
		throw new Error('Guest sign-up failed');
	}

	return (await response.json()) as GuestSignupResult;
}

/** What a phone receives for scanning a worker's QR code. */
export type GuestClaimResult = {
	deviceToken: string;
	identity: { firstName: string; lastName: string; phone: string; pronunciation: string | null };
	/** The guest's visit in today's session, when they have one. */
	visit: { id: string; marketEventId: string; status: VisitStatus; visitToken: string } | null;
};

/** Redeems a worker's single-use code. Throws if it is unknown, expired, or already used. */
export async function redeemGuestClaim(token: string): Promise<GuestClaimResult> {
	const response = await fetch('/api/guest-claim', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ token }),
	});

	if (!response.ok) {
		throw new Error('Guest claim failed');
	}

	return (await response.json()) as GuestClaimResult;
}

export type CurrentVisitLookup =
	| { found: true; visit: CurrentVisit }
	// The server said the token is finished with: 401, it names no visit; 410, the visit's session
	// has ended. These are the only two answers that mean the stored token should be thrown away.
	| { found: false; reason: 'expired'; status: 401 | 410 }
	// Anything else — no answer at all (`status: null`), a 5xx, a gateway timeout, a rate limit —
	// says nothing about whether the visit still exists, so the token has to be kept.
	| { found: false; reason: 'unreachable'; status: number | null };

/** Looks up the visit for a stored visit token. */
export async function fetchCurrentVisit(token: string): Promise<CurrentVisitLookup> {
	try {
		const response = await fetch('/api/visit', {
			headers: { Authorization: `Bearer ${token}` },
		});

		if (response.status === 401 || response.status === 410) {
			return { found: false, reason: 'expired', status: response.status };
		}

		if (!response.ok) {
			return { found: false, reason: 'unreachable', status: response.status };
		}

		const visit = (await response.json()) as Omit<
			CurrentVisit,
			'priorityNumber' | 'calledAt' | 'called' | 'calledPriority'
		> &
			Partial<Pick<CurrentVisit, 'priorityNumber' | 'calledAt' | 'called' | 'calledPriority'>>;

		// Defaults for the newer fields, so a response that predates them (a rollback, or a deploy
		// still finishing) reads as "none" rather than as `undefined`.
		return {
			found: true,
			visit: { priorityNumber: null, calledAt: null, called: [], calledPriority: [], ...visit },
		};
	} catch {
		return { found: false, reason: 'unreachable', status: null };
	}
}

/** Cancels an in-progress visit. Throws if the server rejects it. */
export async function cancelCurrentVisit(
	token: string,
): Promise<{ id: string; status: VisitStatus }> {
	const response = await fetch('/api/visit', {
		method: 'PATCH',
		headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ action: 'cancel' }),
	});

	if (!response.ok) {
		throw new Error('cancel');
	}

	return (await response.json()) as { id: string; status: VisitStatus };
}
