import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';

import { translations } from '../../locales';
import { EARLIER_CALLED_NUMBERS_FLAG_KEY } from '../hooks/use-earlier-called-numbers';
import {
	defaultVisitStatusArgs,
	SeededVisitStatus,
	visitStatusArgTypes,
	withIndicator,
} from './SeededVisitStatus.fixture';

/**
 * What a guest sees once they have a current visit, in every status it can be in, with the
 * `line-position-indicator` flag at `now-calling` — the guest's number on the board, and the number
 * being called under it. That is the design; the flag's other options are kept as fallbacks and
 * have their own section, `Guest/Visit/Guests Ahead (Flagged)`.
 *
 * See `SeededVisitStatus.fixture.tsx` for how each story seeds its own store.
 */
const meta = {
	title: 'Guest/Visit/Status',
	component: SeededVisitStatus,
	parameters: { shell: 'guest' },
	// Pinned rather than left to the flag's default, so these stay the primary design if it changes.
	decorators: withIndicator('now-calling'),
	argTypes: visitStatusArgTypes,
	args: defaultVisitStatusArgs,
} satisfies Meta<typeof SeededVisitStatus>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Registered for today, before the lottery or queue has placed the guest. */
export const Registered: Story = {
	play: async ({ canvas }) => {
		await expect(
			await canvas.findByText(translations.en.guestView.visitStatus.registered.header),
		).toBeInTheDocument();
		await expect(
			canvas.getByText(translations.en.guestView.visitStatus.registered.returnInstructions),
		).toBeInTheDocument();
	},
};

/** In line: the guest's number on the board, and under it the number the market is calling, for
 *  them to compare with their own. */
export const Waiting: Story = {
	args: { visitStatus: 'waiting', queuePosition: 7, aheadOfYou: 4, nowCalling: 3 },
	play: async ({ canvas }) => {
		const board = within(await canvas.findByRole('status'));

		await expect(
			board.getByText(translations.en.guestView.visitStatus.waiting.nowCallingLabel),
		).toBeInTheDocument();
		await expect(board.getByText('3')).toBeInTheDocument();
	},
};

/** Before anyone has been called, the row says so rather than showing a blank. */
export const WaitingNoneCalledYet: Story = {
	args: { visitStatus: 'waiting', queuePosition: 2, aheadOfYou: 1, nowCalling: null },
	play: async ({ canvas }) => {
		await expect(
			await canvas.findByText(translations.en.guestView.visitStatus.waiting.nowCallingNone),
		).toBeInTheDocument();
	},
};

/** Called to the entrance — the one state that turns the panel into an "it's your turn" message.
 *  The stamp under the heading — a blinking dot, the guest's name, and today's date — is what
 *  the check-in worker reads to tell a live screen for today from a screenshot. */
export const Called: Story = {
	args: {
		visitStatus: 'called',
		queuePosition: 42,
		calledMinutesAgo: 0,
		nowCalling: 42,
		called: [42],
	},
	play: async ({ canvas }) => {
		await expect(await canvas.findByText('Ada L')).toBeInTheDocument();
		// The number stays on the card, for the worker at the check-in desk to check.
		await expect(canvas.getAllByText('42')).toHaveLength(2);
	},
};

/** Called six minutes ago: past the three-minute grace, so the board has started toward yellow.
 *  A screen reader hears how long ago instead. */
export const CalledRunningLate: Story = {
	args: {
		visitStatus: 'called',
		queuePosition: 42,
		calledMinutesAgo: 6,
		nowCalling: 49,
		called: [49, 48, 42],
	},
	play: async ({ canvas }) => {
		await expect(
			await canvas.findByText(
				translations.en.guestView.visitStatus.called.calledMinutesAgoOther.replace(
					'{minutes}',
					'6',
				),
			),
		).toBeInTheDocument();
	},
};

/** Ten minutes or more: the board is fully yellow, and the card says others are waiting. */
export const CalledWellBehind: Story = {
	args: {
		visitStatus: 'called',
		queuePosition: 42,
		calledMinutesAgo: 12,
		nowCalling: 52,
		called: [52, 51, 50, 42],
	},
	play: async ({ canvas }) => {
		await expect(
			await canvas.findByText(translations.en.guestView.visitStatus.called.detailsLate),
		).toBeInTheDocument();
	},
};

/** Cancelling is in flight, so the cancel button is disabled. */
export const Cancelling: Story = {
	args: {
		visitStatus: 'waiting',
		queuePosition: 3,
		aheadOfYou: 2,
		nowCalling: 1,
		isCancelling: true,
	},
};

/** The visit is over. There is nothing left to cancel. */
export const Served: Story = {
	args: { visitStatus: 'served' },
};

/** The guest was not drawn in the lottery. */
export const NotPlaced: Story = {
	args: { visitStatus: 'not_placed' },
};

/** An earlier entry used the same phone number, so the draw left this one out. */
export const RepeatEntry: Story = {
	args: { visitStatus: 'not_placed', isRepeatEntry: true },
	play: async ({ canvas, args }) => {
		const copy = translations[args.locale].guestView.visitStatus;

		await expect(await canvas.findByText(copy.repeatEntry.header)).toBeVisible();
		await expect(canvas.queryByText(copy.not_placed.header)).toBeNull();
	},
};

/** A worker marked the guest absent, but may still return them to the queue. */
export const NoShow: Story = {
	args: { visitStatus: 'no_show' },
};

/** The guest cancelled their own visit. */
export const Cancelled: Story = {
	args: { visitStatus: 'cancelled' },
};

/** A failed cancel request. The error sits above the cancel button. */
export const CancelFailed: Story = {
	args: {
		visitStatus: 'waiting',
		queuePosition: 3,
		aheadOfYou: 2,
		nowCalling: 1,
		submissionError: true,
	},
};

/** A worker called a batch: only the number the market has reached shows, the one to compare
 *  against. The rest of the batch is the room display's "Already Called" panel, not the phone's. */
export const WaitingBatchCalled: Story = {
	args: {
		visitStatus: 'waiting',
		queuePosition: 42,
		aheadOfYou: 4,
		nowCalling: 38,
		called: [38, 37, 36],
	},
	play: async ({ canvas }) => {
		const board = within(await canvas.findByRole('status'));

		await expect(board.getByText('38')).toBeInTheDocument();
		await expect(board.queryByText('36')).toBeNull();
		await expect(board.queryByText('37')).toBeNull();
	},
};

/** The same batch with the `guest-earlier-called-numbers` flag on: the rest of it sits outlined
 *  beside the number the market has reached. */
export const WaitingBatchCalledEarlierShown: Story = {
	args: WaitingBatchCalled.args,
	decorators: withIndicator('now-calling', { [EARLIER_CALLED_NUMBERS_FLAG_KEY]: true }),
	play: async ({ canvas }) => {
		const board = within(await canvas.findByRole('status'));

		await expect(board.getByText('38')).toBeInTheDocument();
		await expect(board.getByText('36')).toBeInTheDocument();
		await expect(board.getByText('37')).toBeInTheDocument();
	},
};

/** A guest a worker put at the front is being called: their priority number sits beside the main
 *  one, which keeps counting up for everyone comparing theirs with it. */
export const WaitingPriorityCalled: Story = {
	args: {
		visitStatus: 'waiting',
		queuePosition: 42,
		aheadOfYou: 4,
		nowCalling: 38,
		called: [38],
		calledPriority: [1],
	},
	play: async ({ canvas }) => {
		const board = within(await canvas.findByRole('status'));

		await expect(board.getByText('38')).toBeInTheDocument();
		await expect(board.getByText('P1')).toBeInTheDocument();
	},
};

/** The guest a worker put at the front: their number is in the priority series. */
export const WaitingWithPriorityNumber: Story = {
	args: {
		visitStatus: 'waiting',
		queuePosition: null,
		priorityNumber: 1,
		aheadOfYou: 0,
		nowCalling: 38,
	},
	play: async ({ canvas }) => {
		await expect(
			await canvas.findByText(translations.en.guestView.visitStatus.yourNumberLabel),
		).toBeInTheDocument();
		await expect(canvas.getByText('P1')).toBeInTheDocument();
	},
};

/** Right-to-left rendering, which the Arabic and Farsi locales need. */
export const RightToLeft: Story = {
	args: { visitStatus: 'waiting', queuePosition: 7, aheadOfYou: 4, nowCalling: 3 },
	globals: { locale: 'ar' },
	/**
	 * Opens the cancel confirmation and leaves the visit alone. This covers the sheet reaching the
	 * seeded store at all — one mounted outside this story's provider would leave `ask()` waiting
	 * forever, with nothing on screen to say so — and that the question arrives in Arabic.
	 */
	play: async ({ canvas, userEvent }) => {
		const copy = translations.ar.guestView.visitStatus;

		await userEvent.click(await canvas.findByRole('button', { name: copy.cancelAction }));

		const sheet = within(await within(document.body).findByRole('alertdialog'));

		await expect(sheet.getByRole('heading', { name: copy.cancelConfirmation })).toBeInTheDocument();
		await userEvent.click(sheet.getByRole('button', { name: copy.cancelDismiss }));
	},
};

/**
 * On the standby list: their S number, which the worker reads out with their name, and no count of
 * who's ahead or "now calling" row. Standby promises nothing.
 */
export const StandbyWaiting: Story = {
	args: { visitStatus: 'waiting', standbyNumber: 4 },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const copy = translations.en.guestView.visitStatus;

		await expect(await canvas.findByText(copy.standby.waitingHeader)).toBeVisible();
		await expect(canvas.getByText('S4')).toBeVisible();
		await expect(canvas.queryByText(copy.waiting.nowCallingLabel)).toBeNull();
	},
};

/** Admitted from standby: come to the desk now. No warming board; the desk is a few steps away. */
export const StandbyCalled: Story = {
	args: { visitStatus: 'called', standbyNumber: 4, calledMinutesAgo: 12 },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const copy = translations.en.guestView.visitStatus;

		await expect(await canvas.findByText(copy.standby.calledHeader)).toBeVisible();
		await expect(canvas.getByText(copy.standby.calledDetails)).toBeVisible();
		await expect(canvas.queryByText(copy.called.headerLate)).toBeNull();
	},
};

/** Leaving standby asks in standby's own words: the guest gives up their place on the list. */
export const StandbyLeaving: Story = {
	args: { visitStatus: 'waiting', standbyNumber: 4 },
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const copy = translations.en.guestView.visitStatus;

		await userEvent.click(await canvas.findByRole('button', { name: copy.cancelAction }));

		const dialog = within(await within(document.body).findByRole('alertdialog'));

		await expect(dialog.getByText(copy.standby.cancelConfirmation)).toBeVisible();
	},
};
