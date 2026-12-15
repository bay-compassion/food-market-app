import { beforeEach, describe, expect, it, vi } from 'vitest';

import { adminTranslations } from '../adminLocales';
import { AdminRequestError, type AdminApi, type AdminGuest } from '../services/admin-api';
import { adminFeedbackText } from '../services/admin-feedback';
import type { Permission } from '../services/permissions';
import { AdminStore } from './admin.store';
import type { MarketSessionStore, SessionOverview } from './market-session.store';
import { NotificationStore } from './notification.store';

function overviewWith(eventId: string | null = 'event-1'): SessionOverview {
	return {
		event: eventId
			? {
					id: eventId,
					registrationOpensAt: '2026-03-01T17:00:00.000Z',
					registrationClosesAt: '2026-03-01T18:00:00.000Z',
					capacity: 40,
					status: 'registration_open',
				}
			: null,
		questions: [],
		counts: {},
	} as SessionOverview;
}

function guestWith(overrides: Partial<AdminGuest> = {}): AdminGuest {
	return {
		id: 'visit-1',
		guestId: 'guest-1',
		firstName: 'Ada',
		lastName: 'Lovelace',
		pronunciation: null,
		phone: '5105550123',
		householdSize: 2,
		locale: 'en',
		queuePosition: 1,
		priorityNumber: null,
		queueFront: false,
		queueOrder: 1,
		calledAt: null,
		status: 'waiting',
		track: 'lottery',
		marketEventId: 'event-1',
		...overrides,
	};
}

/**
 * Both stubs stay plain objects of mocks and are cast only where the store takes them: reading a
 * method back off the cast type is what `unbound-method` flags, and these are only ever called.
 */
function storeWith(
	api: Record<string, unknown> = {},
	session: Record<string, unknown> = {},
	readPermissions: () => Promise<Permission[]> = async () => ['run:queue'],
) {
	const sessionStub = {
		currentState: overviewWith(),
		getStatus: vi.fn().mockResolvedValue(undefined),
		sendCommand: vi.fn().mockResolvedValue(true),
		applyServerState: vi.fn(),
		...session,
	};
	const notifications = new NotificationStore();
	const apiStub = {
		listAllGuests: vi.fn().mockResolvedValue([]),
		listSessionGuests: vi.fn().mockResolvedValue([]),
		listHistory: vi.fn().mockResolvedValue([]),
		runGuestCommand: vi.fn().mockResolvedValue(undefined),
		addGuest: vi.fn().mockResolvedValue({ id: 'visit-1', guestId: 'guest-1' }),
		createGuestClaim: vi.fn().mockResolvedValue({
			token: 'claim-token',
			expiresAt: '2026-09-12T17:15:00.000Z',
			replacesDevice: false,
		}),
		callNext: vi.fn().mockResolvedValue(['visit-1']),
		serveAndCallNext: vi.fn().mockResolvedValue(['visit-2']),
		sendBroadcast: vi.fn().mockResolvedValue(3),
		loadDemoScenario: vi.fn().mockResolvedValue({
			...overviewWith(),
			demoRoster: { marketEventId: 'event-1', guests: [] },
		}),
		isDemoDataEnabled: vi.fn().mockResolvedValue(true),
		previewGuestDeletion: vi.fn().mockResolvedValue(null),
		deleteGuest: vi.fn().mockResolvedValue(undefined),
		...api,
	};

	return {
		store: new AdminStore(sessionStub as unknown as MarketSessionStore, {
			api: apiStub as unknown as AdminApi,
			readPermissions,
			notifications,
		}),
		api: apiStub,
		session: sessionStub,
		notifications,
	};
}

beforeEach(() => {
	vi.restoreAllMocks();
});

describe('AdminStore', () => {
	it('offers only the screens the worker holds a permission for', async () => {
		// Arrange
		const { store } = storeWith({}, {}, async () => ['read:reports']);

		// Act
		await store.load();

		// Assert
		expect(store.views).toEqual(['reports']);
		expect(store.can('read:reports')).toBe(true);
		expect(store.can('run:queue')).toBe(false);
	});

	it('does not request guest data a worker would be refused', async () => {
		// Arrange
		const { store, api } = storeWith({}, {}, async () => ['read:reports']);

		// Act
		await store.load();

		// Assert
		expect(api.listAllGuests).not.toHaveBeenCalled();
		expect(api.listSessionGuests).not.toHaveBeenCalled();
	});

	it('loads session guests and history for a queue worker, but not the guest database', async () => {
		// Arrange
		const { store, api } = storeWith({
			listAllGuests: vi.fn().mockRejectedValue(new Error('403')),
		});

		// Act
		await store.load();

		// Assert
		expect(api.listAllGuests).not.toHaveBeenCalled();
		expect(api.listSessionGuests).toHaveBeenCalledWith('event-1');
		expect(api.listHistory).toHaveBeenCalledOnce();
		expect(store.feedback).toBeNull();
	});

	it('loads the guest database for a role holding read:guest-profiles', async () => {
		// Arrange
		const { store, api } = storeWith({}, {}, async () => ['run:queue', 'read:guest-profiles']);

		// Act
		await store.load();

		// Assert
		expect(api.listAllGuests).toHaveBeenCalledOnce();
	});

	it('reports a market action as done for a role without read:guest-profiles', async () => {
		// Arrange
		const { store } = storeWith(
			{ listAllGuests: vi.fn().mockRejectedValue(new Error('403')) },
			{},
			async () => ['run:queue', 'manage:sessions'],
		);

		await store.load();

		// Act
		await store.runMarketAction('run_lottery');

		// Assert
		expect(store.feedback).toEqual({ kind: 'draw-complete' });
	});

	it('holds no permissions when they cannot be read', async () => {
		// Arrange
		const { store } = storeWith({}, {}, () => Promise.reject(new Error('no token')));

		// Act
		await store.load();

		// Assert
		expect(store.permissions).toEqual([]);
		expect(store.views).toEqual([]);
	});

	it('skips the session guest request when no session is live', async () => {
		// Arrange
		const { store, api } = storeWith({}, { currentState: overviewWith(null) });

		// Act
		await store.refreshSessionGuests();

		// Assert
		expect(api.listSessionGuests).not.toHaveBeenCalled();
		expect(store.sessionGuests).toEqual([]);
	});

	it('reports a completed draw differently from any other session command', async () => {
		// Arrange
		const { store } = storeWith();

		// Act
		await store.runMarketAction('run_lottery');

		// Assert
		expect(store.feedback).toEqual({ kind: 'draw-complete' });
	});

	it('records a failure when a session command is rejected', async () => {
		// Arrange
		const { store } = storeWith({}, { sendCommand: vi.fn().mockResolvedValue(false) });

		// Act
		await store.runMarketAction('close_session');

		// Assert
		expect(store.feedback).toEqual({ kind: 'error' });
		expect(store.isBusy).toBe(false);
	});

	it('shows a guest their new status before the server confirms it', async () => {
		// Arrange
		let resolveCommand = () => {};
		const { store } = storeWith({
			runGuestCommand: vi.fn(
				() =>
					new Promise<void>((resolve) => {
						resolveCommand = resolve;
					}),
			),
		});
		const guest = guestWith();

		// Act
		const pending = store.runGuestCommand(guest, 'call');

		// Assert
		expect(guest.status).toBe('called');

		// Act
		resolveCommand();
		await pending;

		// Assert
		expect(guest.status).toBe('called');
	});

	it('says where a guest returned to the queue should go', async () => {
		// Arrange
		const { store, api } = storeWith();
		const guest = guestWith({ status: 'no_show' });

		// Act
		await store.runGuestCommand(guest, 'return_to_queue', 'end');

		// Assert
		expect(api.runGuestCommand).toHaveBeenCalledWith('visit-1', 'return_to_queue', 'end');
		expect(guest.status).toBe('waiting');
	});

	it('puts a guest back on their previous status when the command fails', async () => {
		// Arrange
		const { store } = storeWith({
			runGuestCommand: vi.fn().mockRejectedValue(new Error('command')),
		});
		const guest = guestWith({ status: 'waiting' });

		// Act
		await store.runGuestCommand(guest, 'call');

		// Assert
		expect(guest.status).toBe('waiting');
		expect(store.feedback).toEqual({ kind: 'error' });
	});

	it('attaches a manually added guest to the live session by default', async () => {
		// Arrange
		const { store, api } = storeWith();

		// Act
		await store.addGuest({ firstName: 'Ada' } as never, { locale: 'en' });

		// Assert
		expect(api.addGuest).toHaveBeenCalledWith(expect.anything(), {
			marketEventId: 'event-1',
			locale: 'en',
		});
	});

	it('attaches a guest to the session the caller names, including none', async () => {
		// Arrange
		const { store, api } = storeWith();

		// Act
		await store.addGuest({ firstName: 'Ada' } as never, {
			marketEventId: 'past-event',
			locale: 'en',
		});

		// Assert
		expect(api.addGuest).toHaveBeenCalledWith(expect.anything(), {
			marketEventId: 'past-event',
			locale: 'en',
		});
	});

	it('shows the server’s reason when it refuses a manually added guest', async () => {
		// Arrange
		const reason = 'Children and seniors together cannot be more than the household size.';
		const { store } = storeWith({
			addGuest: vi.fn().mockRejectedValue(new AdminRequestError('guest', reason)),
		});

		// Act
		await store.addGuest({ firstName: 'Ada' } as never, { locale: 'en' });

		// Assert
		expect(store.feedback).toEqual({ kind: 'error', reason });
		expect(adminFeedbackText(store.feedback, adminTranslations.en)).toBe(reason);
	});

	it('names the guest it added and offers to put them on their phone', async () => {
		// Arrange
		const { store } = storeWith();

		// Act
		await store.addGuest({ firstName: 'Ada', lastName: 'Lovelace', admission: 'queue' } as never, {
			locale: 'en',
		});

		// Assert
		expect(store.feedback).toEqual({
			kind: 'guest-added',
			guestId: 'guest-1',
			name: 'Ada Lovelace',
			offersPhoneClaim: true,
		});
	});

	it('offers the phone a QR code for a guest saved with details only', async () => {
		// Arrange
		const { store, api } = storeWith({
			addGuest: vi.fn().mockResolvedValue({ id: null, guestId: 'guest-9' }),
		});

		// Act
		await store.addGuest(
			{ firstName: 'Ada', lastName: 'Lovelace', admission: 'profile' } as never,
			{ locale: 'en' },
		);

		// Assert
		expect(api.addGuest).toHaveBeenCalledOnce();
		expect(store.feedback).toEqual({
			kind: 'guest-added',
			guestId: 'guest-9',
			name: 'Ada Lovelace',
			offersPhoneClaim: true,
		});
	});

	it('raises a failed action as an error toast', async () => {
		// Arrange
		const { store, notifications } = storeWith(
			{},
			{ sendCommand: vi.fn().mockResolvedValue(false) },
		);

		// Act
		await store.runMarketAction('close_session');

		// Assert
		expect(notifications.pending).toEqual([
			expect.objectContaining({ message: adminTranslations.en.error, severity: 'error' }),
		]);
	});

	it('keeps a guest who can be put on a phone out of the toasts, for the banner to offer', async () => {
		// Arrange
		const { store, notifications } = storeWith();

		// Act
		await store.addGuest(
			{ firstName: 'Ada', lastName: 'Lovelace', admission: 'lottery' } as never,
			{ locale: 'en' },
		);

		// Assert
		expect(store.claimableGuest).toEqual({ guestId: 'guest-1', name: 'Ada Lovelace' });
		expect(notifications.pending).toEqual([]);
	});

	it('offers no phone for a guest recorded as served after the fact', async () => {
		// Arrange
		const { store, notifications } = storeWith();

		// Act
		await store.addGuest({ firstName: 'Ada', lastName: 'Lovelace', admission: 'served' } as never, {
			marketEventId: 'past-event',
			locale: 'en',
		});

		// Assert
		expect(store.feedback).toMatchObject({ kind: 'guest-added', offersPhoneClaim: false });
		expect(store.claimableGuest).toBeNull();
		expect(notifications.pending).toEqual([
			expect.objectContaining({ message: 'Ada Lovelace was added.', severity: 'success' }),
		]);
	});

	it('opens a claim code for a guest, leaving the feedback in place to reopen it', async () => {
		// Arrange
		const { store, api } = storeWith();

		await store.addGuest(
			{ firstName: 'Ada', lastName: 'Lovelace', admission: 'lottery' } as never,
			{ locale: 'en' },
		);

		// Act
		await store.showGuestClaim({ guestId: 'guest-1', name: 'Ada Lovelace' });

		// Assert
		expect(api.createGuestClaim).toHaveBeenCalledWith('guest-1');
		expect(store.guestClaim).toEqual({
			guestName: 'Ada Lovelace',
			token: 'claim-token',
			expiresAt: '2026-09-12T17:15:00.000Z',
			replacesDevice: false,
		});
		expect(store.feedback).toMatchObject({ kind: 'guest-added' });
	});

	it('says a manager is needed when the server refuses this worker the code', async () => {
		// Arrange
		const { store } = storeWith({ createGuestClaim: vi.fn().mockResolvedValue(null) });

		// Act
		await store.showGuestClaim({ guestId: 'guest-1', name: 'Ada Lovelace' });

		// Assert
		expect(store.guestClaim).toBeNull();
		expect(store.feedback).toEqual({ kind: 'guest-claim-refused' });
	});

	it('reports a claim code request that failed', async () => {
		// Arrange
		const { store } = storeWith({
			createGuestClaim: vi.fn().mockRejectedValue(new Error('guest-claim')),
		});

		// Act
		await store.showGuestClaim({ guestId: 'guest-1', name: 'Ada Lovelace' });

		// Assert
		expect(store.guestClaim).toBeNull();
		expect(store.feedback).toEqual({ kind: 'error' });
	});

	it('closes the claim code', async () => {
		// Arrange
		const { store } = storeWith();

		await store.addGuest({ firstName: 'Ada', lastName: 'Lovelace', admission: 'queue' } as never, {
			locale: 'en',
		});
		await store.showGuestClaim({ guestId: 'guest-1', name: 'Ada Lovelace' });

		// Act
		store.dismissGuestClaim();

		// Assert
		expect(store.guestClaim).toBeNull();
	});

	it('says so when there was nobody left to call', async () => {
		// Arrange
		const { store } = storeWith({ callNext: vi.fn().mockResolvedValue([]) });

		// Act
		await store.callNext(5);

		// Assert
		expect(store.feedback).toEqual({ kind: 'no-waiting-guests' });
	});

	it('stays quiet when guests were actually called', async () => {
		// Arrange
		const { store } = storeWith();

		// Act
		await store.callNext(5);

		// Assert
		expect(store.feedback).toBeNull();
	});

	it('shows a guest as served while serving them and calling the next one', async () => {
		// Arrange
		let resolveServe = (_called: string[]) => {};
		const { store, api } = storeWith({
			serveAndCallNext: vi.fn(
				() =>
					new Promise<string[]>((resolve) => {
						resolveServe = resolve;
					}),
			),
		});
		const guest = guestWith({ status: 'called' });

		// Act
		const pending = store.serveAndCallNext(guest);
		const whileSending = guest.status;

		resolveServe(['visit-2']);
		const called = await pending;

		// Assert
		expect(whileSending).toBe('served');
		expect(api.serveAndCallNext).toHaveBeenCalledWith('visit-1');
		expect(called).toEqual(['visit-2']);
	});

	it('drops a list read before a guest command landed, even if it answers after', async () => {
		// Arrange
		let answerCommand = () => {};
		let answerStaleRead = (_guests: AdminGuest[]) => {};
		const listSessionGuests = vi
			.fn()
			.mockResolvedValueOnce([guestWith({ status: 'called' })])
			.mockImplementationOnce(
				() => new Promise<AdminGuest[]>((resolve) => (answerStaleRead = resolve)),
			)
			.mockResolvedValue([guestWith({ status: 'served' })]);
		const { store } = storeWith({
			listSessionGuests,
			runGuestCommand: vi.fn(() => new Promise<void>((resolve) => (answerCommand = resolve))),
		});

		await store.refreshSessionGuests();

		const [guest] = store.sessionGuests;

		// Act
		const serving = store.runGuestCommand(guest!, 'serve');
		// Another command's reread, sent while the serve was still on its way to the server.
		const staleRead = store.refreshSessionGuests();

		answerCommand();
		await serving;
		answerStaleRead([guestWith({ status: 'called' })]);
		await staleRead;

		// Assert
		expect(store.sessionGuests[0]?.status).toBe('served');
	});

	it('puts a guest back on called, and calls nobody, when serving them is refused', async () => {
		// Arrange
		const { store } = storeWith({
			serveAndCallNext: vi.fn().mockRejectedValue(new Error('serve_and_call_next')),
		});
		const guest = guestWith({ status: 'called' });

		// Act
		const called = await store.serveAndCallNext(guest);

		// Assert
		expect(called).toEqual([]);
		expect(guest.status).toBe('called');
		expect(store.feedback).toEqual({ kind: 'error' });
	});

	it('keeps a guest served when serving them landed but rereading the market failed', async () => {
		// Arrange
		const { store } = storeWith(
			{},
			{ getStatus: vi.fn().mockRejectedValue(new Error('Current account access')) },
		);
		const guest = guestWith({ status: 'called' });

		// Act
		const called = await store.serveAndCallNext(guest);

		// Assert
		expect(called).toEqual(['visit-2']);
		expect(guest.status).toBe('served');
		expect(store.feedback).toBeNull();
	});

	it('reports guests as called when calling them landed but rereading the market failed', async () => {
		// Arrange
		const { store } = storeWith(
			{ callNext: vi.fn().mockResolvedValue(['visit-7']) },
			{ getStatus: vi.fn().mockRejectedValue(new Error('Current account access')) },
		);

		// Act
		const called = await store.callNext(1);

		// Assert
		expect(called).toEqual(['visit-7']);
		expect(store.feedback).toBeNull();
	});

	it('resolves to the visits it called', async () => {
		// Arrange
		const { store } = storeWith({ callNext: vi.fn().mockResolvedValue(['visit-7']) });

		// Act
		const called = await store.callNext(1);

		// Assert
		expect(called).toEqual(['visit-7']);
	});

	it('ignores a guest list read before the guests it just called', async () => {
		// Arrange
		let resolveList = (_guests: AdminGuest[]) => {};
		const guest = guestWith({ status: 'waiting' });
		const listSessionGuests = vi
			.fn()
			.mockImplementationOnce(
				() =>
					new Promise<AdminGuest[]>((resolve) => {
						resolveList = resolve;
					}),
			)
			.mockResolvedValue([{ ...guest, status: 'called' }]);
		const { store } = storeWith({ listSessionGuests });

		// Act
		const poll = store.refreshSessionGuests();

		await store.callNext(1);
		resolveList([guest]);
		await poll;

		// Assert
		expect(store.sessionGuests[0]?.status).toBe('called');
	});

	it('ignores a guest list read while a guest command was in flight', async () => {
		// Arrange
		let resolveList = (_guests: AdminGuest[]) => {};
		const guest = guestWith({ status: 'called' });
		const listSessionGuests = vi
			.fn()
			.mockResolvedValueOnce([guest])
			.mockImplementationOnce(
				() =>
					new Promise<AdminGuest[]>((resolve) => {
						resolveList = resolve;
					}),
			)
			.mockResolvedValue([{ ...guest, status: 'served' }]);
		const { store } = storeWith({ listSessionGuests });

		await store.refreshSessionGuests();
		const target = store.sessionGuests[0]!;

		// Act
		const poll = store.refreshSessionGuests();

		await store.runGuestCommand(target, 'serve');
		resolveList([{ ...guest, status: 'called' }]);
		await poll;

		// Assert
		expect(store.sessionGuests[0]?.status).toBe('served');
	});

	it('counts the recipients a broadcast reached', async () => {
		// Arrange
		const { store } = storeWith();

		// Act
		const sent = await store.sendBroadcast({ title: 'Doors open', body: 'Come in' });

		// Assert
		expect(sent).toBe(true);
		expect(store.feedback).toEqual({ kind: 'broadcast-queued', recipients: 3 });
	});

	it('reports a broadcast that reached nobody as unsent', async () => {
		// Arrange
		const { store } = storeWith({ sendBroadcast: vi.fn().mockResolvedValue(0) });

		// Act
		const sent = await store.sendBroadcast({ title: 'Doors open', body: 'Come in' });

		// Assert
		expect(sent).toBe(false);
		expect(store.feedback).toEqual({ kind: 'broadcast-no-recipients' });
	});

	it('hands a loaded demo scenario straight to the session store', async () => {
		// Arrange
		const { store, session } = storeWith();

		// Act
		await store.loadDemoScenario('service_started');

		// Assert
		expect(session.applyServerState).toHaveBeenCalledOnce();
		expect(store.feedback).toEqual({ kind: 'demo-loaded' });
	});

	it('clears the busy flag even when an action throws', async () => {
		// Arrange
		const { store } = storeWith({ callNext: vi.fn().mockRejectedValue(new Error('boom')) });

		// Act
		await store.callNext(1);

		// Assert
		expect(store.isBusy).toBe(false);
		expect(store.isCallingNext).toBe(false);
		expect(store.feedback).toEqual({ kind: 'error' });
	});

	it('leaves the rest of the screen usable while a call is in flight', async () => {
		// Arrange
		let answer: (visits: string[]) => void = () => {};
		const { store } = storeWith({
			callNext: vi.fn(() => new Promise<string[]>((resolve) => (answer = resolve))),
		});

		// Act
		const calling = store.callNext(1);
		const during = { isBusy: store.isBusy, isCallingNext: store.isCallingNext };

		answer(['visit-1']);
		await calling;

		// Assert
		expect(during).toEqual({ isBusy: false, isCallingNext: true });
		expect(store.isCallingNext).toBe(false);
	});
});

describe('AdminStore guest deletion', () => {
	const preview = {
		guestId: 'guest-1',
		firstName: 'Ada',
		lastName: 'Lovelace',
		phone: '5105550123',
		signedUpAt: '2026-09-27T17:00:00.000Z',
		inOpenSession: false,
		rows: {
			visits: 3,
			visit_events: 0,
			notification_deliveries: 0,
			push_subscriptions: 0,
			sms_subscriptions: 0,
			sms_opt_outs: 0,
			guest_claims: 0,
			guest_claim_issuances: 0,
			lottery_odds_changes: 0,
			guest_notes: 0,
			guest_devices: 0,
			guest_acknowledgements: 0,
		},
	};

	it('opens the dialog with what the server says a deletion would remove', async () => {
		// Arrange
		const { store, api } = storeWith({
			previewGuestDeletion: vi.fn().mockResolvedValue(preview),
		});

		// Act
		await store.openGuestDeletion('guest-1');

		// Assert
		expect(api.previewGuestDeletion).toHaveBeenCalledWith('guest-1');
		expect(store.guestDeletion).toEqual(preview);
	});

	it('deletes the guest, closes the dialog, and rereads both guest lists', async () => {
		// Arrange
		const { store, api } = storeWith(
			{
				previewGuestDeletion: vi.fn().mockResolvedValue(preview),
				deleteGuest: vi.fn().mockResolvedValue(undefined),
			},
			{},
			async () => ['run:queue', 'read:guest-profiles', 'delete:guest-data'],
		);

		await store.load();
		await store.openGuestDeletion('guest-1');
		api.listAllGuests.mockClear();
		api.listSessionGuests.mockClear();

		// Act
		const deleted = await store.deleteGuest('510-555-0123');

		// Assert
		expect(deleted).toBe(true);
		expect(api.deleteGuest).toHaveBeenCalledWith('guest-1', '510-555-0123');
		expect(store.guestDeletion).toBeNull();
		expect(store.feedback).toEqual({ kind: 'guest-deleted', name: 'Ada Lovelace' });
		expect(api.listAllGuests).toHaveBeenCalled();
		expect(api.listSessionGuests).toHaveBeenCalled();
	});

	it('keeps the dialog open and reports the server’s reason when it refuses', async () => {
		// Arrange
		const reason = 'This guest is in a session that has not ended.';
		const { store } = storeWith({
			previewGuestDeletion: vi.fn().mockResolvedValue(preview),
			deleteGuest: vi.fn().mockRejectedValue(new AdminRequestError('guest_deletion', reason)),
		});

		await store.openGuestDeletion('guest-1');

		// Act
		const deleted = await store.deleteGuest('510-555-0123');

		// Assert
		expect(deleted).toBe(false);
		expect(store.guestDeletion).toEqual(preview);
		expect(store.feedback).toEqual({ kind: 'error', reason });
	});
});

describe('AdminStore print station', () => {
	it('reports whether the print station is checking in', async () => {
		// Arrange
		const { store } = storeWith({ isPrintStationOnline: vi.fn().mockResolvedValue(true) });

		await store.loadPermissions();

		// Act
		await store.checkPrintStation();

		// Assert
		expect(store.printStationOnline).toBe(true);
	});

	it('leaves the station unknown, without a toast, when the check fails', async () => {
		// Arrange
		const { store, notifications } = storeWith({
			isPrintStationOnline: vi
				.fn()
				.mockRejectedValue(new AdminRequestError('print_station', 'Forbidden')),
		});
		const error = vi.spyOn(notifications, 'error');

		await store.loadPermissions();

		// Act
		await store.checkPrintStation();

		// Assert
		expect(store.printStationOnline).toBeNull();
		expect(error).not.toHaveBeenCalled();
	});

	it('does not ask for a worker who cannot run the queue', async () => {
		// Arrange
		const isPrintStationOnline = vi.fn().mockResolvedValue(true);
		const { store } = storeWith({ isPrintStationOnline }, {}, async () => ['manage:sessions']);

		await store.loadPermissions();

		// Act
		await store.checkPrintStation();

		// Assert
		expect(isPrintStationOnline).not.toHaveBeenCalled();
		expect(store.printStationOnline).toBeNull();
	});
	it('says a test tag is on its way when the station takes it', async () => {
		// Arrange
		const { store, notifications } = storeWith({
			sendTestNameTag: vi.fn().mockResolvedValue({ queued: true }),
		});
		const success = vi.spyOn(notifications, 'success');

		// Act
		await store.sendTestNameTag();

		// Assert
		expect(success).toHaveBeenCalledWith(adminTranslations.en.printStationCard.testSent);
		expect(store.isSendingTestTag).toBe(false);
	});

	it('shows the station offline when it is not there to print a test tag', async () => {
		// Arrange
		const { store, notifications } = storeWith({
			isPrintStationOnline: vi.fn().mockResolvedValue(true),
			sendTestNameTag: vi.fn().mockResolvedValue({ queued: false, reason: 'station_offline' }),
		});
		const error = vi.spyOn(notifications, 'error');

		await store.loadPermissions();
		await store.checkPrintStation();

		// Act
		await store.sendTestNameTag();

		// Assert
		expect(store.printStationOnline).toBe(false);
		expect(error).toHaveBeenCalledWith(adminTranslations.en.printStationCard.testOffline);
	});

	it('says so when a test tag could not be sent', async () => {
		// Arrange
		const { store, notifications } = storeWith({
			sendTestNameTag: vi.fn().mockRejectedValue(new AdminRequestError('print_job', 'Failed')),
		});
		const error = vi.spyOn(notifications, 'error');

		// Act
		await store.sendTestNameTag();

		// Assert
		expect(error).toHaveBeenCalledWith(adminTranslations.en.printStationCard.testFailed);
		expect(store.isSendingTestTag).toBe(false);
	});
});
