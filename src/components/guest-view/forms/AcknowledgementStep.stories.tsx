import type { Meta, StoryObj } from '@storybook/react-vite';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { expect } from 'storybook/test';

import { translations } from '../../../locales';
import { useRootStore } from '../../../stores/react/store-context';
import { RegistrationOpenState } from '../states/RegistrationOpenState';
import { AcknowledgementStep } from './AcknowledgementStep';

const strings = translations.en.guestView.forms.acknowledgement;

/**
 * The statement a guest accepts before entering the lottery or joining standby, once a year. It
 * stands in front of the form until they tap "I Understand"; the acknowledgement is sent with their
 * entry, so nothing is recorded unless the entry goes through. Each story's guest is new to the
 * phone, so the statement is due.
 */
const meta = {
	title: 'Guest/Registration/Before You Enter the Lottery',
	component: AcknowledgementStep,
	parameters: { shell: 'guest' },
} satisfies Meta<typeof AcknowledgementStep>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Ahead of the lottery form. */
export const Lottery: Story = {
	play: async ({ canvas }) => {
		await expect(canvas.getByRole('heading', { name: strings.heading })).toBeVisible();
		await expect(canvas.getByText(strings.confirmation)).toBeVisible();
		await expect(canvas.getByRole('button', { name: strings.confirm })).toBeVisible();
	},
};

/** Ahead of the standby form, where the guest's ticket already holds their place. */
export const Standby: Story = {
	args: { heading: translations.en.standby.acknowledgementHeading },
	play: async ({ canvas }) => {
		await expect(
			canvas.getByRole('heading', { name: translations.en.standby.acknowledgementHeading }),
		).toBeVisible();
	},
};

/** The server refused "Join" for want of an acknowledgement, so the statement is asked again. */
const AskedAgainStep = observer(function AskedAgainStep() {
	const { registration } = useRootStore();

	useState(() => registration.acknowledgement.askAgain());

	return <AcknowledgementStep />;
});

export const AskedAgain: Story = {
	render: () => <AskedAgainStep />,
	play: async ({ canvas }) => {
		await expect(canvas.getByRole('alert')).toHaveTextContent(strings.askedAgain);
		await expect(canvas.getByRole('heading', { name: strings.heading })).toHaveFocus();
	},
};

/** Tapping "I Understand" opens the lottery form in its place. */
export const ThenTheForm: Story = {
	render: () => <RegistrationOpenState />,
	play: async ({ canvas, userEvent }) => {
		await userEvent.click(canvas.getByRole('button', { name: strings.confirm }));

		await expect(canvas.queryByRole('heading', { name: strings.heading })).not.toBeInTheDocument();
		await expect(
			await canvas.findByRole('button', { name: translations.en.submit }),
		).toBeInTheDocument();
	},
};
