import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../../adminLocales';
import { languages } from '../../../locales';
import type { Acknowledgement } from '../../../models/acknowledgement';
import type { GuestProfile, GuestProfileAcknowledgement } from '../../../models/guest-profile';
import { ProfileCard } from './ProfileCard';

const Standing = styled.p`
	margin: 0;
	font-size: 15px;
	font-weight: 700;

	&[data-standing='current'] {
		color: var(--color-success);
	}

	&[data-standing='expired'],
	&[data-standing='outdated'],
	&[data-standing='never'] {
		color: var(--color-warning);
	}
`;

const History = styled.ul`
	display: grid;
	gap: 10px;
	margin: 0;
	padding: 0;
	list-style: none;

	li {
		display: grid;
		gap: 2px;
	}

	time {
		font-size: 15px;
		font-weight: 700;
	}

	span {
		color: var(--color-text-muted);
		font-size: 13px;
	}
`;

const dayFormat: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
const momentFormat: Intl.DateTimeFormatOptions = {
	...dayFormat,
	hour: 'numeric',
	minute: '2-digit',
};

/** Where the guest stands now, from their latest acknowledgement. */
function standingLine(latest: Acknowledgement | null, now: Date): { key: string; text: string } {
	const t = adminTranslations.en.guestProfile;

	if (!latest) {
		return { key: 'never', text: t.acknowledgementNever };
	}

	const standing = latest.standingAt(now);
	const date = latest.expiresAt.toLocaleDateString('en-US', dayFormat);

	switch (standing) {
		case 'current':
			return { key: standing, text: t.acknowledgementCurrent.replace('{date}', date) };
		case 'expired':
			return { key: standing, text: t.acknowledgementExpired.replace('{date}', date) };
		case 'outdated':
			return { key: standing, text: t.acknowledgementOutdated };
	}
}

function detailLine({ acknowledgement, locale }: GuestProfileAcknowledgement): string {
	const t = adminTranslations.en.guestProfile;
	const statements: Record<string, string> = t.acknowledgementStatements;
	const statement = statements[acknowledgement.statement] ?? acknowledgement.statement;
	const language = languages.find(({ code }) => code === locale)?.englishLabel ?? locale;

	return t.acknowledgementDetail
		.replace('{statement}', statement)
		.replace('{version}', String(acknowledgement.version))
		.replace('{language}', language);
}

/**
 * Every time the guest accepted the statement asked before a lottery or standby entry, newest
 * first, under whether their latest one still stands.
 */
export const AcknowledgementsCard = observer(function AcknowledgementsCard({
	profile,
	now = new Date(),
}: {
	profile: GuestProfile;
	/** For a story to fix the date the standing is read at. */
	now?: Date;
}) {
	const t = adminTranslations.en.guestProfile;
	const standing = standingLine(profile.latestAcknowledgement, now);

	return (
		<ProfileCard aria-labelledby="guest-profile-acknowledgements">
			<header>
				<h3 id="guest-profile-acknowledgements">{t.acknowledgementsTitle}</h3>
			</header>
			<p className="subtle">{t.acknowledgementsHelp}</p>
			<Standing data-standing={standing.key}>{standing.text}</Standing>
			{profile.acknowledgements.length > 0 ? (
				<History>
					{profile.acknowledgements.map((entry) => (
						<li key={entry.acknowledgement.acknowledgedAt.toISOString()}>
							<time dateTime={entry.acknowledgement.acknowledgedAt.toISOString()}>
								{entry.acknowledgement.acknowledgedAt.toLocaleString('en-US', momentFormat)}
							</time>
							<span>{detailLine(entry)}</span>
						</li>
					))}
				</History>
			) : null}
		</ProfileCard>
	);
});
