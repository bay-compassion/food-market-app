import { runInAction } from 'mobx';

import { ClosureNotice } from '../models/closure-notice.ts';
import type { MarketClosure } from '../models/market-closure.ts';
import { NextRegistration, type NextRegistrationWindow } from '../models/next-registration.ts';
import { RegistrationClock } from '../models/registration-clock.ts';
import { SaturdayClock } from '../models/saturday-clock.ts';
import { SessionMilestones } from '../models/session-milestones.ts';
import { makeReactive } from '../services/make-reactive.ts';
import { PageVisibilityPoller } from '../services/page-visibility-poller.ts';
import { type SessionCommand, SessionStatusEnum } from '../services/sessionStateMachine.ts';
import type { VisitStatus } from '../services/visitStateMachine.ts';

export type SessionQuestion = {
	id: string;
	prompt: string;
	type: 'text' | 'scale';
	required: boolean;
};

export type SessionEvent = {
	id: string;
	registrationOpensAt: string;
	registrationClosesAt: string;
	registrationGraceEndsAt?: string | null;
	capacity: number;
	status: SessionStatusEnum;
	/** Null for a one-off session. */
	recurrencePatternId?: string | null;
	lotteryDelayMinutes?: number | null;
	autoCloseAfterMinutes?: number | null;
	/** When the lottery draws on its own; null when it is drawn by hand. */
	lotteryDrawsAt?: string | null;
	/** When the session ends on its own; null when it never does. */
	autoClosesAt?: string | null;
	/** When shopping is published to start; null when no time is set, absent from older responses. */
	shoppingStartsAt?: string | null;
};

export type MarketEventTiming = Pick<SessionEvent, 'id' | 'status'> & {
	registrationOpensAt: Date;
	registrationClosesAt: Date;
};

export type SessionOverview = {
	event: SessionEvent | null;
	/** When registration next opens, for the guest's copy; absent from older responses. */
	nextRegistration?: NextRegistrationWindow | null;
	/** The closed dates from today up to the next registration; absent from older responses. */
	closures?: MarketClosure[];
	questions: SessionQuestion[];
	/** Visits in the line, by status. Premarket volunteers are counted apart, in `premarketCount`. */
	counts: Partial<Record<VisitStatus, number>>;
	/** Volunteers who shopped in the premarket; absent from older responses. */
	premarketCount?: number;
};

type SessionCommandParameters = {
	pause_lottery: undefined;
	open_registration: undefined;
	postpone_registration: { minutes: number };
	update_registration: { registrationClosesAt: string; capacity: number };
	close_registration: undefined;
	reopen_registration: undefined;
	postpone_lottery: { minutes: number };
	run_lottery: undefined;
	close_session: undefined;
	reset_session: undefined;
};

export type MarketSessionStoreOptions = {
	pollIntervalMs?: number;
	/** Supplies authentication or other request headers without coupling the store to Auth0. */
	requestHeaders?: () => HeadersInit | Promise<HeadersInit>;
	/** Sends the store's requests. Injected by a story or test so a fake never touches `window`. */
	fetch?: typeof fetch;
	/**
	 * Tell the next registration without a date — "next Saturday" — for the guides and videos,
	 * which are watched on any day and must not name one that has passed.
	 */
	undatedNextRegistration?: boolean;
};

const defaultPollIntervalMs = 5_000;

export class MarketSessionStore {
	private _currentState: SessionOverview | null = null;
	private _error: Error | null = null;
	private _isLoading = false;
	private _isPolling = false;
	private _pendingCommands = 0;
	private pagePoller: PageVisibilityPoller | null = null;
	private statusRequest: Promise<void> | null = null;
	private requestRevision = 0;
	private readonly pollIntervalMs: number;
	private readonly requestHeaders: () => HeadersInit | Promise<HeadersInit>;
	private readonly fetch: typeof fetch;
	private readonly undatedNextRegistration: boolean;

	get currentState(): SessionOverview | null {
		return this._currentState;
	}

	get currentStatus(): SessionStatusEnum | null {
		return this._currentState?.event?.status ?? null;
	}

	get isActive(): boolean {
		if (!this.currentStatus) {
			return false;
		}

		return [
			SessionStatusEnum.REGISTRATION_OPEN,
			SessionStatusEnum.REGISTRATION_CLOSED,
			SessionStatusEnum.LOTTERY_PENDING,
			SessionStatusEnum.SERVICE_STARTED,
		].includes(this.currentStatus);
	}

	get marketEvent(): MarketEventTiming | null {
		const event = this._currentState?.event;

		return event
			? {
					...event,
					registrationOpensAt: new Date(event.registrationOpensAt),
					registrationClosesAt: new Date(event.registrationClosesAt),
				}
			: null;
	}

	/**
	 * When registration next opens, as the guest's copy tells it: dated from the schedule, "every
	 * Saturday" when the server has none to say — or "next Saturday" in a guide, which must not date it.
	 */
	get nextRegistration(): NextRegistration {
		const window = this._currentState?.nextRegistration;

		if (this.undatedNextRegistration) {
			return NextRegistration.next;
		}

		return window ? new NextRegistration(window) : NextRegistration.every;
	}

	/**
	 * The Saturdays ahead the market is closed, for the guest's notice. Always empty in a guide,
	 * which is watched on any day and must not name a date.
	 */
	get closureNotice(): ClosureNotice {
		return new ClosureNotice(
			this.undatedNextRegistration ? [] : (this._currentState?.closures ?? []),
		);
	}

	/** The guest's countdown strip, or `null` when there is no market to count toward. */
	get registrationClock(): RegistrationClock | null {
		const event = this.marketEvent;

		return event ? new RegistrationClock(event) : null;
	}

	/** Today's published timetable clock, rebuilt from observable session state. */
	/** The current session's market day at a glance, for the admin's Today screen. */
	get milestones(): SessionMilestones | null {
		const event = this.currentState?.event;

		if (!event) {
			return null;
		}

		return new SessionMilestones({
			status: event.status,
			registrationOpensAt: new Date(event.registrationOpensAt),
			registrationClosesAt: new Date(event.registrationClosesAt),
			registrationGraceEndsAt: event.registrationGraceEndsAt
				? new Date(event.registrationGraceEndsAt)
				: null,
			lotteryDelayMinutes: event.lotteryDelayMinutes,
			lotteryDrawsAt: event.lotteryDrawsAt ? new Date(event.lotteryDrawsAt) : null,
			shoppingStartsAt: event.shoppingStartsAt ? new Date(event.shoppingStartsAt) : null,
		});
	}

	get saturdayClock(): SaturdayClock | null {
		const event = this.marketEvent;

		return this.isActive && event ? new SaturdayClock(event) : null;
	}

	get error(): Error | null {
		return this._error;
	}

	get isLoading(): boolean {
		return this._isLoading;
	}

	get isSending(): boolean {
		return this._pendingCommands > 0;
	}

	get isPolling(): boolean {
		return this._isPolling;
	}

	constructor(options: MarketSessionStoreOptions = {}) {
		this.pollIntervalMs = options.pollIntervalMs ?? defaultPollIntervalMs;
		this.requestHeaders = options.requestHeaders ?? (() => ({}));
		// Bound, because a bare `fetch` called as a method throws "Illegal invocation".
		this.fetch = options.fetch ?? ((...request) => fetch(...request));
		this.undatedNextRegistration = options.undatedNextRegistration ?? false;

		return makeReactive(this, {
			pollIntervalMs: false,
			requestHeaders: false,
			fetch: false,
			undatedNextRegistration: false,
			pagePoller: false,
			statusRequest: false,
			requestRevision: false,
		});
	}

	[Symbol.dispose](): void {
		this.stopPolling();
	}

	startPolling(): void {
		if (!this.pagePoller) {
			this.pagePoller = new PageVisibilityPoller(
				() => void this.poll(),
				this.pollIntervalMs,
				// A callback from outside the store, so the write needs to be an action of its own.
				(isPolling) => runInAction(() => (this._isPolling = isPolling)),
			);
		}

		this.pagePoller.start();
	}

	stopPolling(): void {
		this.pagePoller?.stop();
	}

	async getStatus(): Promise<void> {
		// Reuse an active status request so a slow connection cannot accumulate polls.
		if (this.statusRequest) {
			return this.statusRequest;
		}

		this.statusRequest = this.fetchStatus().finally(() => {
			this.statusRequest = null;
		});

		return this.statusRequest;
	}

	async sendCommand<Command extends SessionCommand>(
		command: Command,
		...parameters: SessionCommandParameters[Command] extends undefined
			? []
			: [parameters: SessionCommandParameters[Command]]
	): Promise<boolean> {
		return this.sendMutation({ action: command, ...parameters[0] });
	}

	/** Applies a market overview returned by another endpoint, such as the demo-data loader. */
	applyServerState(overview: SessionOverview): void {
		this.requestRevision += 1;
		this._currentState = overview;
		this._error = null;
	}

	onStateChanged(overview: SessionOverview) {
		if (!overview?.event) {
			return;
		}

		switch (overview.event.status) {
			case SessionStatusEnum.REGISTRATION_OPEN:
				// Handle idle state
				break;
			case SessionStatusEnum.LOTTERY_PENDING:
				// Handle lottery pending state
				break;
			case SessionStatusEnum.SERVICE_STARTED:
				// Handle service started state
				break;
		}
	}

	private async sendMutation(body: object): Promise<boolean> {
		const revision = ++this.requestRevision;

		this._pendingCommands += 1;
		this._error = null;

		try {
			const headers = new Headers(await this.requestHeaders());

			headers.set('Content-Type', 'application/json');

			const response = await this.fetch('/api/admin/market', {
				method: 'POST',
				headers,
				body: JSON.stringify(body),
			});

			if (!response.ok) {
				throw await responseError(response, 'Failed to update the market session');
			}

			const overview = (await response.json()) as SessionOverview;

			if (revision === this.requestRevision) {
				runInAction(() => (this._currentState = overview));
			}

			return true;
		} catch (cause) {
			if (revision === this.requestRevision) {
				runInAction(() => (this._error = errorFrom(cause, 'Failed to update the market session')));
			}

			return false;
		} finally {
			runInAction(() => (this._pendingCommands -= 1));
		}
	}

	private async poll(): Promise<void> {
		// A command returns the authoritative post-transition overview. Do not let a GET that starts
		// while the command is in flight race that response and replace it with an older snapshot.
		if (this.isSending) {
			return;
		}

		try {
			await this.getStatus();
		} catch {
			// Polling errors are observable through `error`; a timer callback must not reject.
		}
	}

	private async fetchStatus(): Promise<void> {
		const revision = ++this.requestRevision;

		this._isLoading = true;
		this._error = null;

		try {
			const headers = new Headers(await this.requestHeaders());
			const endpoint = headers.has('Authorization') ? '/api/admin/market/overview' : '/api/market';
			const response = await this.fetch(endpoint, { headers });

			if (!response.ok) {
				throw await responseError(response, 'Failed to fetch market status');
			}

			const overview = (await response.json()) as SessionOverview;

			if (revision === this.requestRevision) {
				runInAction(() => (this._currentState = overview));
			}
		} catch (cause) {
			const error = errorFrom(cause, 'Failed to fetch market status');

			if (revision === this.requestRevision) {
				runInAction(() => (this._error = error));
			}
			throw error;
		} finally {
			runInAction(() => (this._isLoading = false));
		}
	}
}

function errorFrom(cause: unknown, fallback: string): Error {
	return cause instanceof Error ? cause : new Error(fallback);
}

async function responseError(response: Response, fallback: string): Promise<Error> {
	try {
		const body = (await response.json()) as { error?: unknown };

		if (typeof body.error === 'string' && body.error) {
			return new Error(body.error);
		}
	} catch {
		// An error response is not required to contain JSON.
	}

	return new Error(fallback);
}
