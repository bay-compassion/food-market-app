import styled from '@emotion/styled';

import { adminTranslations } from '../../../adminLocales';
import { PhoneRegistrations } from '../../../models/phone-registrations';
import { formatUsPhone } from '../../../services/phoneFormat';
import { VisitStatusChip } from '../guest-profile/VisitStatusChip';
import { formatSessionDay } from './diagnostic-date';
import { DiagnosticRow } from './DiagnosticRow';
import { GuestLine, GuestLines } from './GuestLine';

const Session = styled.section`
	display: grid;
	gap: 4px;

	header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 12px;
		padding-bottom: 6px;
		border-bottom: 1px solid var(--color-divider);
		font-size: 13px;
		font-weight: 700;
	}
`;

function sharedFlag(sharedSessions: number): string | null {
	const t = adminTranslations.en.guestDiagnostics;

	if (sharedSessions === 0) {
		return null;
	}

	return sharedSessions === 1
		? t.sharedSessionOne
		: t.sharedSessions.replace('{count}', String(sharedSessions));
}

/** One phone number: how often and under how many names it registered, then each session's entries. */
export function PhoneNumberRow({
	phone,
	onOpenGuest,
}: {
	phone: PhoneRegistrations;
	onOpenGuest: (guestId: string) => void;
}) {
	const t = adminTranslations.en.guestDiagnostics;
	const { names, sessions, sharedSessions, registrationCount } = phone;

	return (
		<DiagnosticRow
			title={formatUsPhone(phone.phone)}
			flag={sharedFlag(sharedSessions.length)}
			details={[
				t.registrations.replace('{count}', String(registrationCount)),
				names.length === 1 ? names[0]! : t.names.replace('{count}', String(names.length)),
			]}
		>
			{sessions.map((session) => (
				<Session key={session.marketEventId}>
					<header>
						<span>{formatSessionDay(session.opensAt)}</span>
						{PhoneRegistrations.isShared(session) ? (
							<span className="flag">
								{t.sharedInSession.replace('{count}', String(session.registrations.length))}
							</span>
						) : null}
					</header>
					<GuestLines>
						{session.registrations.map((registration) => (
							<GuestLine
								key={registration.visitId}
								guest={registration}
								detail={registration.source === 'admin' ? t.addedByStaff : t.selfRegistered}
								onOpenGuest={onOpenGuest}
							>
								<VisitStatusChip status={registration.status} />
							</GuestLine>
						))}
					</GuestLines>
				</Session>
			))}
		</DiagnosticRow>
	);
}
