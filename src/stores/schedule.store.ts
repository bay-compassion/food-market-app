import { runInAction } from 'mobx';

import type { MarketClosure } from '../models/market-closure.ts';
import { MarketLocation, type LocalDate } from '../models/market-location.ts';
import { RecurrencePattern } from '../models/recurrence-pattern.ts';
import { ScheduleRow, type ScheduleSession } from '../models/schedule-row.ts';
import { makeReactive } from '../services/make-reactive.ts';
import type { ScheduleApi } from '../services/schedule-api.ts';
import type {
	PatternInput,
	SchedulePayload,
	ScheduleSessionPayload,
	SessionInput,
	SessionTemplate,
} from '../services/schedule-payload.ts';
import type { MarketSessionStore } from './market-session.store.ts';
import type { NotificationStore } from './notification.store.ts';

/** Why a one-off session cannot be added right now, if it cannot. */
export type OneOffBlock = 'active-session' | 'pending-session';

/**
 * A new market's starting point: registration at 10:30 for an hour, drawn by hand, closing itself
 * after 12 hours. It publishes no shopping time until the market sets one.
 */
const newTemplate: SessionTemplate = {
	registrationOpensAt: '10:30',
	registrationDurationMinutes: 60,
	capacity: 50,
	lotteryDelayMinutes: null,
	autoCloseAfterMinutes: 720,
	shoppingStartsAt: null,
	questions: [],
};

export type PipDates = {
	sessions: ReadonlySet<LocalDate>;
	projected: ReadonlySet<LocalDate>;
	closed: ReadonlySet<LocalDate>;
};

/** How far ahead the Close a Date dialog offers the pattern's dates. */
const closableWeeks = 26;

/**
 * The Schedule tab's state: the recurrence pattern, the unfinished sessions, and which calendar
 * month and date the worker is looking at.
 *
 * Constructed only from lazily loaded admin code (see `useScheduleStore`), never from `RootStore`:
 * the models it builds use Luxon, which must stay out of the guest's initial download.
 */
export class ScheduleStore {
	private _payload: SchedulePayload | null = null;
	private _selectedDate: LocalDate | null = null;
	private _visibleMonth: LocalDate | null = null;
	private _isBusy = false;

	constructor(
		private readonly api: ScheduleApi,
		private readonly session: MarketSessionStore,
		private readonly notifications: NotificationStore,
		private readonly now: () => Date = () => new Date(),
	) {
		return makeReactive(this, { api: false, session: false, notifications: false, now: false });
	}

	get isLoaded(): boolean {
		return this._payload !== null;
	}

	get isBusy(): boolean {
		return this._isBusy;
	}

	get selectedDate(): LocalDate | null {
		return this._selectedDate;
	}

	get location(): MarketLocation | null {
		return this._payload ? new MarketLocation(this._payload.location) : null;
	}

	get today(): LocalDate | null {
		return this.location?.localDateOf(this.now()) ?? null;
	}

	/** The first day of the month the calendar shows. */
	get visibleMonth(): LocalDate | null {
		return this._visibleMonth ?? (this.today ? `${this.today.slice(0, 7)}-01` : null);
	}

	get patternInput(): PatternInput | null {
		return this._payload?.pattern ?? null;
	}

	get pattern(): RecurrencePattern | null {
		const record = this._payload?.pattern;
		const location = this.location;

		return record && location ? new RecurrencePattern(record, location, record.closures) : null;
	}

	/** The pattern's closures from today on, earliest first. */
	get upcomingClosures(): MarketClosure[] {
		const today = this.today;

		return today ? (this.pattern?.closuresFrom(today) ?? []) : [];
	}

	/**
	 * The dates the market can still be closed on: the pattern's open dates over the next half year
	 * whose registration has not opened yet.
	 */
	get closableDates(): LocalDate[] {
		const pattern = this.pattern;
		const today = this.today;
		const now = this.now();

		if (!pattern || !today) {
			return [];
		}

		return pattern
			.occurrencesBetween(today, MarketLocation.addDays(today, closableWeeks * 7))
			.filter((date) => pattern.occurrenceOn(date).registrationOpensAt > now);
	}

	get sessions(): ScheduleSessionPayload[] {
		return this._payload?.sessions ?? [];
	}

	/** The location's one unfinished session, if it has one. */
	get unfinishedSession(): ScheduleSessionPayload | null {
		return this.sessions[0] ?? null;
	}

	get rows(): ScheduleRow[] {
		const location = this.location;

		if (!location) {
			return [];
		}

		const pattern = this.pattern;
		const datedRows = [
			...this.sessions.map((session) => ScheduleRow.forSession(scheduleSession(session), location)),
			...this.upcomingClosures.map((closure) => ScheduleRow.forClosure(closure, location)),
		].sort((first, second) => (first.date ?? '').localeCompare(second.date ?? ''));

		return pattern
			? [ScheduleRow.forPattern(pattern, this.unfinishedSession !== null, this.now()), ...datedRows]
			: datedRows;
	}

	/**
	 * The rows for the selected date: its sessions if it has any, otherwise the pattern's row when
	 * the date is one the pattern covers. Every row when no date is selected.
	 */
	get visibleRows(): ScheduleRow[] {
		const date = this._selectedDate;

		if (!date) {
			return this.rows;
		}

		const sessions = this.rows.filter((row) => !row.isPattern && row.matchesDate(date));

		return sessions.length
			? sessions
			: this.rows.filter((row) => row.isPattern && row.matchesDate(date));
	}

	/** The row to highlight: the only one showing for the selected date. */
	get selectedRowId(): string | null {
		return this._selectedDate ? (this.visibleRows[0]?.id ?? null) : null;
	}

	/**
	 * Dates to mark on the visible month: filled for an unfinished session, hollow for a date the
	 * pattern covers after it, crossed for a date it is closed on. Pattern dates are calculated
	 * here, never stored.
	 */
	get pipDates(): PipDates {
		const location = this.location;
		const month = this.visibleMonth;
		const today = this.today;

		if (!location || !month || !today) {
			return { sessions: new Set(), projected: new Set(), closed: new Set() };
		}

		const sessions = new Set(
			this.sessions.map(({ registrationOpensAt }) =>
				location.localDateOf(new Date(registrationOpensAt)),
			),
		);
		const lastSession = [...sessions].sort().at(-1);
		const monthEnd = MarketLocation.addDays(
			`${MarketLocation.addDays(month, 32).slice(0, 7)}-01`,
			-1,
		);
		const from =
			lastSession && lastSession >= today ? MarketLocation.addDays(lastSession, 1) : today;
		const projected = this.pattern
			? this.pattern
					.occurrencesBetween(from > month ? from : month, monthEnd)
					.filter((date) => !sessions.has(date))
			: [];

		const closed = this.upcomingClosures
			.map(({ date }) => date)
			.filter((date) => date >= month && date <= monthEnd);

		return { sessions, projected: new Set(projected), closed: new Set(closed) };
	}

	get canAddPattern(): boolean {
		return this.isLoaded && this.pattern === null;
	}

	/** Null when a one-off session can be added; otherwise what is in the way. */
	get oneOffBlock(): OneOffBlock | null {
		const unfinished = this.unfinishedSession;

		if (!unfinished) {
			return null;
		}

		if (unfinished.status !== 'scheduled') {
			return 'active-session';
		}

		return unfinished.recurrencePatternId && !unfinished.hasVisits ? null : 'pending-session';
	}

	/** What a new pattern or one-off session starts from: the pattern's settings, if there is one. */
	get templateDefaults(): SessionTemplate {
		const pattern = this._payload?.pattern;

		return pattern
			? {
					registrationOpensAt: pattern.registrationOpensAt,
					registrationDurationMinutes: pattern.registrationDurationMinutes,
					capacity: pattern.capacity,
					lotteryDelayMinutes: pattern.lotteryDelayMinutes,
					autoCloseAfterMinutes: pattern.autoCloseAfterMinutes,
					shoppingStartsAt: pattern.shoppingStartsAt,
					questions: pattern.questions,
				}
			: newTemplate;
	}

	/** Whether saving the pattern would regenerate its Pending session, discarding edits to it. */
	get savingPatternReplacesPending(): boolean {
		const unfinished = this.unfinishedSession;

		return (
			unfinished?.status === 'scheduled' &&
			unfinished.recurrencePatternId !== null &&
			!unfinished.hasVisits
		);
	}

	sessionById(id: string): ScheduleSessionPayload | null {
		return this.sessions.find((session) => session.id === id) ?? null;
	}

	/** The dialog values an existing session starts from, in the location's local time. */
	sessionInputFor(id: string): SessionInput | null {
		const session = this.sessionById(id);
		const location = this.location;

		if (!session || !location) {
			return null;
		}

		const opensAt = new Date(session.registrationOpensAt);

		return {
			date: location.localDateOf(opensAt),
			registrationOpensAt: location.formatWallClock(opensAt),
			registrationDurationMinutes: Math.round(
				(new Date(session.registrationClosesAt).valueOf() - opensAt.valueOf()) / 60_000,
			),
			capacity: session.capacity,
			lotteryDelayMinutes: session.lotteryDelayMinutes,
			autoCloseAfterMinutes: session.autoCloseAfterMinutes,
			shoppingStartsAt: session.shoppingStartsAt
				? location.formatWallClock(new Date(session.shoppingStartsAt))
				: null,
			questions: session.questions,
		};
	}

	selectDate(date: LocalDate | null): void {
		this._selectedDate = date;
	}

	setVisibleMonth(month: LocalDate): void {
		this._visibleMonth = `${month.slice(0, 7)}-01`;
	}

	load(): Promise<boolean> {
		return this.apply(() => this.api.load());
	}

	savePattern(input: PatternInput): Promise<boolean> {
		return this.apply(() => this.api.savePattern(input));
	}

	deletePattern(): Promise<boolean> {
		return this.apply(() => this.api.deletePattern());
	}

	createNextSession(): Promise<boolean> {
		return this.apply(() => this.api.createNextSession());
	}

	addOneOff(input: SessionInput): Promise<boolean> {
		return this.apply(() => this.api.addSession(input));
	}

	updateSession(id: string, input: SessionInput): Promise<boolean> {
		return this.apply(() => this.api.updateSession(id, input));
	}

	deleteSession(id: string): Promise<boolean> {
		return this.apply(() => this.api.deleteSession(id));
	}

	closeDate(closure: MarketClosure): Promise<boolean> {
		return this.apply(() => this.api.closeDate(closure));
	}

	reopenDate(date: LocalDate): Promise<boolean> {
		return this.apply(() => this.api.reopenDate(date));
	}

	/** Opens registration on the Pending session now, then refreshes the schedule. */
	async startNow(): Promise<boolean> {
		return this.apply(async () => {
			if (!(await this.session.sendCommand('open_registration'))) {
				throw new Error(this.session.error?.message ?? 'Registration could not be opened.');
			}

			return this.api.load();
		});
	}

	private async apply(request: () => Promise<SchedulePayload>): Promise<boolean> {
		this._isBusy = true;

		try {
			const payload = await request();

			runInAction(() => (this._payload = payload));

			return true;
		} catch (cause) {
			// A refused write is an outcome of what the worker just did, not a state of the schedule,
			// so it is reported and then gone rather than left on the page.
			this.notifications.error(
				cause instanceof Error ? cause.message : 'The schedule could not be updated.',
			);

			return false;
		} finally {
			runInAction(() => (this._isBusy = false));
		}
	}
}

function scheduleSession(payload: ScheduleSessionPayload): ScheduleSession {
	return {
		id: payload.id,
		status: payload.status,
		registrationOpensAt: new Date(payload.registrationOpensAt),
		registrationClosesAt: new Date(payload.registrationClosesAt),
		lotteryDrawsAt: payload.lotteryDrawsAt ? new Date(payload.lotteryDrawsAt) : null,
		recurrencePatternId: payload.recurrencePatternId,
	};
}
