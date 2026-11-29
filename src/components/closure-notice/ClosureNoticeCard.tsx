import styled from '@emotion/styled';
import Button from '@mui/material/Button';
import { observer } from 'mobx-react-lite';
import { Link } from 'react-router';

import { useRootStore } from '../../stores/react/store-context';
import { useTranslation } from '../../stores/react/use-translation';
import {
	GuestStatusPanel,
	StatusActions,
	StatusBody,
} from '../guest-view/status-card/GuestStatusPanel';
import { StatusFact } from '../guest-view/status-card/StatusFact';
import { EventIcon } from '../ui/icons/EventIcon';
import { closureDetailsPath } from './closure-details-path';

/**
 * Outlined, since its ground is the page's own. Its margins collapse into the identity card's above
 * and the visit card's when it sits below one, so it is spaced the same in either place.
 */
const Notice = styled(GuestStatusPanel)`
	margin-block: 16px;
	border: 2px solid var(--color-error);
`;

/** Red to match the notice: the theme's buttons are brand-coloured, and it has no error palette. */
const MoreInformation = styled(Button)`
	border-color: var(--color-error);
	color: var(--color-error);

	&:hover {
		border-color: var(--color-error);
		/* Safari before 16.2 has no color-mix, and keeps the plain ground. */
		background: transparent;
		background: color-mix(in srgb, var(--color-error) 8%, transparent);
	}
` as typeof Button;

/**
 * The home screen's notice of the Saturdays ahead that the market is closed: which days, the one
 * line its reason gives, and a link to the page that says more. Nothing at all when none are.
 */
export const ClosureNoticeCard = observer(function ClosureNoticeCard() {
	const { session, translations } = useRootStore();
	const copy = useTranslation().closureNotice;
	const notice = session.closureNotice;

	if (!notice.reason) {
		return null;
	}

	return (
		<Notice tone="alert" icon={<EventIcon />} heading={copy.heading} className="closure-notice">
			<StatusFact label={copy.daysHeading} value={notice.daysPhrase(translations.locale)} compact />
			<StatusBody>{copy.reasons[notice.reason].summary}</StatusBody>
			<StatusActions>
				<MoreInformation component={Link} to={closureDetailsPath} variant="outlined" size="large">
					{copy.moreInformation}
				</MoreInformation>
			</StatusActions>
		</Notice>
	);
});
