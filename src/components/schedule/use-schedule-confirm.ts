import { useCallback } from 'react';

import { adminTranslations } from '../../adminLocales';
import { useRootStore } from '../../stores/react/store-context';

/** Asks the worker to confirm a schedule change in the shared confirmation sheet. */
export function useScheduleConfirm() {
	const { confirmation } = useRootStore();

	return useCallback(
		(question: string, details?: string, destructive = false) => {
			const t = adminTranslations.en;

			return confirmation.ask({
				question,
				details: details ? [details] : undefined,
				confirmLabel: t.confirmContinue,
				dismissLabel: t.cancel,
				destructive,
			});
		},
		[confirmation],
	);
}
