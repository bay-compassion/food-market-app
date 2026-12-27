import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real module only configures Auth0 when the VITE_AUTH0_* variables are set, which is true
// locally but not in CI. Pretend it is configured so the admin surfaces use the client below.
vi.mock('../auth', async (importOriginal) => ({
	...(await importOriginal<typeof import('../auth')>()),
	auth0Settings: null,
	isAuth0Configured: true,
}));

// `useAuth0` stands in for the provider the real app mounts, so a test can put the admin surfaces
// into any auth state without an Auth0 tenant.
const authClient = {
	isLoading: false,
	isAuthenticated: false,
	user: undefined as { email?: string; name?: string } | undefined,
	error: undefined as Error | undefined,
	getAccessTokenSilently: vi.fn(),
	loginWithRedirect: vi.fn(),
	logout: vi.fn(),
};

vi.mock('@auth0/auth0-react', () => ({
	useAuth0: () => authClient,
	Auth0Provider: ({ children }: { children: React.ReactNode }) => children,
}));

import { createMemoryRouter, RouterProvider } from 'react-router';

import { adminTranslations } from '../adminLocales';
import { App } from '../App';
import { authReturnUrl } from '../auth';
import { AdminAuthView } from '../components/AdminAuthView';
import { AdminDashboard } from '../components/AdminDashboard';
import { GuestView } from '../components/guest-view/GuestView';
import { HelpPage } from '../components/help/HelpPage';
import { LINE_POSITION_INDICATOR_FLAG_KEY } from '../components/hooks/use-line-position-indicator';
import { PrivacyPage } from '../components/legal/PrivacyPage';
import { TermsPage } from '../components/legal/TermsPage';
import { SignupView } from '../components/routes/SignupView';
import { StaticLDProvider, type StaticFlagValue } from '../components/StaticLDProvider';
import { ConfirmationDrawer } from '../components/ui/ConfirmationDrawer';
import { languages, translations } from '../locales';
import { RootStoreProvider } from '../stores/react/store-context';
import { RootStore } from '../stores/root.store';
import { answerConfirmation, settleInitialLoad } from './render-with-app';

/**
 * An unsigned access token carrying permissions, which is all the admin screens read it for.
 * Nothing verifies it here — the server does that, against Auth0's keys.
 */
function accessTokenWith(permissions: string[]) {
	const segment = (value: unknown) =>
		btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

	return `${segment({ alg: 'none', typ: 'JWT' })}.${segment({ permissions })}.`;
}

const t = adminTranslations.en;
const adminToken = accessTokenWith([
	'run:queue',
	'manage:sessions',
	'read:reports',
	'export:guest-data',
	'read:guest-profiles',
]);

async function renderApp(initialPath = '/', flags: Record<string, StaticFlagValue> = {}) {
	const router = createMemoryRouter(
		[
			{
				element: <App />,
				children: [
					{ path: '/', element: <GuestView /> },
					{ path: '/help', element: <HelpPage /> },
					{ path: '/privacy', element: <PrivacyPage /> },
					{ path: '/terms', element: <TermsPage /> },
					{ path: '/signup', element: <SignupView /> },
					{ path: '/admin/:view?/:item?', element: <AdminAuthView /> },
				],
			},
		],
		{ initialEntries: [initialPath] },
	);

	let result!: ReturnType<typeof render>;
	const store = new RootStore();

	// The guest has read the yearly statement, so the form shows; `GuestView.test.tsx` covers it.
	store.registration.acknowledgement.accept();

	await act(async () => {
		result = render(
			<StaticLDProvider flags={flags}>
				<RootStoreProvider store={store}>
					<RouterProvider router={router} />
				</RootStoreProvider>
			</StaticLDProvider>,
		);
	});

	return result;
}

function renderDashboard(getAccessToken = vi.fn().mockResolvedValue(adminToken)) {
	const store = new RootStore();
	const result = render(
		<RootStoreProvider store={store}>
			<AdminDashboard getAccessToken={getAccessToken} onNavigate={vi.fn()} />
			<ConfirmationDrawer />
		</RootStoreProvider>,
	);

	return { ...result, getAccessToken };
}

/** The market fixture every guest-side test builds on. */
function marketEvent(status: string) {
	return {
		id: 'event-1',
		status,
		registrationOpensAt: '2020-01-01T00:00:00.000Z',
		registrationClosesAt:
			status === 'registration_open' ? '2099-01-01T00:00:00.000Z' : '2020-01-01T01:00:00.000Z',
	};
}

describe('App', () => {
	beforeEach(() => {
		window.localStorage.clear();
		authClient.isLoading = false;
		authClient.isAuthenticated = false;
		authClient.user = undefined;
		authClient.error = undefined;
		vi.unstubAllGlobals();
	});

	// Restored here rather than at the end of the tests that install them: a failing assertion
	// would otherwise leave fake timers in place and every later test would hang on `waitFor`.
	afterEach(() => {
		vi.useRealTimers();
	});

	async function renderWithMarketStatus(status: string) {
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((url: string) =>
				Promise.resolve(
					url === '/api/market'
						? {
								ok: true,
								json: () => Promise.resolve({ event: marketEvent(status), questions: [] }),
							}
						: { ok: false },
				),
			),
		);

		return renderApp();
	}

	it('renders the guest queue form', async () => {
		const { container } = await renderWithMarketStatus('registration_open');

		await waitFor(() =>
			expect(container.textContent).toContain('Number of people in your household'),
		);
		expect(container.textContent).toContain('Welcome to the community food market');
	});

	it('opens the help page from the footer', async () => {
		// Arrange
		const user = userEvent.setup();
		const help = translations.en.help;
		const { container } = await renderWithMarketStatus('registration_open');

		// Act
		await user.click(
			within(container.querySelector('footer')!).getByRole('link', { name: help.title }),
		);

		// Assert
		const heading = await within(container).findByRole('heading', { level: 1 });

		expect(heading.textContent).toBe(help.title);
		expect(within(container).getAllByRole('listitem')).toHaveLength(help.steps.length);
	});

	it('uses the exact root URL Auth0 expects for redirects', () => {
		expect(authReturnUrl).toBe(`${window.location.origin}/`);
	});

	it('switches the guest copy to Spanish', async () => {
		const user = userEvent.setup();
		const { container } = await renderWithMarketStatus('registration_open');

		await waitFor(() =>
			expect(container.querySelectorAll('.language-option')).toHaveLength(languages.length),
		);

		await user.click(within(container).getByRole('button', { name: 'Español' }));

		expect(window.localStorage.getItem('bay-compassion.locale')).toBe('es');
		expect(window.localStorage.getItem('bay-compassion.returning-visitor')).toBe('true');
		expect(container.querySelector('.hero')).toBeNull();
	});

	it('offers the app bar language picker on the first visit, and retires the introduction once used', async () => {
		const user = userEvent.setup();
		const { container } = await renderWithMarketStatus('registration_open');

		await waitFor(() => expect(container.querySelector('.hero')).not.toBeNull());
		const picker = container.querySelector<HTMLSelectElement>('#app-bar-language-picker')!;

		await user.selectOptions(picker, 'vi');

		expect(window.localStorage.getItem('bay-compassion.locale')).toBe('vi');
		expect(container.querySelector('.hero')).toBeNull();
		expect(document.activeElement).toBe(picker);
	});

	it('uses saved settings for returning visitors', async () => {
		window.localStorage.setItem('bay-compassion.locale', 'es');
		window.localStorage.setItem('bay-compassion.returning-visitor', 'true');

		const { container } = await renderWithMarketStatus('registration_open');

		await waitFor(() =>
			expect(container.textContent).toContain(translations.es.guestView.forms.informationLegend),
		);

		expect(container.querySelector('.hero')).toBeNull();
		expect(container.querySelector<HTMLSelectElement>('#app-bar-language-picker')!.value).toBe(
			'es',
		);
	});

	it('offers the requested language options on the guest page', async () => {
		const { container } = await renderWithMarketStatus('registration_open');

		await waitFor(() =>
			expect(container.querySelectorAll('.language-option')).toHaveLength(languages.length),
		);

		expect(container.textContent).toContain('فارسی');
		expect(container.textContent).toContain('Tagalog');
		expect(container.textContent).toContain('Tiếng Việt');
		expect(container.textContent).toContain('中文');
		expect(container.textContent).toContain('العربية');
		expect(container.textContent).toContain('Français');
		expect(container.textContent).toContain('Português');
		expect(container.textContent).toContain('Русский');
	});

	it('renders Persian in a right-to-left layout', async () => {
		const user = userEvent.setup();
		const { container } = await renderWithMarketStatus('registration_open');

		await waitFor(() =>
			expect(container.querySelectorAll('.language-option')).toHaveLength(languages.length),
		);

		await user.click(within(container).getByRole('button', { name: 'فارسی' }));

		expect(container.querySelector('.app-shell')!.getAttribute('dir')).toBe('rtl');
		expect(container.textContent).toContain(translations.fa.guestView.forms.informationLegend);
	});

	/** Fills every field of the combined registration form, in the order a guest meets them. */
	async function fillRegistration(container: HTMLElement) {
		const user = userEvent.setup();

		// Not yet identified, so the sign-up fields (name, phone) and the lottery-entry fields
		// (age range, household composition) both render, in one combined form. Selected by
		// attribute rather than position — `GuestInformationForm` and `GuestLotteryForm` order their
		// fields differently than the single form they replaced.
		await user.type(container.querySelector('input[autocomplete="given-name"]')!, 'Ada');
		await user.type(container.querySelector('input[autocomplete="family-name"]')!, 'Lovelace');
		await user.type(container.querySelector('input[type="tel"]')!, '5551234567');
		// Scoped to the page, since the app bar's language picker is also a select.
		await user.selectOptions(container.querySelector('.guest-layout select')!, '18-29');

		// Household, children, then seniors — `GuestLotteryForm`'s stable relative order.
		const countInputs = container.querySelectorAll<HTMLInputElement>('.number-spinner-input input');

		await user.clear(countInputs[0]!);
		await user.type(countInputs[0]!, '2');
		await user.clear(countInputs[1]!);
		await user.type(countInputs[1]!, '1');
		await user.clear(countInputs[2]!);
		await user.type(countInputs[2]!, '0');

		fireEvent.submit(container.querySelector('form')!);
	}

	it('sends the guest check-in to the API', async () => {
		const fetchMock = vi.fn().mockImplementation((url: string) =>
			Promise.resolve(
				url === '/api/market'
					? {
							ok: true,
							json: () =>
								Promise.resolve({ event: marketEvent('registration_open'), questions: [] }),
						}
					: {
							ok: true,
							json: () =>
								Promise.resolve({
									id: 'visit-1',
									status: 'registered',
									visitToken: 'token-1',
									deviceToken: 'server-issued-device-token',
								}),
						},
			),
		);

		vi.stubGlobal('fetch', fetchMock);
		const { container } = await renderApp();

		await waitFor(() =>
			expect(container.querySelector('.number-spinner-input input')).not.toBeNull(),
		);
		await fillRegistration(container);

		await waitFor(() =>
			expect(container.textContent).toContain(
				translations.en.guestView.visitStatus.registered.header,
			),
		);

		const registrationCall = fetchMock.mock.calls.find(
			([url]) => url === '/api/lottery-registration',
		);
		const body = JSON.parse(registrationCall?.[1]?.body as string) as Record<string, unknown>;

		expect(body).toMatchObject({
			firstName: 'Ada',
			lastName: 'Lovelace',
			ageRange: '18-29',
			householdSize: 2,
			childrenCount: 1,
			seniorsCount: 0,
			phone: '(555) 123-4567',
			locale: 'en',
			marketEventId: 'event-1',
			answers: {},
			// Read on the statement step before the form.
			acknowledgement: { statement: 'food-need', version: 1 },
			source: 'self',
		});
		expect(body.deviceToken).toBeNull();
		expect(registrationCall?.[1]?.method).toBe('POST');
		expect(window.localStorage.getItem('bay-compassion.visit-token')).toBe('token-1');
		expect(window.localStorage.getItem('bay-compassion.guest-device-token')).toBe(
			JSON.stringify('server-issued-device-token'),
		);
		expect(JSON.parse(window.localStorage.getItem('bay-compassion.guest-identity') ?? '')).toEqual({
			firstName: 'Ada',
			lastName: 'Lovelace',
			phone: '(555) 123-4567',
			pronunciation: '',
			raceEthnicityAnswered: false,
			// The fake server reports none, as a server would with enforcement off and none sent.
			acknowledgement: null,
		});
		expect(container.querySelector('.guest-identity')!.textContent).toContain('Ada L');
		expect(container.querySelector('.guest-identity')!.textContent).toContain('(555) 123-4567');
		expect(container.querySelector('.guest-identity')!.nextElementSibling?.textContent).toContain(
			translations.en.guestView.visitStatus.registered.header,
		);
	});

	it('reuses a saved device credential while collecting renewed guest information', async () => {
		window.localStorage.setItem(
			'bay-compassion.guest-device-token',
			JSON.stringify('saved-device-token'),
		);

		const fetchMock = vi.fn().mockImplementation((url: string) =>
			Promise.resolve(
				url === '/api/market'
					? {
							ok: true,
							json: () =>
								Promise.resolve({ event: marketEvent('registration_open'), questions: [] }),
						}
					: {
							ok: true,
							json: () =>
								Promise.resolve({ id: 'visit-2', status: 'registered', visitToken: 'token-2' }),
						},
			),
		);

		vi.stubGlobal('fetch', fetchMock);
		const { container } = await renderApp();

		// A device token with no locally cached identity (this test sets only the token, not
		// `bay-compassion.guest-identity`) still shows the sign-up fields — there's nothing to
		// prefill them with. See `GuestCombinedForm`'s `showSignupFields`.
		await waitFor(() =>
			expect(container.querySelector('.number-spinner-input input')).not.toBeNull(),
		);
		await fillRegistration(container);

		await waitFor(() =>
			expect(container.textContent).toContain(
				translations.en.guestView.visitStatus.registered.header,
			),
		);
		expect(container.textContent).not.toContain('Current status');

		expect(fetchMock).toHaveBeenCalledWith(
			'/api/lottery-registration',
			expect.objectContaining({
				body: expect.stringContaining('"deviceToken":"saved-device-token"'),
			}),
		);
	});

	it('clears an expired visit from a previous session', async () => {
		window.localStorage.setItem('bay-compassion.visit-token', 'expired-token');

		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((url: string) =>
				Promise.resolve(
					url === '/api/market'
						? {
								ok: true,
								json: () =>
									Promise.resolve({
										event: { ...marketEvent('registration_open'), id: 'event-2' },
										questions: [],
									}),
							}
						: url === '/api/visit'
							? { ok: false, status: 410 }
							: { ok: false },
				),
			),
		);

		const { container } = await renderApp();

		await waitFor(() => expect(container.querySelector('form')).not.toBeNull());

		expect(window.localStorage.getItem('bay-compassion.visit-token')).toBeNull();
		expect(container.textContent).not.toContain(
			translations.en.guestView.visitStatus.waiting.header,
		);
	});

	it('shows identity signup on /signup when the device token is missing', async () => {
		window.localStorage.setItem('bay-compassion.visit-token', 'visit-token');
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((url: string) =>
				Promise.resolve(
					url === '/api/visit'
						? {
								ok: true,
								json: () =>
									Promise.resolve({
										id: 'visit-1',
										status: 'waiting',
										queuePosition: 2,
										aheadOfYou: 1,
									}),
							}
						: {
								ok: true,
								json: () =>
									Promise.resolve({ event: marketEvent('service_started'), questions: [] }),
							},
				),
			),
		);

		const { container } = await renderApp('/signup');

		await waitFor(() =>
			expect(container.querySelector('input[autocomplete="given-name"]')).not.toBeNull(),
		);

		expect(container.querySelector('.guest-layout')).not.toBeNull();
		expect(
			screen.getByRole('heading', { name: translations.en.signupView.formTitle }),
		).not.toBeNull();
		expect(screen.getByText(translations.en.signupView.formDescription)).not.toBeNull();
		expect(screen.getByRole('button', { name: translations.en.signupView.submit })).not.toBeNull();
		expect(container.querySelector('input[autocomplete="family-name"]')).not.toBeNull();
		expect(container.querySelector('input[type="tel"]')).not.toBeNull();
		expect(container.querySelector('.number-spinner-input input')).toBeNull();
		expect(container.textContent).not.toContain('Your number');
	});

	async function renderWithVisit(
		visit: Record<string, unknown>,
		marketStatus = 'service_started',
		flags: Record<string, StaticFlagValue> = {},
	) {
		window.localStorage.setItem('bay-compassion.visit-token', 'visit-token');
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((url: string) =>
				Promise.resolve(
					url === '/api/visit'
						? {
								ok: true,
								json: () => Promise.resolve({ marketEventId: 'event-1', ...visit }),
							}
						: {
								ok: true,
								json: () => Promise.resolve({ event: marketEvent(marketStatus), questions: [] }),
							},
				),
			),
		);

		return renderApp('/', flags);
	}

	const guestsAheadFlags = { [LINE_POSITION_INDICATOR_FLAG_KEY]: 'guests-ahead' };

	it('shows a waiting guest their place in line and how many are ahead', async () => {
		const { container } = await renderWithVisit(
			{ id: 'visit-1', status: 'waiting', queuePosition: 7, aheadOfYou: 3 },
			'service_started',
			guestsAheadFlags,
		);

		await waitFor(() => expect(container.textContent).toContain('Your number'));

		expect(container.textContent).toContain('7');
		expect(container.textContent).toContain('Guests ahead of you');
	});

	it('tells a waiting guest when nobody is ahead of them', async () => {
		const { container } = await renderWithVisit(
			{ id: 'visit-1', status: 'waiting', queuePosition: 1, aheadOfYou: 0 },
			'service_started',
			guestsAheadFlags,
		);

		await waitFor(() => expect(container.textContent).toContain('You are next'));

		expect(container.textContent).not.toContain('Guests ahead of you');
	});

	it('replaces the waiting copy with a call to the table once the guest is called', async () => {
		const { container } = await renderWithVisit({
			id: 'visit-1',
			status: 'called',
			queuePosition: 2,
			aheadOfYou: null,
		});

		await waitFor(() =>
			expect(container.textContent).toContain(translations.en.guestView.visitStatus.called.header),
		);

		expect(container.textContent).toContain(translations.en.guestView.visitStatus.called.details);
		expect(container.textContent).not.toContain(
			translations.en.guestView.visitStatus.waiting.header,
		);
		// The number stays, for the worker at the entrance to check.
		expect(container.querySelector('.queue-number-board')?.textContent).toBe('Your number2');
		// A called guest has nothing left to cancel.
		expect(container.textContent).not.toContain('Cancel this visit');
	});

	it('shows a terminal visit outcome without queue-success copy', async () => {
		const { container } = await renderWithVisit({
			id: 'visit-1',
			status: 'not_placed',
			queuePosition: null,
			aheadOfYou: null,
		});

		const copy = translations.en.guestView.visitStatus.not_placed;

		await waitFor(() => expect(container.textContent).toContain(copy.header));

		expect(container.textContent).toContain(copy.details);
		expect(container.textContent).toContain(
			translations.en.guestView.notOpenState.tryAgainNextWeek,
		);
		expect(container.textContent).not.toContain(
			translations.en.guestView.visitStatus.waiting.header,
		);
	});

	it('lets a cancelled guest register again while the market is open', async () => {
		const { container } = await renderWithVisit(
			{
				id: 'visit-1',
				status: 'cancelled',
				queuePosition: null,
				aheadOfYou: null,
			},
			'registration_open',
		);

		await waitFor(() => expect(container.querySelector('form')).not.toBeNull());

		expect(container.textContent).not.toContain(
			translations.en.guestView.visitStatus.waiting.header,
		);
	});

	it('does not let a visit from another market override the current market', async () => {
		const { container } = await renderWithVisit({
			id: 'visit-1',
			marketEventId: 'older-event',
			status: 'waiting',
			queuePosition: 2,
			aheadOfYou: 1,
		});

		await screen.findByRole('heading', {
			name: translations.en.guestView.registrationClosedState.heading,
		});

		expect(container.textContent).not.toContain('Your number');
	});

	it('keeps refreshing after a guest has been called', async () => {
		// Fake timers are installed before rendering: the poll interval is created during the
		// initial load, and switching clocks afterwards would leave that interval on the real one.
		vi.useFakeTimers();
		await renderWithVisit({ id: 'visit-1', status: 'called', queuePosition: 2, aheadOfYou: null });

		await settleInitialLoad();

		const callsAfterLoad = vi
			.mocked(fetch)
			.mock.calls.filter(([url]) => url === '/api/visit').length;

		await vi.advanceTimersByTimeAsync(15_000);

		const callsAfterWait = vi
			.mocked(fetch)
			.mock.calls.filter(([url]) => url === '/api/visit').length;

		expect(callsAfterWait).toBeGreaterThan(callsAfterLoad);
	});

	it('hides the inactive-market explanation while registration is open', async () => {
		const { container } = await renderWithMarketStatus('registration_open');

		await screen.findByRole('group', { name: translations.en.guestView.forms.informationLegend });

		expect(container.textContent).not.toContain(translations.en.guestView.notOpenState.heading);
	});

	it('hides the inactive-market explanation while the event is in progress', async () => {
		const { container } = await renderWithMarketStatus('service_started');

		await screen.findByRole('heading', {
			name: translations.en.guestView.registrationClosedState.heading,
		});

		expect(container.textContent).not.toContain(translations.en.guestView.notOpenState.heading);
	});

	it('shows the registration grace-period message after registration closes', async () => {
		const { container } = await renderWithMarketStatus('registration_closed');
		const copy = translations.en.guestView.registrationClosedState;

		await screen.findByRole('heading', { name: copy.heading });

		expect(container.textContent).toContain(copy.description);
		expect(container.textContent).not.toContain(
			translations.en.guestView.scheduleInformation.heading,
		);
		expect(container.textContent).not.toContain(translations.en.guestView.notOpenState.heading);
	});

	it('reuses the registration-closed message once the registration pool is final', async () => {
		const { container } = await renderWithMarketStatus('lottery_pending');
		const copy = translations.en.guestView.registrationClosedState;

		await screen.findByRole('heading', { name: copy.heading });

		expect(container.textContent).toContain(copy.description);
	});

	it('does not direct a guest who missed registration to the market after the draw', async () => {
		// Arrange, Act
		await renderWithMarketStatus('service_started');
		const copy = translations.en.guestView.notOpenState;

		await screen.findByRole('heading', {
			name: translations.en.guestView.registrationClosedState.heading,
		});

		// Assert
		expect(screen.getByText(copy.steps[0]!.title)).toBeDefined();
		expect(screen.getByText(copy.steps[1]!.title)).toBeDefined();
		expect(screen.getByText(copy.steps[2]!.title).tagName).toBe('S');
		expect(screen.queryByText(copy.steps[2]!.body)).toBeNull();
		expect(screen.getByText(copy.steps[3]!.title).tagName).toBe('S');
		expect(screen.queryByText(copy.steps[3]!.body)).toBeNull();
	});

	it('shows the full inactive-market explanation when the session is inactive', async () => {
		await renderWithMarketStatus('ended');
		const copy = translations.en.guestView.notOpenState;

		const heading = await screen.findByRole('heading', { name: copy.heading });
		const inactiveState = within(heading.closest<HTMLElement>('.no-visit-state')!);

		expect(inactiveState.getByText(copy.nextLabel)).not.toBeNull();
		expect(inactiveState.getByText(copy.opensUndated.replace('{time}', '10:30 AM'))).not.toBeNull();
		expect(inactiveState.getByRole('heading', { name: copy.scheduleHeading })).not.toBeNull();
		expect(inactiveState.getAllByRole('listitem')).toHaveLength(copy.steps.length);
		expect(inactiveState.getByText(copy.supplyNote)).not.toBeNull();
		expect(inactiveState.queryByRole('link')).toBeNull();
		// Guests can learn about the next visit without leaving the app.
		expect(
			inactiveState.getByRole('button', {
				name: translations.en.guestView.presentation.watchShort,
			}),
		).toBeDefined();
	});

	it('shows an error when an admin session cannot be verified', async () => {
		const user = userEvent.setup();
		const { container } = await renderWithMarketStatus('registration_open');

		await user.click(screen.getByRole('button', { name: translations.en.appBar.openMenu }));
		await user.click(screen.getByRole('menuitem', { name: translations.en.appBar.staffLogin }));

		await waitFor(() =>
			expect(container.textContent).toContain('We could not verify your admin session'),
		);
	});

	it('opens a past session’s participants from its own address, and goes back to the sessions', async () => {
		// Arrange
		const user = userEvent.setup();
		const pastSession = {
			id: 'event-9',
			status: 'ended',
			registrationOpensAt: '2026-11-14T17:30:00.000Z',
			registrationClosesAt: '2026-11-14T17:45:00.000Z',
			capacity: 40,
			guestCount: 1,
		};
		const participant = {
			id: 'visit-9',
			guestId: 'guest-9',
			marketEventId: 'event-9',
			firstName: 'Cyrus',
			lastName: 'Rahimi',
			pronunciation: null,
			phone: '5105550100',
			householdSize: 2,
			locale: 'en',
			queuePosition: 3,
			priorityNumber: null,
			queueFront: false,
			queueOrder: null,
			calledAt: null,
			status: 'no_show',
		};

		authClient.isAuthenticated = true;
		authClient.getAccessTokenSilently.mockResolvedValue(adminToken);
		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((url: string) =>
				Promise.resolve({
					ok: true,
					json: () =>
						Promise.resolve(
							url.includes('view=history')
								? [pastSession]
								: url.includes('marketEventId=event-9')
									? [participant]
									: url.startsWith('/api/admin/guests')
										? []
										: { event: null, questions: [], counts: {} },
						),
				}),
			),
		);

		// Act
		await renderApp('/admin/session-history/event-9');

		// Assert
		expect(
			await screen.findByRole('button', {
				name: t.queueDesk.openTicket.replace('{number}', '3').replace('{name}', 'Cyrus Rahimi'),
			}),
		).toBeTruthy();

		await user.click(screen.getByRole('button', { name: new RegExp(t.participants.back) }));

		expect(
			await screen.findByRole('button', { name: /^Participants, .*November 14, 2026/ }),
		).toBeTruthy();
	});

	it('opens a guest diagnostic from its own address, and a guest’s profile from there', async () => {
		// Arrange
		const user = userEvent.setup();
		const session = {
			marketEventId: 'event-9',
			sessionOpensAt: '2026-11-14T17:30:00.000Z',
			markedBy: 'staff',
			guestId: 'guest-9',
		};
		const fetchMock = vi.fn().mockImplementation((url: string) =>
			Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url === '/api/admin/guest-diagnostics/no-shows'
							? [
									{
										guestId: 'guest-9',
										firstName: 'Cyrus',
										lastName: 'Rahimi',
										phone: '5105550100',
										expectedCount: 3,
										missed: [session, { ...session, marketEventId: 'event-8' }],
									},
								]
							: url === '/api/admin/guests/guest-9'
								? {
										guestId: 'guest-9',
										firstName: 'Cyrus',
										lastName: 'Rahimi',
										pronunciation: null,
										phone: '5105550100',
										locale: 'en',
										createdAt: '2026-10-10T17:30:00.000Z',
										onPhone: false,
										textAlerts: false,
										visits: [],
										acknowledgements: [],
									}
								: url.includes('/notes') ||
									  url.startsWith('/api/admin/guests') ||
									  url.includes('view=history')
									? []
									: { event: null, questions: [], counts: {} },
					),
			}),
		);

		authClient.isAuthenticated = true;
		authClient.getAccessTokenSilently.mockResolvedValue(adminToken);
		vi.stubGlobal('fetch', fetchMock);

		// Act
		await renderApp('/admin/guest-diagnostics/no-shows');
		await user.click(await screen.findByRole('button', { name: /^Cyrus Rahimi/ }));
		await user.click(
			screen.getByRole('button', {
				name: t.guestDiagnostics.openGuestNamed.replace('{name}', 'Cyrus Rahimi'),
			}),
		);

		// Assert
		expect(await screen.findByRole('heading', { name: 'Cyrus Rahimi' })).toBeTruthy();
	});

	it('sends an access token from the administration surfaces', async () => {
		const user = userEvent.setup();
		const fetchMock = vi.fn().mockImplementation((url: string, _init?: RequestInit) =>
			Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url.startsWith('/api/admin/guests') || url.includes('view=history')
							? []
							: { event: null, questions: [], counts: {} },
					),
			}),
		);

		vi.stubGlobal('fetch', fetchMock);
		const { container, getAccessToken } = renderDashboard();

		// With no session, the Session tab says where sessions are created rather than offering a form.
		await waitFor(() =>
			expect(container.textContent).toContain(adminTranslations.en.noSessionHelp),
		);

		expect(container.textContent).toContain(adminTranslations.en.currentSession);
		expect(container.textContent).not.toContain('Registration questions');

		// On a phone a screen is a tab, or in the sheet behind More. Selected by label rather than
		// index, since positional indexing points elsewhere every time the navigation changes.
		const navigateTo = async (label: string) => {
			const tabs = within(document.body.querySelector<HTMLElement>('.admin-tabs')!);
			const tab = tabs.queryByRole('button', {
				name: label === adminTranslations.en.guestDatabase ? adminTranslations.en.guestsTab : label,
			});

			if (tab) {
				await user.click(tab);

				return;
			}

			await user.click(tabs.getByRole('button', { name: adminTranslations.en.moreViews }));
			await user.click(
				within(document.body.querySelector<HTMLElement>('.admin-navigation')!).getByRole('button', {
					name: label,
				}),
			);
		};

		await navigateTo(adminTranslations.en.questionBank);
		expect(container.textContent).toContain('Registration questions');

		await navigateTo(adminTranslations.en.guestDatabase);
		expect(
			screen.getByRole('searchbox', { name: adminTranslations.en.searchGuests }),
		).not.toBeNull();
		// This fixture has no session configured, and a guest can still be added — details only.
		expect(container.textContent).toContain('Add Guest');
		expect(getAccessToken).toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledWith(
			'/api/admin/market/overview',
			expect.objectContaining({ headers: expect.any(Headers) }),
		);
		const staffPoll = fetchMock.mock.calls.find(([url]) => url === '/api/admin/market/overview');

		expect(new Headers(staffPoll?.[1]?.headers).get('Authorization')).toBe(`Bearer ${adminToken}`);
	});

	it.each([
		{
			status: 'scheduled',
			shown: ['Registration scheduled', 'Postpone', 'Open Early', 'Add Guest'],
			hidden: ['Schedule registration', 'Today’s overview', 'Broadcast Notification'],
		},
		{
			status: 'registration_open',
			shown: ['Extend Registration', 'Close Early', 'Add Guest'],
			hidden: ['Today’s overview', 'Run Lottery Draw'],
		},
		{
			status: 'registration_closed',
			shown: ['Reopen Registration', 'Add Guest'],
			hidden: ['Schedule registration', 'Today’s overview', 'Run Lottery Draw'],
		},
		{
			status: 'lottery_pending',
			shown: ['Run Lottery Draw', 'Add Guest'],
			hidden: ['Schedule registration', 'Today’s overview', 'Reopen Registration'],
		},
		{
			// Queue management moved to its own view, so current-session only points at it.
			status: 'service_started',
			shown: ['Today’s overview', 'Go to the Queue', 'Add Guest'],
			hidden: ['Schedule registration', 'Run Lottery Draw', 'Call Next'],
		},
	] as const)(
		'shows only the $status current-session controls',
		async ({ status, shown, hidden }) => {
			const currentEvent = {
				id: 'event-1',
				status,
				registrationOpensAt: '2026-07-18T16:00:00.000Z',
				registrationClosesAt: '2026-07-18T18:00:00.000Z',
				capacity: 50,
			};

			vi.stubGlobal(
				'fetch',
				vi.fn().mockImplementation((url: string) =>
					Promise.resolve({
						ok: true,
						json: () =>
							Promise.resolve(
								url.startsWith('/api/admin/guests') || url.includes('view=history')
									? []
									: { event: currentEvent, questions: [], counts: {} },
							),
					}),
				),
			);

			const { container } = renderDashboard();

			await waitFor(() => expect(container.textContent).toContain(shown[0]!));
			const content = container.querySelector('.admin-content')!;

			expect(content.textContent).not.toContain('Broadcast Notification');

			for (const copy of shown) {
				expect(content.textContent).toContain(copy);
			}

			for (const copy of hidden) {
				expect(content.textContent).not.toContain(copy);
			}
		},
	);

	it('lists the registered guests for the current registration session', async () => {
		const currentEvent = {
			id: 'event-1',
			status: 'registration_open',
			sessionMode: 'ad_hoc',
			registrationOpensAt: '2026-07-18T16:00:00.000Z',
			registrationClosesAt: '2026-07-18T18:00:00.000Z',
			capacity: 50,
		};

		vi.stubGlobal(
			'fetch',
			vi.fn().mockImplementation((url: string) => {
				let data: unknown = { event: currentEvent, questions: [], counts: { registered: 1 } };

				if (url.includes('view=history') || url.includes('scope=all')) {
					data = [];
				} else if (url.includes('marketEventId=event-1')) {
					data = [
						{
							id: 'guest-1',
							marketEventId: 'event-1',
							firstName: 'Ada',
							lastName: 'Lovelace',
							phone: '555-0100',
							householdSize: 2,
							status: 'registered',
						},
						{
							id: 'guest-2',
							marketEventId: 'event-1',
							firstName: 'Grace',
							lastName: 'Hopper',
							phone: '555-0101',
							householdSize: 1,
							status: 'waiting',
						},
					];
				}

				return Promise.resolve({ ok: true, json: () => Promise.resolve(data) });
			}),
		);

		const { container } = renderDashboard();

		await waitFor(() => expect(container.textContent).toContain('Ada Lovelace'));

		expect(container.textContent).toContain('Registered');
		expect(container.textContent).not.toContain('Grace Hopper');
	});

	it('confirms a transition before sending it to the protected market endpoint', async () => {
		const user = userEvent.setup();
		const currentEvent = {
			id: 'event-1',
			status: 'registration_open',
			registrationOpensAt: '2026-07-18T16:00:00.000Z',
			registrationClosesAt: '2026-07-18T18:00:00.000Z',
			capacity: 50,
		};
		const fetchMock = vi.fn().mockImplementation((url: string) =>
			Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve(
						url.startsWith('/api/admin/guests') || url.includes('view=history')
							? []
							: { event: currentEvent, questions: [], counts: {} },
					),
			}),
		);

		vi.stubGlobal('fetch', fetchMock);

		const { container } = renderDashboard();

		await waitFor(() => expect(container.textContent).toContain('Close Early'));

		await user.click(screen.getByRole('button', { name: 'Close Early' }));

		expect((await screen.findByRole('alertdialog')).textContent).toContain(
			'Close registration now?',
		);
		await answerConfirmation(user, t.confirmContinue);

		const closeRequest = fetchMock.mock.calls.find(
			([url, options]) =>
				url === '/api/admin/market' &&
				options?.body === JSON.stringify({ action: 'close_registration' }),
		);

		expect(closeRequest?.[1]?.method).toBe('POST');
		expect(new Headers(closeRequest?.[1]?.headers).get('Authorization')).toBe(
			`Bearer ${adminToken}`,
		);

		fetchMock.mockClear();
		await user.click(screen.getByRole('button', { name: t.today.somethingWrong }));
		await user.click(screen.getByRole('button', { name: 'Reset Session' }));

		const resetSheet = await screen.findByRole('alertdialog');

		expect(resetSheet.textContent).toContain('Reset this session?');
		expect(resetSheet.textContent).toContain(t.confirmResetSessionDetails);
		await answerConfirmation(user, t.resetSession);

		expect(fetchMock).toHaveBeenCalledWith(
			'/api/admin/market',
			expect.objectContaining({
				method: 'POST',
				body: JSON.stringify({ action: 'reset_session' }),
			}),
		);
	});
});
