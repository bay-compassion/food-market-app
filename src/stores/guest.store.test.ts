import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { GuestRegistrationInput, GuestSignupInput } from '../services/guestVisitApi';
import { StorageKey, StorageService } from '../services/storage.service';
import { GuestStore } from './guest.store';

const registration = { id: 'visit-1', status: 'registered' as const, visitToken: 'token-1' };
const signupInput: GuestSignupInput = {
	firstName: 'Ari',
	lastName: 'Guest',
	phone: '555-123-4567',
	locale: 'en',
};
const input: GuestRegistrationInput = {
	firstName: 'Ari',
	lastName: 'Guest',
	ageRange: '18-29',
	householdSize: 2,
	childrenCount: 0,
	seniorsCount: 0,
	phone: '555-123-4567',
	locale: 'en',
	marketEventId: 'event-1',
	answers: {},
	source: 'self' as const,
};

describe('GuestStore', () => {
	let storage: StorageService;

	beforeEach(() => {
		storage = new StorageService();
		vi.clearAllMocks();
	});

	describe('when `deviceToken` is not set', () => {
		beforeEach(() => {
			storage.remove(StorageKey.GUEST_DEVICE_TOKEN);
		});

		it('should recognize the guest as unregistered', async () => {
			// Arrange
			const store = new GuestStore({ storage });

			// Act
			await store.initialize();

			// Assert
			expect(store.isIdentified).toBe(false);
		});
	});

	describe('when `deviceToken` is set', () => {
		beforeEach(() => {
			storage.set(StorageKey.GUEST_DEVICE_TOKEN, 'device-token');
		});

		it('should recognize the guest as registered', async () => {
			// Arrange
			const request = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ pushSubscribed: false, smsConsented: false }),
			});
			const store = new GuestStore({ storage, request });

			// Act
			await store.initialize();

			// Assert
			expect(store.isIdentified).toBe(true);
			expect(request).toHaveBeenCalledWith('/api/notification-status', {
				headers: { Authorization: 'Bearer device-token' },
			});
		});

		it('loads persistent SMS consent during initialization', async () => {
			const request = vi.fn().mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ pushSubscribed: false, smsConsented: true }),
			});
			const store = new GuestStore({ storage, request });

			await store.initialize();

			expect(store.smsState).toBe('enabled');
			expect(store.smsConsented).toBe(true);
		});

		it('loads the sender for a previously opted-out guest', async () => {
			const request = vi.fn().mockImplementation((url: string) =>
				Promise.resolve({
					ok: true,
					json: () =>
						Promise.resolve(
							url === '/api/notification-status'
								? {
										pushSubscribed: false,
										smsConsented: false,
										smsOptOutSender: '+19254718587',
									}
								: { configured: true },
						),
				}),
			);
			const store = new GuestStore({ storage, request });

			await store.initialize();

			expect(store.smsOptOutSender).toBe('+19254718587');
			expect(store.smsConsented).toBe(false);
			expect(store.canEnableSms).toBe(false);
		});
	});

	it('uses a saved device credential without replacing it', async () => {
		const register = vi.fn().mockResolvedValue(registration);
		const storage = {
			get: vi.fn().mockReturnValue('saved-device-token'),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ storage, register });

		expect(store.isIdentified).toBe(true);
		await store.register(input);

		expect(register).toHaveBeenCalledWith({ ...input, deviceToken: 'saved-device-token' });
		expect(storage.set).toHaveBeenCalledWith(StorageKey.GUEST_IDENTITY, {
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-123-4567',
			pronunciation: '',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
	});

	it('persists a device token issued by a successful registration', async () => {
		const register = vi
			.fn()
			.mockResolvedValue({ ...registration, deviceToken: 'new-device-token' });
		const storage = { get: vi.fn().mockReturnValue(null), set: vi.fn(), remove: vi.fn() };
		const store = new GuestStore({ storage, register });

		expect(store.isIdentified).toBe(false);
		await store.register(input);

		expect(register).toHaveBeenCalledWith({ ...input, deviceToken: null });
		expect(storage.set).toHaveBeenCalledWith(StorageKey.GUEST_DEVICE_TOKEN, 'new-device-token');
		expect(store.isIdentified).toBe(true);
		expect(store.identity).toEqual({
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-123-4567',
			pronunciation: '',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
	});

	it('keeps the saved pronunciation when a sign-up leaves it unchanged', async () => {
		// Arrange
		const storage = new StorageService();

		storage.clear();
		storage.set(StorageKey.GUEST_DEVICE_TOKEN, 'saved-device-token');
		storage.set(StorageKey.GUEST_IDENTITY, {
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-123-4567',
			pronunciation: 'AH-ree',
		});
		const signUp = vi.fn().mockResolvedValue({ guestId: 'guest-1' });
		const store = new GuestStore({ storage, signUp });

		// Act
		await store.signUp({
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-000-0000',
			locale: 'en',
		});

		// Assert
		expect(store.identity).toEqual({
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-000-0000',
			pronunciation: 'AH-ree',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
	});

	it('restores identity from browser storage without retrieving guest data', () => {
		const savedIdentity = { firstName: 'Ari', lastName: 'Guest', phone: '555-123-4567' };
		const storage: Pick<StorageService, 'get' | 'set' | 'remove'> = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_DEVICE_TOKEN ? 'saved-device-token' : savedIdentity,
			) as StorageService['get'],
			set: vi.fn(),
			remove: vi.fn(),
		};
		const register = vi.fn();

		const store = new GuestStore({ storage, register });

		// Saved before pronunciations existed, so it has none; that is not a corrupt identity.
		expect(store.identity).toEqual({
			...savedIdentity,
			pronunciation: '',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
		expect(register).not.toHaveBeenCalled();
	});

	it('keeps the acknowledgement the server reported, and forgets it when asked to', async () => {
		// Arrange
		const storage = new StorageService();

		storage.clear();
		const acknowledgement = {
			statement: 'food-need',
			version: 1,
			acknowledgedAt: '2026-12-14T17:00:00.000Z',
		};
		const register = vi.fn().mockResolvedValue({
			id: 'visit-1',
			status: 'registered',
			visitToken: 'token-1',
			deviceToken: 'device-1',
			acknowledgement,
		});
		const store = new GuestStore({ storage, register });

		await store.register({
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-123-4567',
			ageRange: '18-29',
			householdSize: 1,
			childrenCount: 0,
			seniorsCount: 0,
			locale: 'en',
			marketEventId: 'event-1',
			answers: {},
			source: 'self',
		});

		// Act
		const restored = new GuestStore({ storage }).identity?.acknowledgement;

		store.clearAcknowledgement();

		// Assert
		expect(restored).toEqual(acknowledgement);
		expect(new GuestStore({ storage }).identity?.acknowledgement).toBeNull();
	});

	it('exposes the saved device ID', () => {
		// Arrange
		const storage = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_DEVICE_TOKEN ? 'saved-device-token' : null,
			),
			set: vi.fn(),
			remove: vi.fn(),
		};

		// Act
		const store = new GuestStore({ storage });

		// Assert
		expect(store.deviceId).toBe('saved-device-token');
	});

	it('marks the guest as a returning visitor once they pick a language', () => {
		// Arrange
		const storage: Pick<StorageService, 'get' | 'set' | 'remove'> = {
			get: vi.fn().mockReturnValue(null),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ storage });

		// Act
		store.markAsReturningVisitor();

		// Assert
		expect(store.isReturningVisitor).toBe(true);
		expect(storage.set).toHaveBeenCalledWith(StorageKey.RETURNING_VISITOR, true);
	});

	it('recognizes a returning visitor already saved to browser storage', () => {
		// Arrange
		const storage: Pick<StorageService, 'get' | 'set' | 'remove'> = {
			get: vi.fn(
				(key: StorageKey) => key === StorageKey.RETURNING_VISITOR,
			) as StorageService['get'],
			set: vi.fn(),
			remove: vi.fn(),
		};

		// Act
		const store = new GuestStore({ storage });

		// Assert
		expect(store.isReturningVisitor).toBe(true);
	});

	it('does not trust a locally stored identity without a device credential', () => {
		const storage: Pick<StorageService, 'get' | 'set' | 'remove'> = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_IDENTITY
					? { firstName: 'Ari', lastName: 'Guest', phone: '555-123-4567' }
					: null,
			) as StorageService['get'],
			set: vi.fn(),
			remove: vi.fn(),
		};

		const store = new GuestStore({ storage, register: vi.fn() });

		expect(store.isIdentified).toBe(false);
		expect(store.identity).toBeNull();
	});

	it('replaces a stale saved credential when the server issues a new one', async () => {
		const register = vi
			.fn()
			.mockResolvedValue({ ...registration, deviceToken: 'replacement-device-token' });
		const storage = {
			get: vi.fn().mockReturnValue('stale-device-token'),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ storage, register });

		await store.register(input);

		expect(register).toHaveBeenCalledWith({ ...input, deviceToken: 'stale-device-token' });
		expect(storage.set).toHaveBeenCalledWith(
			StorageKey.GUEST_DEVICE_TOKEN,
			'replacement-device-token',
		);
	});

	it('does not identify the device when registration fails', async () => {
		const storage = { get: vi.fn().mockReturnValue(null), set: vi.fn(), remove: vi.fn() };
		const store = new GuestStore({
			storage,
			register: vi.fn().mockRejectedValue(new Error('unreachable')),
		});

		await expect(store.register(input)).rejects.toThrow('unreachable');
		expect(store.isIdentified).toBe(false);
		expect(storage.set).not.toHaveBeenCalled();
	});

	it('signs a first-time guest up and persists the issued device token', async () => {
		const signUp = vi
			.fn()
			.mockResolvedValue({ guestId: 'guest-1', deviceToken: 'new-device-token' });
		const storage = { get: vi.fn().mockReturnValue(null), set: vi.fn(), remove: vi.fn() };
		const store = new GuestStore({ storage, signUp });

		expect(store.isIdentified).toBe(false);
		await store.signUp(signupInput);

		expect(signUp).toHaveBeenCalledWith({ ...signupInput, deviceToken: null });
		expect(storage.set).toHaveBeenCalledWith(StorageKey.GUEST_DEVICE_TOKEN, 'new-device-token');
		expect(store.isIdentified).toBe(true);
		expect(store.identity).toEqual({
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-123-4567',
			pronunciation: '',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
	});

	it('signs an already-identified guest up using the saved device credential', async () => {
		const signUp = vi.fn().mockResolvedValue({ guestId: 'guest-1' });
		const storage = {
			get: vi.fn().mockReturnValue('saved-device-token'),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ storage, signUp });

		await store.signUp(signupInput);

		expect(signUp).toHaveBeenCalledWith({ ...signupInput, deviceToken: 'saved-device-token' });
		expect(storage.set).toHaveBeenCalledWith(StorageKey.GUEST_IDENTITY, {
			firstName: 'Ari',
			lastName: 'Guest',
			phone: '555-123-4567',
			pronunciation: '',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
	});

	it('loads notification availability and an existing consent into store state', async () => {
		const request = vi.fn().mockImplementation((url: string) => {
			if (url === '/api/notification-status') {
				return Promise.resolve({
					ok: true,
					json: () => Promise.resolve({ pushSubscribed: false, smsConsented: true }),
				});
			}

			return Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url === '/api/sms-subscription'
							? { configured: true }
							: { configured: false, publicKey: null },
					),
			});
		});
		const storage = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_DEVICE_TOKEN ? 'saved-device-token'.padEnd(32, 'x') : null,
			),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ request, storage });

		await store.loadNotificationSettings();

		expect(store.notificationSettingsLoaded).toBe(true);
		expect(store.smsConfigured).toBe(true);
		expect(store.smsConsented).toBe(true);
		expect(store.smsState).toBe('enabled');
		expect(request).toHaveBeenCalledWith('/api/notification-status', {
			headers: { Authorization: `Bearer ${'saved-device-token'.padEnd(32, 'x')}` },
		});
		expect(request).not.toHaveBeenCalledWith(
			'/api/sms-subscription',
			expect.objectContaining({ method: 'POST' }),
		);
	});

	it('rejects notification settings retrieval when the status request fails', async () => {
		// Arrange
		const request = vi.fn().mockImplementation((url: string) =>
			Promise.resolve({
				ok: url !== '/api/notification-status',
				json: () => Promise.resolve({ configured: false, publicKey: null }),
			}),
		);
		const storage = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_DEVICE_TOKEN ? 'saved-device-token' : null,
			),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ request, storage });

		// Act
		const retrieval = store.loadNotificationSettings();

		// Assert
		expect(store.loadNotificationSettings()).toBe(retrieval);
		await expect(retrieval).rejects.toThrow('notification-status');
		expect(store.notificationSettingsLoaded).toBe(false);
	});

	it('restores SMS consent even when the channel is not configured', async () => {
		const request = vi.fn().mockImplementation((url: string) =>
			Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url === '/api/notification-status'
							? { pushSubscribed: false, smsConsented: true }
							: { configured: false, publicKey: null },
					),
			}),
		);
		const storage = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_DEVICE_TOKEN ? 'saved-device-token'.padEnd(32, 'x') : null,
			),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ request, storage });

		await store.loadNotificationSettings();

		expect(store.smsConsented).toBe(true);
		expect(store.smsState).toBe('enabled');
		expect(request).not.toHaveBeenCalledWith(
			'/api/sms-subscription',
			expect.objectContaining({ method: 'POST' }),
		);
	});

	it('saves SMS consent and exposes the enabled notification state', async () => {
		const request = vi.fn().mockImplementation((url: string, options?: RequestInit) => {
			if (url === '/api/sms-subscription' && options?.method === 'POST') {
				return Promise.resolve({ ok: true });
			}

			return Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url === '/api/sms-subscription'
							? { configured: true, subscribed: false }
							: { configured: false, publicKey: null },
					),
			});
		});
		const storage = {
			get: vi.fn((key: StorageKey) =>
				key === StorageKey.GUEST_DEVICE_TOKEN ? 'saved-device-token'.padEnd(32, 'x') : null,
			),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ request, storage });

		await store.loadNotificationSettings();

		await store.enableSmsNotifications(true);

		expect(request).toHaveBeenCalledWith('/api/sms-subscription', {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${'saved-device-token'.padEnd(32, 'x')}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ consent: true }),
		});
		expect(store.smsConsented).toBe(true);
		expect(store.smsState).toBe('enabled');
	});

	it('opts an identified guest out of SMS updates', async () => {
		// Arrange
		const token = 'saved-device-token'.padEnd(32, 'x');
		const request = vi.fn().mockImplementation((url: string, options?: RequestInit) => {
			if (url === '/api/sms-subscription' && options?.method === 'DELETE') {
				return Promise.resolve({ ok: true });
			}

			return Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url === '/api/notification-status'
							? { pushSubscribed: false, smsConsented: true }
							: { configured: true },
					),
			});
		});
		const storage = {
			get: vi.fn((key: StorageKey) => (key === StorageKey.GUEST_DEVICE_TOKEN ? token : null)),
			set: vi.fn(),
			remove: vi.fn(),
		};
		const store = new GuestStore({ request, storage });

		await store.loadNotificationSettings();

		// Act
		await store.disableSmsNotifications();

		// Assert
		expect(request).toHaveBeenCalledWith('/api/sms-subscription', {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` },
		});
		expect(store.smsConsented).toBe(false);
	});
});

describe('GuestStore.adopt', () => {
	it('replaces the saved credential and identity with the claimed guest', () => {
		// Arrange
		const storage = new StorageService();

		storage.set(StorageKey.GUEST_DEVICE_TOKEN, 'someone-elses-device-token');
		storage.set(StorageKey.GUEST_IDENTITY, {
			firstName: 'Bea',
			lastName: 'Before',
			phone: '510-555-0999',
			pronunciation: '',
		});
		const store = new GuestStore({ storage });

		// Act
		store.adopt('claimed-device-token', {
			firstName: 'Ada',
			lastName: 'Lovelace',
			phone: '510-555-0123',
			pronunciation: null,
		});

		// Assert
		expect(store.deviceId).toBe('claimed-device-token');
		expect(store.displayedName).toBe('Ada L');
		expect(storage.get(StorageKey.GUEST_DEVICE_TOKEN)).toBe('claimed-device-token');
		expect(storage.get(StorageKey.GUEST_IDENTITY)).toEqual({
			firstName: 'Ada',
			lastName: 'Lovelace',
			phone: '510-555-0123',
			pronunciation: '',
			raceEthnicityAnswered: false,
			acknowledgement: null,
		});
	});
});

describe('GuestStore.forget', () => {
	it('clears the saved identity, device token, and household composition', async () => {
		// Arrange
		const storage = new StorageService();

		storage.set(StorageKey.GUEST_DEVICE_TOKEN, 'device-token');
		storage.set(StorageKey.GUEST_IDENTITY, {
			firstName: 'Ada',
			lastName: 'Lovelace',
			phone: '510-555-0123',
			pronunciation: '',
		});
		storage.set(StorageKey.GUEST_HOUSEHOLD, {
			ageRange: '30-44',
			householdSize: 3,
			childrenCount: 1,
			seniorsCount: 0,
		});
		const store = new GuestStore({ storage });

		// Act
		await store.forget();

		// Assert
		expect(store.isIdentified).toBe(false);
		expect(store.identity).toBeNull();
		expect(storage.get(StorageKey.GUEST_DEVICE_TOKEN)).toBeNull();
		expect(storage.get(StorageKey.GUEST_IDENTITY)).toBeNull();
		expect(storage.get(StorageKey.GUEST_HOUSEHOLD)).toBeNull();
	});

	it('keeps the install ID, which names the device rather than the guest', async () => {
		// Arrange
		const storage = new StorageService();
		const installId = '1b4e28ba-2fa1-41d2-883f-0016d3cca427';

		storage.set(StorageKey.GUEST_DEVICE_TOKEN, 'device-token');
		storage.set(StorageKey.INSTALL_ID, installId);
		const store = new GuestStore({ storage });

		// Act
		await store.forget();

		// Assert
		expect(storage.get(StorageKey.INSTALL_ID)).toBe(installId);
	});
});

describe('GuestStore.adopt on a shared phone', () => {
	it('never shows the previous guest’s SMS consent, even if the reload fails', async () => {
		// Arrange
		const request = vi.fn((url: string) =>
			Promise.resolve(
				url === '/api/notification-status'
					? Response.json({ pushSubscribed: false, smsConsented: true })
					: Response.json({ configured: true }),
			),
		);
		const storage = new StorageService();

		storage.set(StorageKey.GUEST_DEVICE_TOKEN, 'someone-elses-device-token');
		const store = new GuestStore({ request: request as unknown as typeof fetch, storage });

		await store.loadNotificationSettings();
		request.mockImplementation(() => Promise.reject(new Error('offline')));

		// Act
		store.adopt('claimed-device-token', {
			firstName: 'Ada',
			lastName: 'Lovelace',
			phone: '510-555-0123',
			pronunciation: null,
		});

		// Assert
		expect(store.smsConsented).toBe(false);
		await vi.waitFor(() =>
			expect(request).toHaveBeenCalledWith('/api/notification-status', {
				headers: { Authorization: 'Bearer claimed-device-token' },
			}),
		);
		expect(store.smsConsented).toBe(false);
	});
});
