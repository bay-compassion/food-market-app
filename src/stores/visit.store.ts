import { type IReactionDisposer, reaction, runInAction } from 'mobx';

import type { VisitStatus } from '@/services/visitStateMachine.ts';
import type { SessionOverview } from '@/stores/market-session.store.ts';

import { LateArrival } from '../models/late-arrival';
import { NowCalling } from '../models/now-calling';
import { QueueNumber } from '../models/queue-number';
import { SaturdayProgress } from '../models/saturday-progress';
import { reportVisitTokenEvent, type VisitTokenEvent } from '../sentry-visit.ts';
import {
	cancelCurrentVisit,
	type CurrentVisit,
	fetchCurrentVisit,
	type GuestRegistrationResult,
} from '../services/guestVisitApi.ts';
import { makeReactive } from '../services/make-reactive.ts';

const visitTokenStorageKey = 'bay-compassion.visit-token';
const defaultRefreshIntervalMs = 15_000;

export type VisitStoreOptions = {
	storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
	lookupCurrentVisit?: typeof fetchCurrentVisit;
	cancelVisit?: typeof cancelCurrentVisit;
	refreshIntervalMs?: number;
	/** Where drops and failed lookups of the visit token are reported; Sentry by default. */
	reportTokenEvent?: (event: VisitTokenEvent) => void;
};

/** Why a token is dropped without the server having refused it. */
export type VisitResetCause = 'new_session' | 'claimed';

type VisitStoreRoot = {
	session: { readonly currentState: SessionOverview | null };
};

/**
 * Owns a guest's current visit: the device-local visit token, the visit itself, and the background
 * refresh that keeps queue position current while it's still live. Lives on the root store, app
 * lifetime — it keeps polling across route changes rather than just while `GuestView` is mounted,
 * since a guest can wander to `/admin` or `/signup` on the same device and come back.
 */
export class VisitStore {
	private _visitToken: string | null;
	private _currentVisit: CurrentVisit | null = null;
	private _isCancelling = false;
	private _cancelError = false;
	private refreshTimer: ReturnType<typeof setTimeout> | undefined;
	private refreshRequest: Promise<void> | null = null;
	private _nextRefreshAt: number | null = null;
	/** How long a full refresh cycle lasts, so a countdown can render its progress through one. */
	readonly refreshIntervalMs: number;
	private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
	private readonly lookupCurrentVisit: typeof fetchCurrentVisit;
	private readonly cancelRequest: typeof cancelCurrentVisit;
	private readonly reportTokenEvent: (event: VisitTokenEvent) => void;
	/** HTTP statuses already reported as a failed lookup, so an outage is one event per phone. */
	private readonly reportedLookupFailures = new Set<number>();

	private disposers = new Set<IReactionDisposer>();

	get currentVisit(): CurrentVisit | null {
		return this._currentVisit;
	}

	/** Whether the visit this phone holds is for the session `marketEventId` names. */
	belongsTo(marketEventId: string | null | undefined): boolean {
		return !!this._currentVisit && this._currentVisit.marketEventId === marketEventId;
	}

	get status(): VisitStatus | null {
		return this._currentVisit?.status ?? null;
	}

	/** Whether the visit missed out because its phone number was already entered, not by chance. */
	get isRepeatEntry(): boolean {
		return this.status === 'not_placed' && this._currentVisit?.isRepeatEntry === true;
	}

	get isCancelling(): boolean {
		return this._isCancelling;
	}

	/** Only ever set by `cancel` — a registration form's own submission error is a separate concern. */
	get cancelError(): boolean {
		return this._cancelError;
	}

	get isCalled(): boolean {
		return this._currentVisit?.status === 'called';
	}

	get canCancel(): boolean {
		return this._currentVisit?.status === 'registered' || this._currentVisit?.status === 'waiting';
	}

	/**
	 * The guest's number while they wait and once they are called — when a worker at the entrance
	 * checks it against the line.
	 */
	get queueNumber(): QueueNumber | null {
		const visit = this._currentVisit;

		return visit?.status === 'waiting' || visit?.status === 'called' ? QueueNumber.of(visit) : null;
	}

	get guestsAhead(): number | null {
		return this._currentVisit?.status === 'waiting' ? this._currentVisit.aheadOfYou : null;
	}

	/** How long a called guest has kept the check-in desk waiting, once they are called. */
	/** Whether the guest is on the standby list, after the line, rather than in it. */
	get isStandby(): boolean {
		return this._currentVisit?.track === 'postmarket';
	}

	/**
	 * Where the guest stands on today's timetable, or `null` when it has nothing to tell them. The
	 * timetable is the lottery's path — register, draw, travel, shopping — which a standby guest,
	 * already at the market and on a list of their own, has stepped off.
	 */
	get saturdayProgress(): SaturdayProgress | null {
		const status = this._currentVisit?.status;

		return status && !this.isStandby ? SaturdayProgress.forVisit(status) : null;
	}

	get lateArrival(): LateArrival | null {
		const visit = this._currentVisit;

		// A standby guest is admitted at the desk by name: there is no board to warm.
		return visit?.status === 'called' && visit.calledAt && !this.isStandby
			? new LateArrival(new Date(visit.calledAt))
			: null;
	}

	/** The numbers the market is calling right now, while the guest waits and once they are called. */
	get nowCalling(): NowCalling | null {
		const visit = this._currentVisit;

		return visit?.status === 'waiting' || visit?.status === 'called' ? new NowCalling(visit) : null;
	}

	/**
	 * When the next background refresh is due, as epoch milliseconds, or `null` while none is
	 * scheduled. Guests reach for the browser's reload button when nothing on screen admits that
	 * the queue is updating on its own, so the schedule is state the UI can show rather than a
	 * detail hidden inside a timer handle.
	 */
	get nextRefreshAt(): number | null {
		return this._nextRefreshAt;
	}

	/**
	 * A called guest still needs updates — refreshing only while the visit can be cancelled meant the
	 * screen froze on "Called" and never moved on.
	 */
	private get needsPolling(): boolean {
		return (
			this._currentVisit?.status === 'registered' ||
			this._currentVisit?.status === 'waiting' ||
			this._currentVisit?.status === 'called' ||
			this._currentVisit?.status === 'no_show'
		);
	}

	constructor(
		private readonly rootStore: VisitStoreRoot,
		options: VisitStoreOptions = {},
	) {
		this.storage = options.storage ?? window.localStorage;
		this.refreshIntervalMs = options.refreshIntervalMs ?? defaultRefreshIntervalMs;
		this.lookupCurrentVisit = options.lookupCurrentVisit ?? fetchCurrentVisit;
		this.cancelRequest = options.cancelVisit ?? cancelCurrentVisit;
		this.reportTokenEvent = options.reportTokenEvent ?? reportVisitTokenEvent;
		this._visitToken = this.storage.getItem(visitTokenStorageKey);

		this.disposers.add(
			reaction(
				() => {
					const sessionState = this.rootStore.session.currentState;

					return [
						sessionState !== null,
						sessionState?.event?.id ?? null,
						this.currentVisit?.marketEventId ?? null,
					] as const;
				},
				([hasSessionState, marketEventId, visitMarketEventId]) => {
					if (!hasSessionState || !visitMarketEventId) {
						return;
					}

					if (marketEventId !== visitMarketEventId) {
						this.reset('new_session');
					}
				},
			),
		);

		return makeReactive(this, {
			storage: false,
			lookupCurrentVisit: false,
			cancelRequest: false,
			reportTokenEvent: false,
			reportedLookupFailures: false,
			refreshIntervalMs: false,
			refreshTimer: false,
			refreshRequest: false,
		});
	}

	[Symbol.dispose](): void {
		clearTimeout(this.refreshTimer);
		// A symbol-keyed member is not annotated as an action, so the write needs its own.
		runInAction(() => (this._nextRefreshAt = null));

		for (const disposer of this.disposers) {
			disposer();
		}

		this.disposers.clear();
	}

	/** Throws away this phone's visit token. `cause` is reported, since the number goes with it. */
	reset(cause: VisitResetCause) {
		if (this._visitToken) {
			this.reportDrop(cause);
		}

		this.storage.removeItem(visitTokenStorageKey);
		this._visitToken = null;
		this._currentVisit = null;
		this.scheduleRefresh();
	}

	/** Records a registration just submitted through `GuestCombinedForm`. */
	submit(registration: GuestRegistrationResult, marketEventId: string): void {
		this.storage.setItem(visitTokenStorageKey, registration.visitToken);
		this._visitToken = registration.visitToken;
		this._currentVisit = {
			id: registration.id,
			marketEventId,
			status: registration.status,
			queuePosition: null,
			priorityNumber: null,
			aheadOfYou: null,
			calledAt: null,
			nowCalling: null,
			called: [],
			calledPriority: [],
		};
		this.scheduleRefresh();
	}

	/**
	 * Looks up the stored token's visit, if any, and schedules the next refresh. Reuses an
	 * already-running lookup so `GuestView` mounting while the root's own startup refresh is still in
	 * flight doesn't fire a second request.
	 */
	async refresh(): Promise<void> {
		if (this.refreshRequest) {
			return this.refreshRequest;
		}

		this.refreshRequest = this.performRefresh().finally(() => {
			this.refreshRequest = null;
		});

		return this.refreshRequest;
	}

	async cancel(): Promise<void> {
		if (!this._visitToken) {
			return;
		}

		this._isCancelling = true;
		this._cancelError = false;

		try {
			const visit = await this.cancelRequest(this._visitToken);

			runInAction(() => {
				this._currentVisit = { ...this._currentVisit!, ...visit };
			});
		} catch {
			runInAction(() => (this._cancelError = true));
		} finally {
			runInAction(() => (this._isCancelling = false));
		}
	}

	private async performRefresh(): Promise<void> {
		if (!this._visitToken) {
			return;
		}

		const lookup = await this.lookupCurrentVisit(this._visitToken);

		if (!lookup.found) {
			if (lookup.reason === 'unreachable') {
				// Keep the token: only a 401 or 410 says the visit is gone, and a dropped token cannot be
				// recovered once registration closes. The next scheduled refresh tries again.
				if (lookup.status !== null && !this.reportedLookupFailures.has(lookup.status)) {
					this.reportedLookupFailures.add(lookup.status);
					this.reportTokenEvent({ kind: 'lookup_failed', httpStatus: lookup.status });
				}

				this.scheduleRefresh();

				return;
			}
			this.reportDrop(lookup.status === 410 ? 'session_ended' : 'not_recognized');
			this.storage.removeItem(visitTokenStorageKey);
			runInAction(() => {
				this._visitToken = null;
				this._currentVisit = null;
			});
			this.scheduleRefresh();

			return;
		}
		runInAction(() => {
			this._currentVisit = lookup.visit;
		});
		this.scheduleRefresh();
	}

	/** Reports the token about to be thrown away, with the status of the visit it held, if known. */
	private reportDrop(cause: Extract<VisitTokenEvent, { kind: 'dropped' }>['cause']): void {
		this.reportTokenEvent({
			kind: 'dropped',
			cause,
			visitStatus: this._currentVisit?.status ?? null,
		});
	}

	/**
	 * The single place the refresh schedule is written, so `nextRefreshAt` cannot outlive its timer
	 * and leave a countdown ticking on a visit that has stopped refreshing.
	 */
	private scheduleRefresh(): void {
		clearTimeout(this.refreshTimer);

		if (this.needsPolling) {
			this.refreshTimer = setTimeout(() => void this.refresh(), this.refreshIntervalMs);
			runInAction(() => (this._nextRefreshAt = Date.now() + this.refreshIntervalMs));
		} else {
			runInAction(() => (this._nextRefreshAt = null));
		}
	}
}
