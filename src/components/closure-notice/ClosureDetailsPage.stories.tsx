import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';

import { translations } from '../../locales';
import { ClosedSaturdaysAhead } from './closed-saturdays.fixture';
import { ClosureDetailsPage } from './ClosureDetailsPage';

/**
 * The `/closed` page the home screen's notice links to: the closed days, why, when registration
 * opens next, and — once the market publishes them — other places to get food.
 */
const meta = {
	title: 'Guest/Other Pages/Closure Details',
	component: ClosureDetailsPage,
	parameters: { shell: 'guest' },
	render: () => (
		<ClosedSaturdaysAhead>
			<ClosureDetailsPage />
		</ClosedSaturdaysAhead>
	),
} satisfies Meta<typeof ClosureDetailsPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ClosureDetails: Story = {
	play: async ({ canvas }) => {
		const copy = translations.en.closureNotice;

		await expect(
			canvas.getByRole('heading', { level: 1, name: copy.pageTitle }),
		).toBeInTheDocument();
		await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
		await expect(canvas.getByText(copy.reasons.general.details[0]!)).toBeInTheDocument();
		await expect(
			canvas.getByText(translations.en.guestView.notOpenState.nextLabel),
		).toBeInTheDocument();
	},
};

/** Arabic reads right to left. */
export const RightToLeft: Story = {
	globals: { locale: 'ar' },
	play: async ({ canvas }) => {
		const copy = translations.ar.closureNotice;

		await expect(
			canvas.getByRole('heading', { level: 1, name: copy.pageTitle }),
		).toBeInTheDocument();
	},
};
