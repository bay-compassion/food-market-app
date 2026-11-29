import type { LocalDate } from './market-location.ts';

/**
 * Why the market is closed on a date it would otherwise open. Each reason is a notice in the
 * guest's copy (`closureNotice.reasons` in `src/locales.ts`), told in every language, so a reason
 * is added in code rather than typed in by an admin.
 */
export const closureReasons = ['general'] as const;

export type ClosureReason = (typeof closureReasons)[number];

/** A date the recurrence pattern skips, and why. */
export type MarketClosure = {
	date: LocalDate;
	reason: ClosureReason;
};

export function isClosureReason(value: unknown): value is ClosureReason {
	return closureReasons.some((reason) => reason === value);
}
