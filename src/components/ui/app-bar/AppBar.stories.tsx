import { Auth0Context, initialContext } from '@auth0/auth0-react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { adminTranslations } from '../../../adminLocales';
import { authReturnUrl } from '../../../auth';
import { translations, type Locale } from '../../../locales';
import type { Permission } from '../../../services/permissions';
import { RootStoreProvider } from '../../../stores/react/store-context';
import { RootStore } from '../../../stores/root.store';
import { AppBar } from './AppBar';

const logout = fn().mockResolvedValue(undefined);

const meta = {
	title: 'Primitives/App Bar',
	component: AppBar,
	parameters: { shell: 'bare' },
	decorators: [
		(Story, context) => (
			<Auth0Context.Provider
				value={{
					...initialContext,
					isLoading: false,
					isAuthenticated: Boolean(context.parameters.signedIn),
					user: context.parameters.signedIn
						? {
								name: 'Staff Member',
								email: 'staff@thebaycompassion.org',
								picture: context.parameters.picture as string | undefined,
							}
						: undefined,
					logout,
				}}
			>
				<Story />
			</Auth0Context.Provider>
		),
	],
} satisfies Meta<typeof AppBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Guest: Story = {
	play: async ({ canvas, userEvent, globals }) => {
		const t = translations[globals.locale as Locale].appBar;
		const trigger = canvas.getByRole('button', { name: t.openMenu });

		await userEvent.click(trigger);
		const menu = within(await within(document.body).findByRole('menu'));

		await expect(menu.getByRole('menuitem', { name: t.website })).toHaveAttribute(
			'href',
			'https://thebaycompassion.org',
		);
		await expect(menu.getByRole('menuitem', { name: t.qrCode })).toHaveAttribute(
			'href',
			'/qr-code',
		);
		await expect(menu.getByRole('menuitem', { name: t.staffLogin })).toHaveAttribute(
			'href',
			'/admin',
		);
		await expect(menu.queryByRole('menuitem', { name: t.adminPanel })).not.toBeInTheDocument();
		await expect(menu.queryByRole('menuitem', { name: t.signOut })).not.toBeInTheDocument();
		await userEvent.keyboard('{Escape}');
		await expect(trigger).toHaveFocus();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	},
};

/**
 * Opened from the menu. Every device has its install ID to show; the guest token appears beside it
 * only once a guest has registered on the device, which this story does not arrange.
 */
export const DeviceDetails: Story = {
	play: async ({ canvas, userEvent, globals }) => {
		const t = translations[globals.locale as Locale].appBar;

		await userEvent.click(canvas.getByRole('button', { name: t.openMenu }));
		const menu = within(await within(document.body).findByRole('menu'));

		await userEvent.click(menu.getByRole('menuitem', { name: t.deviceDetails.title }));
		const dialog = within(await within(document.body).findByRole('dialog'));

		await expect(
			dialog.getByRole('region', { name: t.deviceDetails.installIdLabel }),
		).toBeVisible();
		await expect(dialog.getByRole('button', { name: t.deviceDetails.copyInstallId })).toBeVisible();
	},
};

/**
 * Opened from the menu. A choice applies at once, by writing `data-theme` on `<html>`; the story
 * picks Dark and then Light, leaving the page as it found it for the other stories beside it.
 */
export const Appearance: Story = {
	play: async ({ canvas, userEvent, globals }) => {
		const t = translations[globals.locale as Locale].appBar;

		await userEvent.click(canvas.getByRole('button', { name: t.openMenu }));
		const menu = within(await within(document.body).findByRole('menu'));

		await userEvent.click(menu.getByRole('menuitem', { name: t.colorMode.title }));
		const dialog = within(await within(document.body).findByRole('dialog'));

		await userEvent.click(dialog.getByRole('radio', { name: t.colorMode.dark }));
		await expect(dialog.getByRole('radio', { name: t.colorMode.dark })).toBeChecked();
		await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));

		await userEvent.click(dialog.getByRole('radio', { name: t.colorMode.light }));
		await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
	},
};

export const SignedIn: Story = {
	parameters: { signedIn: true, picture: '/bay-compassion-logo.png' },
	play: async ({ canvas, userEvent, globals }) => {
		const t = translations[globals.locale as Locale].appBar;

		logout.mockClear();

		await userEvent.click(canvas.getByRole('button', { name: t.accountMenu }));
		const menu = within(await within(document.body).findByRole('menu'));

		// The signed-in account is named here rather than on the admin page it used to head.
		// Waited for because the menu is still fading in when it first enters the document.
		await waitFor(() => expect(menu.getByText('staff@thebaycompassion.org')).toBeVisible());

		// The dashboard link no longer offers a sign-in to someone already signed in.
		await expect(menu.getByRole('menuitem', { name: t.adminPanel })).toHaveAttribute(
			'href',
			'/admin',
		);
		await expect(menu.queryByRole('menuitem', { name: t.staffLogin })).not.toBeInTheDocument();
		await userEvent.click(menu.getByRole('menuitem', { name: t.signOut }));

		await expect(logout).toHaveBeenCalledWith({ logoutParams: { returnTo: authReturnUrl } });
	},
};

/**
 * In the dashboard the menu drops the guest's introductions, carries the legal links the footer has
 * elsewhere, and offers a way back to the guest view.
 */
export const InDashboard: Story = {
	parameters: { signedIn: true, route: '/admin/queue' },
	play: async ({ canvas, userEvent, globals }) => {
		const copy = translations[globals.locale as Locale];

		await userEvent.click(canvas.getByRole('button', { name: copy.appBar.accountMenu }));
		const menu = within(await within(document.body).findByRole('menu'));

		await expect(menu.getByRole('menuitem', { name: copy.privacyPolicy })).toHaveAttribute(
			'href',
			'/privacy',
		);
		await expect(menu.getByRole('menuitem', { name: copy.termsAndConditions })).toHaveAttribute(
			'href',
			'/terms',
		);
		await expect(
			menu.getByRole('menuitem', { name: adminTranslations.en.backToGuestView }),
		).toHaveAttribute('href', '/');
		await expect(menu.queryByRole('menuitem', { name: copy.help.title })).not.toBeInTheDocument();
		await expect(
			menu.queryByRole('menuitem', { name: copy.appBar.adminPanel }),
		).not.toBeInTheDocument();
	},
};

export const SignedInWithoutPhoto: Story = {
	parameters: { signedIn: true },
};

/** The app bar with a store that has read these permissions, as a signed-in screen does. */
function WithPermissions({ permissions }: { permissions: Permission[] }) {
	const [store] = useState(() => {
		const root = new RootStore();

		root.setPermissionReader(() => Promise.resolve(permissions));
		void root.admin.loadPermissions();

		return root;
	});

	return (
		<RootStoreProvider store={store}>
			<AppBar />
		</RootStoreProvider>
	);
}

/**
 * The menu of a worker who runs the queue: the QR code entry opens a submenu with the market's poster, the premarket's,
 * and the current session's standby poster.
 */
export const WorkerQrCodes: Story = {
	parameters: { signedIn: true },
	render: () => <WithPermissions permissions={['run:queue']} />,
	play: async ({ canvas, userEvent, globals }) => {
		const t = translations[globals.locale as Locale].appBar;
		const posters = adminTranslations.en.qrPosters;

		await userEvent.click(canvas.getByRole('button', { name: t.accountMenu }));
		const page = within(document.body);

		await userEvent.click(await page.findByRole('menuitem', { name: posters.menu }));
		const submenu = within(await page.findByRole('menu', { name: posters.menu }));

		await expect(submenu.getByRole('menuitem', { name: posters.market })).toHaveAttribute(
			'href',
			'/qr-code',
		);
		await expect(submenu.getByRole('menuitem', { name: posters.premarket })).toHaveAttribute(
			'href',
			'/admin/premarket-code',
		);
		await expect(submenu.getByRole('menuitem', { name: posters.standby })).toHaveAttribute(
			'href',
			'/admin/standby-code',
		);
	},
};

/** An account that doesn't run the queue keeps the single market QR code item. */
export const SingleQrCode: Story = {
	parameters: { signedIn: true },
	render: () => <WithPermissions permissions={['print:name-tags']} />,
	play: async ({ canvas, userEvent, globals }) => {
		const t = translations[globals.locale as Locale].appBar;

		await userEvent.click(canvas.getByRole('button', { name: t.accountMenu }));
		const menu = within(await within(document.body).findByRole('menu'));

		await expect(menu.getByRole('menuitem', { name: t.qrCode })).toHaveAttribute(
			'href',
			'/qr-code',
		);
		await expect(
			menu.queryByRole('menuitem', { name: adminTranslations.en.qrPosters.menu }),
		).not.toBeInTheDocument();
	},
};
