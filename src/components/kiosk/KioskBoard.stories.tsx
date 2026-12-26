import type { Meta, StoryObj } from '@storybook/react-vite';
import { observer } from 'mobx-react-lite';
import { useState, type ReactNode } from 'react';
import { expect, within } from 'storybook/test';

import { adminTranslations } from '../../adminLocales';
import { languages, translations, type Locale } from '../../locales';
import { QueueBoard, type QueueBoardState } from '../../models/queue-board';
import type { KioskUnlockOutcome } from '../../services/kiosk-api';
import { KioskStore } from '../../stores/kiosk.store';
import { KioskLanguage, KioskLanguagesProvider } from './kiosk-languages';
import { KioskBoard } from './KioskBoard';
import { KioskControls } from './KioskControls';
import { KioskFrame, KioskMessage } from './KioskFrame';
import { KioskLockedScreen } from './KioskLockedScreen';
import { StandbyCodeScreen } from './StandbyCodeScreen';

type Args = QueueBoardState & {
	reconnecting: boolean;
	secondary: Locale;
	showStandbyCode: boolean;
};

const rotation = languages.map(({ code }) => code).filter((code) => code !== 'en');

/** The display as `/kiosk` frames it, with `locale` as the second language — English alone for `en`. */
function Display({ locale, children }: { locale: Locale; children: ReactNode }) {
	return (
		<KioskLanguagesProvider
			value={{
				primary: new KioskLanguage('en'),
				secondary: locale === 'en' ? null : new KioskLanguage(locale),
				rotation: locale === 'en' ? [] : rotation,
				// Partway through, so the countdown band shows mid-drain.
				turn: locale === 'en' ? null : { durationMs: 8_000, elapsedMs: 3_000 },
			}}
		>
			<KioskFrame dir="ltr" lang="en">
				{children}
			</KioskFrame>
		</KioskLanguagesProvider>
	);
}

/**
 * The `/kiosk` room display while numbers are being called — sized for a tablet or monitor read
 * from across the room, not a phone. View it full screen; the type scales with the viewport.
 *
 * Every line is English with a second language under it. The real display rotates the second one
 * on its own clock; here the `secondary` control picks it (English shows English alone, as
 * `?lang=en` does), so each language's longest copy can be checked against the layout. It is its
 * own control rather than the toolbar's locale, which the preview feeds into any `locale` arg.
 */
const meta = {
	title: 'Staff/Kiosk/Board',
	parameters: { shell: 'bare', layout: 'fullscreen' },
	argTypes: { secondary: { control: 'select', options: languages.map(({ code }) => code) } },
	args: {
		secondary: 'es',
		sessionStatus: 'service_started',
		nowCalling: 23,
		called: [23, 21, 17, 14],
		calledPriority: [],
		waitingCount: 31,
		reconnecting: false,
		showStandbyCode: false,
		standbyCode: '7a0c6f2e-4b4d-4e0e-9d55-2f6a1c3b9e10.story-signature-abcdef',
	},
	render: ({ reconnecting, secondary, showStandbyCode, ...state }) => (
		<Display locale={secondary}>
			<KioskBoard
				board={new QueueBoard(state)}
				reconnecting={reconnecting}
				showStandbyCode={showStandbyCode}
			/>
		</Display>
	),
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Earlier numbers nobody has come up for yet sit beside the one being called. */
export const WithUnclaimedNumbers: Story = {
	play: async ({ canvasElement }) => {
		const unclaimed = within(
			// By id: the region's name is the heading, which carries the second language too.
			canvasElement.querySelector<HTMLElement>('[aria-labelledby="kiosk-still-waiting"]')!,
		);

		// Most recently called first.
		await expect(unclaimed.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
			'21',
			'17',
			'14',
		]);
	},
};

/**
 * A guest a worker put at the front is called with a priority number. It waits beside the main
 * numbers rather than taking the main board, which keeps counting up for everyone comparing theirs.
 */
export const WithPriorityNumber: Story = {
	args: { calledPriority: [1] },
	play: async ({ canvasElement }) => {
		const unclaimed = within(
			canvasElement.querySelector<HTMLElement>('[aria-labelledby="kiosk-still-waiting"]')!,
		);

		await expect(unclaimed.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
			'21',
			'17',
			'14',
			'P1',
		]);
	},
};

/** More unclaimed numbers than the panel holds: the newest that fit, then one tile for the rest. */
export const MoreThanFit: Story = {
	args: {
		nowCalling: 60,
		called: Array.from({ length: 30 }, (_, index) => 60 - index),
	},
	play: async ({ canvasElement }) => {
		const items = within(
			// By id: the region's name is the heading, which carries the second language too.
			canvasElement.querySelector<HTMLElement>('[aria-labelledby="kiosk-still-waiting"]')!,
		).getAllByRole('listitem');
		const more = items.at(-1)!;
		const numbers = items.slice(0, -1).map((item) => Number(item.textContent));
		const hidden = 29 - numbers.length;

		await expect(more).toHaveTextContent(
			translations.en.kiosk.moreCount.replace('{count}', String(hidden)),
		);
		// The newest unclaimed numbers stay; the oldest fold into the tile.
		await expect(numbers).toEqual(Array.from({ length: numbers.length }, (_, index) => 59 - index));
		// Nothing spills past the panel's bottom edge.
		const list = more.parentElement!;

		await expect(more.offsetTop + more.offsetHeight).toBeLessThanOrEqual(list.clientHeight);
	},
};

/**
 * A display by the queue desk, with the standby code turned on: it sits under the numbers already
 * called, which still fold into "+N more" rather than running into it.
 */
export const WithStandbyCode: Story = {
	args: {
		showStandbyCode: true,
		nowCalling: 60,
		called: Array.from({ length: 30 }, (_, index) => 60 - index),
	},
	play: async ({ canvasElement }) => {
		const code = within(canvasElement).getByRole('img', {
			name: translations.en.kiosk.standbyScan,
		});
		const list = canvasElement.querySelector('[aria-labelledby="kiosk-still-waiting"] ul')!;
		const last = list.lastElementChild!;

		await expect(code).toBeVisible();
		await expect(last).toHaveAttribute('data-more');
		// The latest numbers stay readable; the code doesn't push them all into the tile.
		await expect(list.children.length).toBeGreaterThan(2);
		await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			code.getBoundingClientRect().top,
		);
		await expect(code.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			canvasElement.querySelector('footer')!.getBoundingClientRect().top,
		);
	},
};

/** The same display before it is turned on, as the TV in the waiting area stays. */
export const StandbyCodeOff: Story = {
	play: async ({ canvasElement }) => {
		await expect(
			within(canvasElement).queryByRole('img', { name: translations.en.kiosk.standbyScan }),
		).toBeNull();
	},
};

/** A display whose standby code is switched from its own corner button. */
function SwitchableDisplay({ state }: { state: QueueBoardState }) {
	const [store] = useState(
		() =>
			new KioskStore({
				api: {
					queueBoard: async () => ({ ok: true, state }),
					unlock: async () => ({ ok: false, failure: 'wrong_code' }),
				},
				// In memory, so the story never changes the real display in this browser.
				storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
			}),
	);

	return (
		<Display locale="es">
			<SwitchableBoard store={store} state={state} />
			<KioskControls store={store} />
		</Display>
	);
}

const SwitchableBoard = observer(function SwitchableBoard({
	store,
	state,
}: {
	store: KioskStore;
	state: QueueBoardState;
}) {
	return (
		<KioskBoard
			board={new QueueBoard(state)}
			reconnecting={false}
			showStandbyCode={store.showsStandbyCode}
		/>
	);
});

/** Whoever sets the display up turns the standby code on and off with the button in the corner. */
export const TurningOnStandbyCode: Story = {
	render: ({ reconnecting: _r, secondary: _s, showStandbyCode: _c, ...state }) => (
		<SwitchableDisplay state={state} />
	),
	play: async ({ canvasElement, userEvent }) => {
		const canvas = within(canvasElement);
		const toggle = canvas.getByRole('button', {
			name: adminTranslations.en.kioskUnlock.standbyToggle,
		});
		const code = { name: translations.en.kiosk.standbyScan };

		await expect(toggle).toHaveAttribute('aria-pressed', 'false');
		await userEvent.click(toggle);
		await expect(toggle).toHaveAttribute('aria-pressed', 'true');
		await expect(canvas.getByRole('img', code)).toBeVisible();
		await userEvent.click(toggle);
		await expect(canvas.queryByRole('img', code)).toBeNull();
	},
};

/** In Arabic, every queue number is written twice: Western digits above Eastern Arabic ones. */
export const ArabicNumerals: Story = {
	args: { secondary: 'ar' },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText('٢٣')).toBeInTheDocument();
		await expect(canvas.getByText('٢١')).toBeInTheDocument();
	},
};

/** Farsi's own digits differ from Arabic's for 4, 5, and 6, so it gets its own set. */
export const FarsiNumerals: Story = {
	args: { secondary: 'fa', nowCalling: 45, called: [56, 45, 14] },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText('۴۵')).toBeInTheDocument();
		await expect(canvas.getByText('۵۶')).toBeInTheDocument();
	},
};

/** Everyone called has come to the table: the panel stays, empty, so the layout doesn't shift. */
export const AllClaimed: Story = {
	args: { called: [23] },
};

/** Service has started but nobody has been called yet. */
export const NothingCalledYet: Story = {
	args: { nowCalling: null, called: [], waitingCount: 40 },
};

/** The latest read failed; the last good board stays up with a note in the footer. */
export const Reconnecting: Story = {
	args: { reconnecting: true },
};

/** Every state that is not a queue being called is one sentence filling the display. */
export const BeforeTheMarketOpens: Story = {
	render: ({ secondary }) => (
		<Display locale={secondary}>
			<KioskMessage message={(copy) => copy.notStarted} />
		</Display>
	),
	play: async ({ canvasElement }) => {
		const clock = canvasElement.querySelector('header time');

		// The clock shows before the market opens too, and outside the message's live region.
		await expect(clock).toHaveTextContent(/^\d{1,2}:\d{2}\s[AP]M$/);
		await expect(clock?.closest('[aria-live]')).toBeNull();
	},
};

/** A display with no token, against an API that refuses every code but `123456`. */
function LockedDisplay() {
	const [store] = useState(
		() =>
			new KioskStore({
				api: {
					queueBoard: async () => ({ ok: false, failure: 'connection' }),
					unlock: async (code): Promise<KioskUnlockOutcome> =>
						code === '123456'
							? { ok: true, token: 'story-token' }
							: { ok: false, failure: 'wrong_code' },
				},
				// In memory, so the story never unlocks the real display in this browser.
				storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
			}),
	);

	return (
		<KioskFrame dir="ltr" lang="en">
			<KioskLockedScreen store={store} />
		</KioskFrame>
	);
}

/**
 * Locked: no worker has unlocked this display yet, or its token lapsed. A worker types the six
 * digits from "Unlock a room display" on their phone. A gate in front of the board, so it is in
 * English alone, whatever `secondary` says.
 */
export const Locked: Story = {
	render: () => <LockedDisplay />,
	play: async ({ canvasElement, userEvent }) => {
		const t = adminTranslations.en.kioskUnlock.display;
		const canvas = within(canvasElement);
		const field = canvas.getByLabelText(t.codeLabel);
		const unlock = canvas.getByRole('button', { name: t.unlock });

		await expect(unlock).toBeDisabled();
		await userEvent.type(field, '00-00-00');
		await expect(field).toHaveValue('000000');
		await userEvent.click(unlock);
		await expect(await canvas.findByRole('alert')).toHaveTextContent(t.wrongCode);
		await expect(field).toHaveAttribute('aria-invalid', 'true');
		// No rotating second language, and no row of language names.
		await expect(canvasElement.querySelector('[lang]:not([lang="en"])')).toBeNull();
		await expect(canvasElement.querySelector('ol')).toBeNull();
	},
};

/** The row of language names along the bottom fills in the one showing now. */
export const LanguageIndicator: Story = {
	args: { secondary: 'vi' },
	play: async ({ canvasElement }) => {
		const active = canvasElement.querySelector('ol [data-active]');

		await expect(active).toHaveTextContent(languages.find(({ code }) => code === 'vi')!.label);
		await expect(active).toHaveStyle({ '--turn-ms': '8000ms', '--turn-delay': '-3000ms' });
		// English is always on screen, so it is not one of the turns.
		await expect(canvasElement.querySelectorAll('ol li')).toHaveLength(languages.length - 1);
	},
};

/** Pinned to English (`?lang=en`): one language, no second line, no indicator. */
export const EnglishOnly: Story = {
	args: { secondary: 'en' },
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector('[lang="es"]')).toBeNull();
		await expect(canvasElement.querySelector('ol')).toBeNull();
		await expect(within(canvasElement).getByText(translations.en.kiosk.nowCalling)).toBeVisible();
	},
};

/**
 * A standby iPad (`/kiosk?screen=standby`) once standby has opened: the session's code, for guests
 * at the market to scan with their own phones. See `docs/standby.md`.
 */
export const StandbyCode: Story = {
	render: ({ secondary }) => (
		<Display locale={secondary}>
			<StandbyCodeScreen code="story-session.story-signature-abcdefg" />
		</Display>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText(translations.en.kiosk.standbyScan)).toBeVisible();
		await expect(
			canvas.getByRole('img', { name: translations.en.kiosk.standbyScan }),
		).toBeVisible();
	},
};

/** A standby iPad before the first number is called: no code yet, and when there will be one. */
export const StandbyNotOpen: Story = {
	render: ({ secondary }) => (
		<Display locale={secondary}>
			<KioskMessage message={(copy) => copy.standbyNotOpen} />
		</Display>
	),
	play: async ({ canvasElement }) => {
		await expect(
			within(canvasElement).getByText(translations.en.kiosk.standbyNotOpen),
		).toBeVisible();
	},
};
