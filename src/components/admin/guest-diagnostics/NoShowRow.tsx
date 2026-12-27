import styled from '@emotion/styled';
import { Button } from '@mui/material';

import { adminTranslations } from '../../../adminLocales';
import type { NoShowRecord } from '../../../models/no-show-history';
import { formatSessionDay } from './diagnostic-date';
import { DiagnosticRow } from './DiagnosticRow';

const Missed = styled.ul`
	display: grid;
	gap: 10px;
	margin: 0;
	padding: 0;
	list-style: none;

	li {
		display: grid;
		gap: 2px;
		font-size: 14px;
	}
`;

function markedAtCloseFlag(count: number): string | null {
	const t = adminTranslations.en.guestDiagnostics;

	if (count === 0) {
		return null;
	}

	return count === 1 ? t.markedAtCloseOne : t.markedAtCloseCount.replace('{count}', String(count));
}

/** One person: how many of their sessions they missed, then each one and who marked it. */
export function NoShowRow({
	person,
	onOpenGuest,
}: {
	person: NoShowRecord;
	onOpenGuest: (guestId: string) => void;
}) {
	const t = adminTranslations.en.guestDiagnostics;
	const name = `${person.firstName} ${person.lastName}`.trim();
	const atClose = person.missed.filter(({ markedBy }) => markedBy === 'close').length;

	return (
		<DiagnosticRow
			title={name}
			flag={markedAtCloseFlag(atClose)}
			details={[
				t.missedOf
					.replace('{missed}', String(person.missed.length))
					.replace('{expected}', String(person.expectedCount)),
				person.phone,
			]}
		>
			<Missed>
				{person.missed.map((session) => (
					<li key={session.marketEventId}>
						<strong>{formatSessionDay(session.sessionOpensAt)}</strong>
						<span className="detail">{t.markedBy[session.markedBy]}</span>
					</li>
				))}
			</Missed>
			<div>
				<Button
					type="button"
					size="small"
					variant="outlined"
					onClick={() => onOpenGuest(person.guestId)}
				>
					{t.openGuestNamed.replace('{name}', name)}
				</Button>
			</div>
		</DiagnosticRow>
	);
}
