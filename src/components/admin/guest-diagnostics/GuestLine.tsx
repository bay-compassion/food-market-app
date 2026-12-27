import styled from '@emotion/styled';
import { Button } from '@mui/material';
import type { ReactNode } from 'react';

import { adminTranslations } from '../../../adminLocales';

export const GuestLines = styled.ul`
	display: grid;
	margin: 0;
	padding: 0;
	list-style: none;

	li {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 52px;
	}

	.who {
		display: grid;
		flex: 1;
		min-width: 0;
		font-size: 14px;
		overflow-wrap: anywhere;
	}
`;

export type GuestLineProps = {
	guest: { guestId: string; firstName: string; lastName: string };
	detail: string;
	/** Shown before the button, such as a visit's status. */
	children?: ReactNode;
	onOpenGuest: (guestId: string) => void;
};

/** One guest behind a finding, inside `GuestLines`: who, what they did, and the way to their profile. */
export function GuestLine({ guest, detail, children, onOpenGuest }: GuestLineProps) {
	const t = adminTranslations.en.guestDiagnostics;
	const name = `${guest.firstName} ${guest.lastName}`.trim();

	return (
		<li>
			<span className="who">
				{name}
				<span className="detail">{detail}</span>
			</span>
			{children}
			<Button
				size="small"
				variant="outlined"
				aria-label={t.openGuestNamed.replace('{name}', name)}
				onClick={() => onOpenGuest(guest.guestId)}
			>
				{t.openGuest}
			</Button>
		</li>
	);
}
