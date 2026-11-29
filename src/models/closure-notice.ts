import { digitsOf, intlLocaleOf } from './intl-locale.ts';
import type { ClosureReason, MarketClosure } from './market-closure.ts';

/**
 * What the guest is told about the Saturdays ahead that the market is closed: which days, and the
 * notice for why. Built from the closures `/api/market` reports, which run from today up to the
 * next opening, so it is empty whenever nothing is closed before then.
 *
 * Plain `Intl`, no date library: it is read on the guest's first screen. Closed dates are the
 * location's calendar dates, so they are told as dates, with no time zone to shift them.
 */
export class ClosureNotice {
	private readonly closures: readonly MarketClosure[];

	constructor(closures: readonly MarketClosure[]) {
		this.closures = [...closures].sort((first, second) => first.date.localeCompare(second.date));
	}

	get isEmpty(): boolean {
		return this.closures.length === 0;
	}

	/**
	 * The notice the guest reads: the earliest closure's. Closures that run together nearly always
	 * share one, and the details page tells every reason.
	 */
	get reason(): ClosureReason | null {
		return this.closures[0]?.reason ?? null;
	}

	/** Every reason among the closures, earliest first, each once. */
	get reasons(): ClosureReason[] {
		return [...new Set(this.closures.map(({ reason }) => reason))];
	}

	/** Each closed day on its own: "Saturday, December 5". */
	days(locale: string): string[] {
		const format = new Intl.DateTimeFormat(intlLocaleOf(locale), {
			weekday: 'long',
			month: 'long',
			day: 'numeric',
			timeZone: 'UTC',
			calendar: 'gregory',
			numberingSystem: digitsOf(locale),
		});

		return this.closures.map(({ date }) => format.format(new Date(`${date}T00:00:00Z`)));
	}

	/** The closed days as one phrase: "Saturday, December 5 and Saturday, December 12". */
	daysPhrase(locale: string): string {
		return new Intl.ListFormat(intlLocaleOf(locale), { type: 'conjunction' }).format(
			this.days(locale),
		);
	}
}
