import { reaction, runInAction, type IReactionDisposer } from 'mobx';

import { adminTranslations } from '../adminLocales.ts';
import { QueueNumber } from '../models/queue-number.ts';
import { QueueSearch } from '../models/queue-search.ts';
import { TicketOrder, type TicketOrderKey } from '../models/ticket-order.ts';
import type { GuestDetails, QueueGuest } from '../services/admin-api.ts';
import {
	manualAdmissionsFor,
	type ManualAdmission,
	type QueuePlacement,
} from '../services/guestAdmission.ts';
import { makeReactive } from '../services/make-reactive.ts';
import { PageVisibilityPoller } from '../services/page-visibility-poller.ts';
import { QueueRoster } from '../services/queue-roster.ts';
import { SessionStatusEnum } from '../services/sessionStateMachine.ts';
import type { VisitEvent } from '../services/visit-events.ts';
import type { VisitCommand } from '../services/visitStateMachine.ts';
import type { AdminStore } from './admin.store.ts';
import type { MarketSessionStore } from './market-session.store.ts';
import { NotificationStore } from './notification.store.ts';
import type { TicketList, TicketSearchResult } from './ticket-list.ts';

export type QueueDeskStoreOptions = {
	pollIntervalMs?: number;
	/** Where the outcome of sending a name tag is raised. `QueueDesk` passes the app's own. */
	notifications?: NotificationStore;
};

/** The queue screen's sections, each of which a volunteer can fold away. */
export type QueueSectionId = TicketSectionId | 'households';

/** The sections that hold tickets, which is where a search looks. */
export type TicketSectionId =
	| 'called'
	| 'waiting'
	| 'standby'
	| 'noShows'
	| 'notPlaced'
	| 'done'
	| 'premarket';

/** Which screen the queue desk shows. */
export type QueueDeskPhase = 'loading' | 'not_permitted' | 'not_started' | 'serving' | 'ended';

const defaultPollIntervalMs = 5_000;

/**
 * The `/queue` screen's state: the session's guests, kept fresh for several volunteers working the
 * same line from their own phones, and the one ticket this volunteer has open.
 *
 * Screen-lifetime, like `KioskStore` — it polls only while the screen is up. It composes over
 * `AdminStore`, which still owns the guest list and every command that changes it, and reads none
 * of the guest database or history the dashboard loads: this screen runs on a volunteer's phone.
 */
export class QueueDeskStore implements TicketList {
	private _selectedVisitId: string | null = null;
	private _isStarted = false;
	private _isAddingGuest = false;
	private readonly poller: PageVisibilityPoller;
	private request: Promise<void> | null = null;
	/** The open ticket's history, and which visit it belongs to — it outlives a switch of ticket. */
	private _history: { visitId: string; events: VisitEvent[] } | null = null;
	private readonly stopHistory: IReactionDisposer;
	private readonly notifications: NotificationStore;
	private _printStationOnline = false;
	/** The visit whose name tag is on its way to the print station, so a second tap waits. */
	private _sendingTagFor: string | null = null;
	/** The visits whose name tag this screen has sent, so serving one doesn't print it again. */
	private readonly _sentTags = new Set<string>();
	/** The guest whose pronunciation and notes are being saved, so a second tap waits. */
	private _savingDetailsFor: string | null = null;
	private _searchQuery = '';
	private _isSearching = false;
	private _orderKey: TicketOrderKey = 'queue';
	private readonly _collapsed = new Set<QueueSectionId>();

	constructor(
		private readonly admin: AdminStore,
		private readonly session: MarketSessionStore,
		options: QueueDeskStoreOptions = {},
	) {
		this.poller = new PageVisibilityPoller(
			() => void this.refresh(),
			options.pollIntervalMs ?? defaultPollIntervalMs,
			() => {},
		);

		this.notifications = options.notifications ?? new NotificationStore();

		makeReactive(this, {
			notifications: false,
			admin: false,
			session: false,
			poller: false,
			request: false,
			stopHistory: false,
		});

		// Read when a ticket opens, and again when its status changes — usually another volunteer
		// acting on the same guest. Not on every poll: the history only grows when the status moves.
		this.stopHistory = reaction(
			() => (this.selected ? `${this.selected.id}:${this.selected.status}` : null),
			(key) => {
				if (key) {
					void this.loadHistory();
				}
			},
		);
	}

	/**
	 * The open ticket's history, oldest first, or `null` until it has loaded. A reload for the same
	 * ticket keeps the previous list on screen rather than blanking it.
	 */
	get history(): VisitEvent[] | null {
		return this._history?.visitId === this._selectedVisitId ? this._history.events : null;
	}

	/** Reads the open ticket's history. A failed read shows an empty history, never an error. */
	async loadHistory(): Promise<void> {
		const visitId = this._selectedVisitId;

		if (!visitId) {
			return;
		}

		const events = await this.admin.listVisitEvents(visitId).catch(() => []);

		runInAction(() => {
			// The volunteer may have moved on to another ticket while this was in flight.
			if (this._selectedVisitId === visitId) {
				this._history = { visitId, events };
			}
		});
	}

	get phase(): QueueDeskPhase {
		if (!this._isStarted) {
			return 'loading';
		}

		if (!this.admin.can('run:queue')) {
			return 'not_permitted';
		}

		switch (this.session.currentStatus) {
			case SessionStatusEnum.SERVICE_STARTED:
				return 'serving';
			case SessionStatusEnum.ENDED:
				return 'ended';
			default:
				return 'not_started';
		}
	}

	/** The current session's guests. The admin list can briefly hold a previous session's. */
	get guests(): QueueGuest[] {
		const eventId = this.session.currentState?.event?.id;

		return this.admin.sessionGuests.filter((guest) => guest.marketEventId === eventId);
	}

	/**
	 * The whole line, which every decision reads: who is next, whether serving calls someone, and
	 * whether service is through. Never filtered by the search — see `searchResults`.
	 */
	get roster(): QueueRoster {
		return new QueueRoster(this.guests);
	}

	/**
	 * The line's sections as the lists show them, in the order the volunteer chose to read them —
	 * except those waiting, who always read as the line, top to bottom, so nobody mistakes a name
	 * at the top for the next to be called. Display only, like `searchResults`: the call button and
	 * every other decision read `roster`.
	 */
	get listed(): Record<TicketSectionId, QueueGuest[]> {
		const { roster, order } = this;

		return {
			called: order.apply(roster.called),
			waiting: roster.waiting,
			// S order is the list's own order, like the line's.
			standby: roster.standby,
			noShows: order.apply(roster.noShows),
			notPlaced: order.apply(roster.notPlaced),
			done: order.apply(roster.done),
			premarket: order.apply(roster.premarket),
		};
	}

	get order(): TicketOrder {
		return new TicketOrder(this._orderKey);
	}

	setOrder(key: TicketOrderKey): void {
		this._orderKey = key;
	}

	get search(): QueueSearch {
		return new QueueSearch(this._searchQuery);
	}

	setSearchQuery(query: string): void {
		this._searchQuery = query;
	}

	/** Whether the search dialog is up. */
	get isSearching(): boolean {
		return this._isSearching;
	}

	openSearch(): void {
		this._isSearching = true;
	}

	/** Puts the search away, and what was typed with it, so the next one starts afresh. */
	closeSearch(): void {
		this._isSearching = false;
		this._searchQuery = '';
	}

	/**
	 * The tickets the search finds, grouped as the lists group them and in the same order — or none
	 * until something is typed. A display-only reading: the line the desk acts on is `roster`.
	 */
	get searchResults(): (TicketSearchResult & { section: TicketSectionId })[] {
		const { search, listed } = this;
		const t = adminTranslations.en.queueDesk;

		if (!search.isActive) {
			return [];
		}

		const titles: Record<TicketSectionId, string> = {
			called: t.called,
			waiting: t.waiting,
			standby: t.standby,
			noShows: t.noShows,
			notPlaced: t.notPlaced,
			done: t.done,
			premarket: t.premarket,
		};

		return (Object.keys(titles) as TicketSectionId[])
			.map((section) => ({
				section,
				title: titles[section],
				guests: listed[section].filter((guest) => search.matches(guest)),
			}))
			.filter(({ guests }) => guests.length > 0);
	}

	/** Opens the one ticket the search found, for a volunteer who presses Enter. Else nothing. */
	selectSoleSearchResult(): void {
		const found = this.searchResults.flatMap(({ guests }) => guests);

		if (found.length === 1) {
			this.select(found[0]!);
		}
	}

	isCollapsed(section: QueueSectionId): boolean {
		return this._collapsed.has(section);
	}

	toggleSection(section: QueueSectionId): void {
		if (this._collapsed.has(section)) {
			this._collapsed.delete(section);
		} else {
			this._collapsed.add(section);
		}
	}

	/**
	 * The number the call button will call: the front of the line. The server calls in the same
	 * order `QueueRoster.waiting` sorts by.
	 */
	get nextNumber(): QueueNumber | null {
		const [next] = this.roster.waiting;

		return next ? QueueNumber.of(next) : null;
	}

	/** Whether a call is in flight, so the call button waits and a double click calls nobody extra. */
	get isCalling(): boolean {
		return this.admin.isCallingNext;
	}

	/**
	 * The open ticket, looked up by visit on every read: a poll replaces the guest list wholesale,
	 * so a guest object held from before it would show a status another volunteer already changed.
	 */
	get selected(): QueueGuest | null {
		return this.guests.find((guest) => guest.id === this._selectedVisitId) ?? null;
	}

	/** How a guest added by hand can enter the session as it stands now. */
	get admissions(): ManualAdmission[] {
		return this.session.currentState ? manualAdmissionsFor(this.session.currentStatus) : [];
	}

	/** Whether the session can take a guest added by hand right now. */
	get canAddGuest(): boolean {
		return this.admissions.length > 0;
	}

	/** Whether the add-guest dialog is up. Its way in differs by layout; there is one dialog. */
	get isAddingGuest(): boolean {
		return this.canAddGuest && this._isAddingGuest;
	}

	openAddGuest(): void {
		this._isAddingGuest = true;
	}

	closeAddGuest(): void {
		this._isAddingGuest = false;
	}

	get isBusy(): boolean {
		return this.admin.isBusy;
	}

	/** Reads who this worker is and where the session stands, then keeps the line fresh. */
	async start(): Promise<void> {
		await this.admin.loadPermissions();

		if (this.admin.can('run:queue')) {
			// The guest list is keyed by the session, so the session has to be known first.
			await this.session.getStatus();
			await this.admin.refreshSessionGuests().catch(() => {});
			this.poller.start();
		}

		runInAction(() => (this._isStarted = true));
	}

	/** Reads the line once. A read already in flight is shared rather than doubled up. */
	refresh(): Promise<void> {
		this.request ??= Promise.all([
			this.admin.refreshSessionGuests().catch(() => {}),
			this.refreshPrintStation(),
		])
			.then(() => {})
			.finally(() => (this.request = null));

		return this.request;
	}

	/**
	 * Whether a print station is online. The label printer is wired to the station, so with none
	 * online there is nowhere to print and the ticket's print button is disabled.
	 */
	get printStationOnline(): boolean {
		return this._printStationOnline;
	}

	isSendingNameTag(guest: QueueGuest): boolean {
		return this._sendingTagFor === guest.id;
	}

	private async refreshPrintStation(): Promise<void> {
		const online = await this.admin.isPrintStationOnline().catch(() => false);

		runInAction(() => (this._printStationOnline = online));
	}

	/**
	 * Sends a guest's name tag to the print station. If the station went quiet since the last check,
	 * nothing is queued; the volunteer is told, and the print button is disabled until it's back.
	 * Resolves to whether the tag was queued.
	 */
	async sendNameTag(guest: QueueGuest): Promise<boolean> {
		this._sendingTagFor = guest.id;

		try {
			const result = await this.admin.sendNameTag(guest.id);

			runInAction(() => {
				if (result.queued) {
					this._sentTags.add(guest.id);
					this.notifications.success(adminTranslations.en.queueDesk.printSent);
				} else {
					this._printStationOnline = false;
					this.notifications.error(adminTranslations.en.queueDesk.printStationOffline);
				}
			});

			return result.queued;
		} catch {
			runInAction(() => this.notifications.error(adminTranslations.en.queueDesk.printFailed));

			return false;
		} finally {
			runInAction(() => (this._sendingTagFor = null));
		}
	}

	isSavingDetails(guest: QueueGuest): boolean {
		return this._savingDetailsFor === guest.guestId;
	}

	/**
	 * Saves how to say a guest's name. Resolves to whether it worked, so the ticket
	 * can keep the volunteer's draft on screen to try again when it did not.
	 */
	async saveGuestDetails(guest: QueueGuest, details: GuestDetails): Promise<boolean> {
		const t = adminTranslations.en.queueDesk.guestDetails;

		this._savingDetailsFor = guest.guestId;

		try {
			await this.admin.updateGuestDetails(guest.guestId, details);
			runInAction(() => this.notifications.success(t.saved));

			return true;
		} catch {
			runInAction(() => this.notifications.error(t.saveFailed));

			return false;
		} finally {
			runInAction(() => (this._savingDetailsFor = null));
		}
	}

	/** Opens a ticket — from the lists, or from the search, which it puts away. */
	select(guest: QueueGuest): void {
		this._selectedVisitId = guest.id;
		this.closeSearch();
	}

	dismiss(): void {
		this._selectedVisitId = null;
	}

	/**
	 * Calls the next guest in line and opens their ticket, which is where the name tag is — unless
	 * the volunteer opened a different ticket while the call was on its way. The server picks the
	 * guest, so two volunteers tapping at once each get a different one.
	 */
	async callNext(): Promise<void> {
		const open = this._selectedVisitId;
		const [called] = await this.admin.callNext(1);

		runInAction(() => {
			// The ticket buttons stay live during a call, so a volunteer who opened another ticket
			// meanwhile keeps it rather than having it swapped out under their next click.
			if (called && (this._selectedVisitId === open || this._selectedVisitId === null)) {
				this._selectedVisitId = called;
			}
		});
	}

	/**
	 * Whether a guest can be served and the next one called in one step. Only for the guest called
	 * most recently: the line advances past them and nobody else, so serving a late arrival who was
	 * called earlier must not call someone new while the current guest is still on their way. And
	 * only while someone is waiting to be called.
	 */
	canServeAndCallNext(guest: QueueGuest): boolean {
		const { roster } = this;

		return roster.mostRecentlyCalled?.id === guest.id && roster.waiting.length > 0;
	}

	/**
	 * Serves the guest whose ticket is open and calls the next one, opening their ticket in its
	 * place — or closing it, when nobody was left to call. The served ticket stays open until then,
	 * so the desk's ticket pane goes straight from one guest to the next rather than blanking
	 * between them.
	 */
	async serveAndCallNext(guest: QueueGuest): Promise<void> {
		const [called] = await this.admin.serveAndCallNext(guest);

		runInAction(() => {
			if (called) {
				this._selectedVisitId = called;
			} else if (this._selectedVisitId === guest.id) {
				this._selectedVisitId = null;
			}
		});
	}

	/**
	 * Whether serving this guest should print their name tag on the way: a station is online to
	 * print it, and this screen hasn't already sent it. The print button still reprints one.
	 */
	printsOnServe(guest: QueueGuest): boolean {
		return this._printStationOnline && !this._sentTags.has(guest.id);
	}

	/**
	 * Prints the guest's name tag, then serves them and, with `callNext`, calls the next in line. A
	 * tag that couldn't be sent stops there, with the ticket still open, so the volunteer knows whose
	 * tag is missing.
	 *
	 * The line can move while the tag is on its way, so the guest is looked up again afterwards: one
	 * no longer called is left as they are, and if someone else has been called since, this one is
	 * served without calling another.
	 */
	async printAndServe(guest: QueueGuest, { callNext = false } = {}): Promise<void> {
		if (!(await this.sendNameTag(guest))) {
			return;
		}

		const current = this.guests.find(({ id }) => id === guest.id);

		if (current?.status !== 'called') {
			return;
		}

		if (callNext && !this.isCalling && this.canServeAndCallNext(current)) {
			await this.serveAndCallNext(current);

			return;
		}

		if (this._selectedVisitId === current.id) {
			this.dismiss();
		}

		await this.run(current, 'serve');
	}

	/**
	 * Runs a visit command. A guest returned to the queue goes where `placement` says — behind
	 * everyone unless the volunteer chose otherwise: a no-show has lost their turn, and a guest
	 * called by mistake is the rarer case.
	 */
	async run(
		guest: QueueGuest,
		command: VisitCommand,
		placement: QueuePlacement = 'end',
	): Promise<void> {
		await this.admin.runGuestCommand(
			guest,
			command,
			command === 'return_to_queue' ? placement : undefined,
		);
	}

	/** Ends the day's session. Whether to ask first is the screen's call, not the store's. */
	async closeSession(): Promise<void> {
		await this.admin.runMarketAction('close_session');
	}

	[Symbol.dispose](): void {
		this.poller.stop();
		this.stopHistory();
	}
}
