import { DateTime } from 'luxon';

import type { MarketClosure } from './market-closure.ts';
import { MarketLocation, type LocalDate, type LocalTime } from './market-location.ts';

export type RecurrencePatternRecord = {
	id: string;
	/** The first date the pattern occurs on. It repeats weekly on this date's weekday. */
	startsOn: LocalDate;
	/** When registration opens on each occurrence, in the location's wall-clock time. */
	registrationOpensAt: LocalTime;
	registrationDurationMinutes: number;
	capacity: number;
	lotteryDelayMinutes: number | null;
	autoCloseAfterMinutes: number | null;
	/** When shopping starts on each occurrence, in the location's wall-clock time. */
	shoppingStartsAt: LocalTime | null;
};

/** One date the pattern produces, with its registration window as instants. */
export type Occurrence = {
	date: LocalDate;
	registrationOpensAt: Date;
	registrationClosesAt: Date;
};

/** Everything a new session row needs from the pattern for one occurrence. */
export type PatternSessionValues = Occurrence & {
	locationId: string;
	recurrencePatternId: string;
	capacity: number;
	lotteryDelayMinutes: number | null;
	autoCloseAfterMinutes: number | null;
	shoppingStartsAt: Date | null;
};

const minuteMs = 60_000;
const daysPerWeek = 7;

/**
 * A market's weekly schedule: it occurs every week on the weekday of `startsOn`, from that date
 * onward, until it is deleted — except on the dates it is closed.
 *
 * Built from a stored pattern, the location whose time zone its local times are read in, and the
 * pattern's closures. Occurrences are calculated, never stored — only the next one ever becomes a
 * session, so a closed date is simply never produced.
 */
export class RecurrencePattern {
	constructor(
		private readonly record: RecurrencePatternRecord,
		readonly location: MarketLocation,
		private readonly closureList: readonly MarketClosure[] = [],
	) {}

	get id(): string {
		return this.record.id;
	}

	get startsOn(): LocalDate {
		return this.record.startsOn;
	}

	get registrationOpensAt(): LocalTime {
		return this.record.registrationOpensAt.slice(0, 5);
	}

	get registrationDurationMinutes(): number {
		return this.record.registrationDurationMinutes;
	}

	get capacity(): number {
		return this.record.capacity;
	}

	get lotteryDelayMinutes(): number | null {
		return this.record.lotteryDelayMinutes;
	}

	get autoCloseAfterMinutes(): number | null {
		return this.record.autoCloseAfterMinutes;
	}

	/** `HH:mm`, trimmed of the seconds Postgres returns a `time` with. */
	get shoppingStartsAt(): LocalTime | null {
		return this.record.shoppingStartsAt?.slice(0, 5) ?? null;
	}

	/** The ISO weekday the pattern occurs on: 1 is Monday, 7 is Sunday. */
	get weekday(): number {
		return this.location.weekdayOf(this.startsOn);
	}

	/** "Every Saturday · from Sep 19, 2026". */
	get description(): string {
		const weekdayName = DateTime.fromISO(this.startsOn, { zone: 'utc' })
			.setLocale('en-US')
			.toFormat('cccc');

		return `Every ${weekdayName} · from ${this.location.formatLongDate(this.startsOn)}`;
	}

	/** The pattern's closures, earliest first. */
	get closures(): MarketClosure[] {
		return [...this.closureList].sort((first, second) => first.date.localeCompare(second.date));
	}

	/** The closures on or after `date`, earliest first: the ones still ahead of a guest. */
	closuresFrom(date: LocalDate): MarketClosure[] {
		return this.closures.filter((closure) => closure.date >= date);
	}

	/** The closure on a local date, if the pattern is closed that day. */
	closureOn(date: LocalDate): MarketClosure | null {
		return this.closureList.find((closure) => closure.date === date) ?? null;
	}

	/** Whether a local date is one of the pattern's weeks, whether or not it is closed that day. */
	fallsOn(date: LocalDate): boolean {
		const days = MarketLocation.daysBetween(this.startsOn, date);

		return days >= 0 && days % daysPerWeek === 0;
	}

	/** Whether the pattern occurs on a local date: one of its weeks, and not closed. */
	occursOn(date: LocalDate): boolean {
		return this.fallsOn(date) && !this.closureOn(date);
	}

	/** The registration window of the occurrence on `date`, which must be one the pattern occurs on. */
	occurrenceOn(date: LocalDate): Occurrence {
		if (!this.occursOn(date)) {
			throw new RangeError(`The pattern does not occur on ${date}.`);
		}

		return this.windowOn(date);
	}

	/** The registration window the pattern would have on one of its weeks, closed or not. */
	windowOn(date: LocalDate): Occurrence {
		if (!this.fallsOn(date)) {
			throw new RangeError(`The pattern does not fall on ${date}.`);
		}

		const registrationOpensAt = this.location.instantAt(date, this.registrationOpensAt);

		return {
			date,
			registrationOpensAt,
			registrationClosesAt: new Date(
				registrationOpensAt.valueOf() + this.registrationDurationMinutes * minuteMs,
			),
		};
	}

	/**
	 * The earliest occurrence whose registration opens strictly after `after`.
	 *
	 * Measured from the moment a session ends, this is what makes a session started early — on the
	 * Friday before its Saturday — produce that same Saturday again when it closes. Closed weeks are
	 * passed over; there are only ever finitely many of them.
	 */
	nextOccurrence(after: Date): Occurrence {
		const afterDate = this.location.localDateOf(after);
		const daysFromStart = MarketLocation.daysBetween(this.startsOn, afterDate);
		const weeksAhead = Math.max(0, Math.ceil(daysFromStart / daysPerWeek));
		let candidate = this.windowOn(MarketLocation.addDays(this.startsOn, weeksAhead * daysPerWeek));

		while (candidate.registrationOpensAt <= after || this.closureOn(candidate.date)) {
			candidate = this.windowOn(MarketLocation.addDays(candidate.date, daysPerWeek));
		}

		return candidate;
	}

	/** Every local date the pattern occurs on from `from` to `to`, both inclusive. */
	occurrencesBetween(from: LocalDate, to: LocalDate): LocalDate[] {
		return this.weeksBetween(from, to).filter((date) => !this.closureOn(date));
	}

	/** Every local date that is one of the pattern's weeks from `from` to `to`, closed or not. */
	weeksBetween(from: LocalDate, to: LocalDate): LocalDate[] {
		const daysFromStart = MarketLocation.daysBetween(this.startsOn, from);
		const weeksAhead = Math.max(0, Math.ceil(daysFromStart / daysPerWeek));
		const dates: LocalDate[] = [];

		for (
			let date = MarketLocation.addDays(this.startsOn, weeksAhead * daysPerWeek);
			MarketLocation.daysBetween(date, to) >= 0;
			date = MarketLocation.addDays(date, daysPerWeek)
		) {
			dates.push(date);
		}

		return dates;
	}

	/** The values a new session takes when it is created for the occurrence on `date`. */
	sessionValues(date: LocalDate): PatternSessionValues {
		return {
			...this.occurrenceOn(date),
			locationId: this.location.id,
			recurrencePatternId: this.id,
			capacity: this.capacity,
			lotteryDelayMinutes: this.lotteryDelayMinutes,
			autoCloseAfterMinutes: this.autoCloseAfterMinutes,
			shoppingStartsAt: this.shoppingStartsAt
				? this.location.instantAt(date, this.shoppingStartsAt)
				: null,
		};
	}
}
