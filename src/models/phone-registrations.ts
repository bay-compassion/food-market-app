import type { PhoneNumberFilter } from '../services/guest-diagnostics.ts';
import type { VisitStatus } from '../services/visitStateMachine.ts';
import { GuestReconciliation } from './guest-reconciliation.ts';

/** One registration made with a phone number. */
export type PhoneRegistration = {
	visitId: string;
	guestId: string;
	firstName: string;
	lastName: string;
	marketEventId: string;
	/** When the session's registration opened, as an ISO timestamp: the day of the market. */
	sessionOpensAt: string;
	status: VisitStatus;
	/** `self` from a guest's phone, `admin` by a worker, whose entries the draw never limits. */
	source: string;
	createdAt: string;
};

/** A phone number with every registration made with it, newest first. */
export type PhoneNumberRecord = {
	phone: string;
	registrations: PhoneRegistration[];
};

/** The registrations one session had from a phone number. */
export type PhoneSession = {
	marketEventId: string;
	opensAt: string;
	registrations: PhoneRegistration[];
};

/**
 * How one phone number has been used to register.
 *
 * A number used week after week by one guest is ordinary. What stands out is a number that entered
 * several guest records in one session, or that goes by several names, and often there is a plain
 * reason for either: a household sharing a phone, or a volunteer signing guests up on their own.
 */
export class PhoneRegistrations {
	constructor(private readonly record: PhoneNumberRecord) {}

	/**
	 * Every number with more than one registration. Matched on the exact number, never on
	 * households, which link numbers to each other and would blur which one was typed.
	 */
	static group(rows: Iterable<PhoneRegistration & { phone: string | null }>): PhoneNumberRecord[] {
		const byPhone = new Map<string, PhoneRegistration[]>();

		for (const { phone, ...registration } of rows) {
			// A missing number is stored as null or a bare "+", which would group strangers together.
			if (phone && /\d/.test(phone)) {
				byPhone.set(phone, [...(byPhone.get(phone) ?? []), registration]);
			}
		}

		return [...byPhone]
			.filter(([, registrations]) => registrations.length > 1)
			.map(([phone, registrations]) => ({
				phone,
				registrations: registrations.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
			}));
	}

	/** Orders numbers by what stands out most, then by the latest registration. */
	static compare(a: PhoneRegistrations, b: PhoneRegistrations): number {
		return (
			b.sharedSessions.length - a.sharedSessions.length ||
			b.names.length - a.names.length ||
			b.latestAt.localeCompare(a.latestAt)
		);
	}

	get phone(): string {
		return this.record.phone;
	}

	get registrationCount(): number {
		return this.record.registrations.length;
	}

	/** The different names the number has registered, newest first, spelled as last entered. */
	get names(): string[] {
		const names = new Map<string, string>();

		for (const registration of this.record.registrations) {
			const key = GuestReconciliation.nameKey(registration);

			if (!names.has(key)) {
				names.set(key, `${registration.firstName} ${registration.lastName}`.trim());
			}
		}

		return [...names.values()];
	}

	/** The registrations by session, newest session first. */
	get sessions(): PhoneSession[] {
		const sessions = new Map<string, PhoneSession>();

		for (const registration of this.record.registrations) {
			const { marketEventId, sessionOpensAt } = registration;
			const session = sessions.get(marketEventId) ?? {
				marketEventId,
				opensAt: sessionOpensAt,
				registrations: [],
			};

			session.registrations.push(registration);
			sessions.set(marketEventId, session);
		}

		return [...sessions.values()].sort((a, b) => b.opensAt.localeCompare(a.opensAt));
	}

	/**
	 * The sessions the number entered more than one guest record in. One record registering again
	 * after cancelling is not counted.
	 */
	get sharedSessions(): PhoneSession[] {
		return this.sessions.filter((session) => PhoneRegistrations.isShared(session));
	}

	static isShared({ registrations }: PhoneSession): boolean {
		return new Set(registrations.map(({ guestId }) => guestId)).size > 1;
	}

	isIn(filter: PhoneNumberFilter): boolean {
		switch (filter) {
			case 'same-session':
				return this.sharedSessions.length > 0;
			case 'several-names':
				return this.names.length > 1;
			case 'all':
				return true;
		}
	}

	/** Whether a search finds the number, by any of its digits or any name it registered. */
	matches(search: string): boolean {
		const query = search.trim();

		if (!query) {
			return true;
		}

		// Letters make it a name; "(415) 555" is a number however it is punctuated.
		if (/\p{L}/u.test(query)) {
			const key = GuestReconciliation.nameKey({ firstName: query, lastName: '' });

			return this.record.registrations.some((registration) =>
				GuestReconciliation.nameKey(registration).includes(key),
			);
		}

		const digits = query.replace(/\D/g, '');

		return digits !== '' && this.phone.includes(digits);
	}

	private get latestAt(): string {
		return this.record.registrations[0]?.createdAt ?? '';
	}
}
