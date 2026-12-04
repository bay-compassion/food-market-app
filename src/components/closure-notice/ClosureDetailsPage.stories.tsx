import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { translations } from '../../locales';
import { ClosedSaturdaysAhead } from './closed-saturdays.fixture';
import { ClosureDetailsPage } from './ClosureDetailsPage';
import { foodBankFinderUrl } from './other-food-markets';

/**
 * The `/closed` page the home screen's notice links to: the closed days, why, when registration
 * opens next, and other places to get food: the food bank's finder and phone line, then nearby
 * places by city.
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

		const days = canvas.getByRole('region', { name: copy.daysHeading });

		await expect(within(days).getAllByRole('listitem')).toHaveLength(2);

		await expect(canvas.getByText(copy.reasons.general.details[0]!)).toBeInTheDocument();
		await expect(
			canvas.getByText(translations.en.guestView.notOpenState.nextLabel),
		).toBeInTheDocument();
		await expect(canvas.getByRole('link', { name: copy.finderLink })).toHaveAttribute(
			'href',
			foodBankFinderUrl,
		);
		await expect(canvas.getByRole('heading', { level: 3, name: 'Bay Point' })).toBeInTheDocument();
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
