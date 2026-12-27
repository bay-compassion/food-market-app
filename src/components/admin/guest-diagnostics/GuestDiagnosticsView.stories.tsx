import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { adminTranslations } from '../../../adminLocales';
import type { NoShowRecord } from '../../../models/no-show-history';
import type { PhoneNumberRecord, PhoneRegistration } from '../../../models/phone-registrations';
import type { SharedDeviceRecord } from '../../../models/shared-device';
import type { AdminApi } from '../../../services/admin-api';
import type { GuestDiagnostic } from '../../../services/guest-diagnostics';
import { RootStoreProvider } from '../../../stores/react/store-context';
import { RootStore } from '../../../stores/root.store';
import { GuestDiagnosticsView } from './GuestDiagnosticsView';

const t = adminTranslations.en.guestDiagnostics;

/**
 * Checks across every session for something one guest's record would not show: phone numbers used
 * for several registrations, phones that hold several guests' records, and people who keep missing the place they were given. The names are
 * invented.
 */

function registration(overrides: Partial<PhoneRegistration>): PhoneRegistration {
	return {
		visitId: 'visit',
		guestId: 'guest-maria',
		firstName: 'Maria',
		lastName: 'Lopez',
		marketEventId: 'nov-21',
		sessionOpensAt: '2026-11-21T17:00:00.000Z',
		status: 'served',
		source: 'self',
		createdAt: '2026-11-21T17:02:00.000Z',
		...overrides,
	};
}

const phoneNumbers: PhoneNumberRecord[] = [
	{
		phone: '+14155550142',
		registrations: [
			registration({
				visitId: 'ana',
				guestId: 'guest-ana',
				firstName: 'Ana',
				status: 'not_placed',
				createdAt: '2026-11-21T17:04:00.000Z',
			}),
			registration({ visitId: 'maria' }),
			registration({
				visitId: 'maria-earlier',
				marketEventId: 'nov-14',
				sessionOpensAt: '2026-11-14T17:00:00.000Z',
				createdAt: '2026-11-14T17:01:00.000Z',
				source: 'admin',
			}),
		],
	},
	{
		phone: '+16505550108',
		registrations: ['nov-21', 'nov-14'].map((session) =>
			registration({
				visitId: `li-${session}`,
				guestId: 'guest-li',
				firstName: 'Li',
				lastName: 'Chen',
				marketEventId: session,
				sessionOpensAt: `2026-11-${session.slice(4)}T17:00:00.000Z`,
			}),
		),
	},
];

const noShows: NoShowRecord[] = [
	{
		guestId: 'guest-omar',
		firstName: 'Omar',
		lastName: 'Haddad',
		phone: '(510) 555-0117',
		expectedCount: 4,
		missed: [
			{
				marketEventId: 'nov-21',
				sessionOpensAt: '2026-11-21T17:00:00.000Z',
				markedBy: 'close',
				guestId: 'guest-omar',
			},
			{
				marketEventId: 'nov-07',
				sessionOpensAt: '2026-11-07T17:00:00.000Z',
				markedBy: 'staff',
				guestId: 'guest-omar',
			},
		],
	},
];

const sharedDevices: SharedDeviceRecord[] = [
	{
		installId: '3f2b8c1e-6d4a-4b7f-9a20-5c1d7e8f9a0b',
		held: [
			{
				guestId: 'guest-rosa',
				firstName: 'Rosa',
				lastName: 'Diaz',
				phone: '+14155550177',
				firstSource: 'registration',
				firstSeenAt: '2026-11-21T17:03:00.000Z',
				lastSeenAt: '2026-11-21T17:03:00.000Z',
				userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)',
			},
			{
				guestId: 'guest-priya',
				firstName: 'Priya',
				lastName: 'Shah',
				phone: '+15105550133',
				firstSource: 'claim',
				firstSeenAt: '2026-11-07T16:20:00.000Z',
				lastSeenAt: '2026-11-14T16:20:00.000Z',
				userAgent: null,
			},
		],
	},
];

type ViewArgs = {
	diagnostic: GuestDiagnostic;
	phoneNumbers: PhoneNumberRecord[];
	noShows: NoShowRecord[];
	loadFails: boolean;
	onOpenGuest: (guestId: string) => void;
};

function View({ diagnostic, phoneNumbers, noShows, loadFails, onOpenGuest }: ViewArgs) {
	const [selected, setSelected] = useState(diagnostic);
	const [store] = useState(() => {
		const answer = async <T,>(value: T) => {
			if (loadFails) {
				throw new Error('network');
			}

			return value;
		};

		return new RootStore({
			admin: {
				api: {
					listPhoneNumbers: () => answer(phoneNumbers),
					listSharedDevices: () => answer(sharedDevices),
					listFrequentNoShows: () => answer(noShows),
				} as unknown as AdminApi,
			},
		});
	});

	return (
		<RootStoreProvider store={store}>
			<GuestDiagnosticsView
				diagnostic={selected}
				onSelect={setSelected}
				onOpenGuest={onOpenGuest}
			/>
		</RootStoreProvider>
	);
}

const meta = {
	title: 'Admin/Guest Diagnostics',
	component: View,
	parameters: { shell: 'admin' },
	args: {
		diagnostic: 'phone-numbers',
		phoneNumbers,
		noShows,
		loadFails: false,
		onOpenGuest: fn(),
	},
} satisfies Meta<typeof View>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Opens on the numbers that entered several guests in one session, each with its registrations. */
export const PhoneNumbers: Story = {
	play: async ({ canvas, args }) => {
		const list = within(await canvas.findByRole('list', { name: t.checks['phone-numbers'] }));

		// Li's number came back week after week for one guest, which is nothing to look into.
		await expect(list.queryByText('(650) 555-0108')).not.toBeInTheDocument();
		await userEvent.click(list.getByRole('button', { name: /\(415\) 555-0142/ }));
		await userEvent.click(
			list.getByRole('button', { name: t.openGuestNamed.replace('{name}', 'Ana Lopez') }),
		);
		await expect(args.onOpenGuest).toHaveBeenCalledWith('guest-ana');
	},
};

/** A search looks through every number, whichever filter is on, by its digits or a name. */
export const Searching: Story = {
	play: async ({ canvas }) => {
		await canvas.findByRole('list', { name: t.checks['phone-numbers'] });
		await userEvent.type(canvas.getByRole('searchbox', { name: t.searchPhones }), 'chen');
		await expect(await canvas.findByText('(650) 555-0108')).toBeVisible();
		await expect(canvas.queryByText('(415) 555-0142')).not.toBeInTheDocument();
	},
};

/** A phone that holds two people's records, with different numbers: likely someone helping. */
export const SharedPhones: Story = {
	args: { diagnostic: 'shared-phones' },
	play: async ({ canvas, args }) => {
		await userEvent.click(await canvas.findByRole('button', { name: /Rosa Diaz, Priya Shah/ }));
		await expect(canvas.getByText(t.differentPhoneNumbers.replace('{count}', '2'))).toBeVisible();
		// When the phone got the record, not when it was last used.
		await expect(canvas.getByText(/Scanned a QR code · Nov 7/)).toBeVisible();
		await userEvent.click(
			canvas.getByRole('button', { name: t.openGuestNamed.replace('{name}', 'Priya Shah') }),
		);
		await expect(args.onOpenGuest).toHaveBeenCalledWith('guest-priya');
	},
};

/** Who keeps missing their place, and which of those no-shows nobody marked by hand. */
export const FrequentNoShows: Story = {
	args: { diagnostic: 'no-shows' },
	play: async ({ canvas }) => {
		await userEvent.click(await canvas.findByRole('button', { name: /Omar Haddad/ }));
		await expect(canvas.getByText(t.markedBy.close)).toBeVisible();
		await expect(canvas.getByText(t.markedBy.staff)).toBeVisible();
	},
};

export const NothingFound: Story = {
	args: { diagnostic: 'no-shows', noShows: [] },
	play: async ({ canvas }) => {
		await expect(await canvas.findByText(t.noNoShows)).toBeVisible();
	},
};

export const LoadFailed: Story = {
	args: { loadFails: true },
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole('button', { name: t.retry })).toBeVisible();
	},
};
