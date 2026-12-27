/**
 * The checks on the Guest Diagnostics screen, in the order its chips offer them. The id is both the
 * route's segment (`/admin/guest-diagnostics/no-shows`) and the endpoint's.
 */
export const guestDiagnostics = ['phone-numbers', 'shared-phones', 'no-shows'] as const;

export type GuestDiagnostic = (typeof guestDiagnostics)[number];

export function isGuestDiagnostic(value: unknown): value is GuestDiagnostic {
	return guestDiagnostics.some((diagnostic) => diagnostic === value);
}

/** The narrower lists the phone number check offers, each naming a way a number can be shared. */
export const phoneNumberFilters = ['same-session', 'several-names', 'all'] as const;

export type PhoneNumberFilter = (typeof phoneNumberFilters)[number];
