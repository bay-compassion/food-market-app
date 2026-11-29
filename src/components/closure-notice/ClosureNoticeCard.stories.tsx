import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { translations } from '../../locales';
import { ClosedSaturdaysAhead } from './closed-saturdays.fixture';
import { ClosureNoticeCard } from './ClosureNoticeCard';

/**
 * The home screen's notice of Saturdays ahead that the market is closed. It sits above the market
 * status, or under a guest's visit on market day, and links to the closure page.
 */
const meta = {
	title: 'Guest/Market Page/Closure Notice',
	component: ClosureNoticeCard,
	parameters: { shell: 'guest' },
	render: () => (
		<ClosedSaturdaysAhead>
			<ClosureNoticeCard />
		</ClosedSaturdaysAhead>
	),
} satisfies Meta<typeof ClosureNoticeCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ClosedSaturdays: Story = {
	play: async ({ canvas }) => {
		const copy = translations.en.closureNotice;

		await expect(canvas.getByRole('heading', { name: copy.heading })).toBeInTheDocument();
		await expect(canvas.getByText(copy.reasons.general.summary)).toBeInTheDocument();
		await expect(canvas.getByRole('link', { name: copy.moreInformation })).toHaveAttribute(
			'href',
			'/closed',
		);
	},
};

/** Farsi reads right to left and tells its dates in Persian digits. */
export const RightToLeft: Story = {
	globals: { locale: 'fa' },
	play: async ({ canvas }) => {
		const copy = translations.fa.closureNotice;

		await expect(canvas.getByRole('heading', { name: copy.heading })).toBeInTheDocument();
		await expect(canvas.getByRole('link', { name: copy.moreInformation })).toBeInTheDocument();
	},
};

/** With nothing closed before the next opening, the notice is not there at all. */
export const NothingClosed: Story = {
	render: () => <ClosureNoticeCard />,
	play: async ({ canvas }) => {
		await expect(canvas.queryByRole('heading')).not.toBeInTheDocument();
	},
};
