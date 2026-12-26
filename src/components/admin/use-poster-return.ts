import { useLocation, useNavigate } from 'react-router';

import { adminTranslations } from '../../adminLocales';
import { posterOriginFrom } from '../../services/qr-posters';

/**
 * Where a poster's Back button goes: the queue, for a worker who opened it from the line's menu, and
 * the Today screen otherwise, which `defaultLabel` names.
 */
export function usePosterReturn(defaultLabel: string): { label: string; goBack: () => void } {
	const navigate = useNavigate();
	const origin = posterOriginFrom(useLocation().state);

	return {
		label: origin ? adminTranslations.en.qrPosters.backToQueue : defaultLabel,
		goBack: () => void navigate(origin ?? '/admin/current-session'),
	};
}
