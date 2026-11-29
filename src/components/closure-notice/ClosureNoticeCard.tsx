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
		<GuestStatusPanel
			tone="warning"
			icon={<EventIcon />}
			heading={copy.heading}
			className="closure-notice"
		>
			<StatusFact label={copy.daysHeading} value={notice.daysPhrase(translations.locale)} compact />
			<StatusBody>{copy.reasons[notice.reason].summary}</StatusBody>
			<StatusActions>
				<Button component={Link} to={closureDetailsPath} variant="outlined" size="large">
					{copy.moreInformation}
				</Button>
			</StatusActions>
		</GuestStatusPanel>
	);
});
