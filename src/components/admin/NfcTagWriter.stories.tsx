import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';

import { adminTranslations } from '../../adminLocales';
import type { NfcTagWriter as Writer } from '../../stores/nfc-tag.store';
import { RootStoreProvider } from '../../stores/react/store-context';
import { RootStore } from '../../stores/root.store';
import { NotificationToasts } from '../ui/NotificationToasts';
import { NfcTagWriter } from './NfcTagWriter';

const t = adminTranslations.en;

type Tag = 'written' | 'never-touched' | 'moved-away' | 'unsupported';

const writers: Record<Tag, Writer | null> = {
	written: { write: () => Promise.resolve() },
	'never-touched': {
		write: (_message, { signal }) =>
			new Promise((_resolve, reject) => {
				signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
			}),
	},
	'moved-away': { write: () => Promise.reject(new DOMException('', 'NetworkError')) },
	unsupported: null,
};

function Fixture({ tag }: { tag: Tag }) {
	const [store] = useState(() => new RootStore({ admin: { nfcTagWriter: writers[tag] } }));

	return (
		<RootStoreProvider store={store}>
			<NfcTagWriter />
			<NotificationToasts />
		</RootStoreProvider>
	);
}

const meta = {
	title: 'Admin/Dev Mode/NFC Tag Writer',
	component: Fixture,
	parameters: { shell: 'admin' },
	args: { tag: 'written' },
} satisfies Meta<typeof Fixture>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Written: Story = {
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole('button', { name: t.nfcTag.write }));
		await expect(await within(document.body).findByText(t.nfcTag.written)).toBeVisible();
	},
};

export const WaitingForTag: Story = {
	args: { tag: 'never-touched' },
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole('button', { name: t.nfcTag.write }));
		await expect(canvas.getByRole('status')).toHaveTextContent(t.nfcTag.waiting);
		await expect(canvas.getByRole('button', { name: t.cancel })).toBeEnabled();
	},
};

export const TagMovedAway: Story = {
	args: { tag: 'moved-away' },
	play: async ({ canvas }) => {
		await userEvent.click(canvas.getByRole('button', { name: t.nfcTag.write }));
		await expect(await within(document.body).findByText(t.nfcTag.failed)).toBeVisible();
	},
};

export const InvalidLink: Story = {
	play: async ({ canvas }) => {
		const link = canvas.getByLabelText(t.nfcTag.link);

		await userEvent.clear(link);
		await userEvent.type(link, 'thebaycompassion.org');
		await expect(canvas.getByText(t.nfcTag.invalidLink)).toBeVisible();
		await expect(canvas.getByRole('button', { name: t.nfcTag.write })).toBeDisabled();
	},
};

export const UnsupportedBrowser: Story = {
	args: { tag: 'unsupported' },
	play: async ({ canvas }) => {
		await expect(canvas.getByText(t.nfcTag.unsupported)).toBeVisible();
	},
};
