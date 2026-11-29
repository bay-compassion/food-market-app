import { type ReactNode, useState } from 'react';

import { SessionStatusEnum } from '../../services/sessionStateMachine';
import { RootStoreProvider, useRootStore } from '../../stores/react/store-context';
import { RootStore } from '../../stores/root.store';

const dayMs = 86_400_000;

/** The calendar date `days` from now, as the server reports a closure's local date. */
function dateIn(days: number): string {
	return new Date(Date.now() + days * dayMs).toISOString().slice(0, 10);
}

/**
 * A store whose next two weeks are closed and whose next registration is three weeks out — the
 * December closures as a guest meets them. It takes the toolbar's language from the story's own
 * store, which it replaces.
 */
export function ClosedSaturdaysAhead({ children }: { children: ReactNode }) {
	const { translations } = useRootStore();
	const [store] = useState(() => {
		const seeded = new RootStore();
		const opensAt = new Date(Date.now() + 21 * dayMs).toISOString();
		const closesAt = new Date(Date.now() + 21 * dayMs + 15 * 60_000).toISOString();

		seeded.translations.setLanguage(translations.locale);
		seeded.session.applyServerState({
			event: {
				id: 'closed-story',
				status: SessionStatusEnum.SCHEDULED,
				capacity: 100,
				registrationOpensAt: opensAt,
				registrationClosesAt: closesAt,
			},
			nextRegistration: {
				registrationOpensAt: opensAt,
				registrationClosesAt: closesAt,
				timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
			},
			// The two weeks before the next opening, so the days line up with it.
			closures: [
				{ date: dateIn(7), reason: 'general' },
				{ date: dateIn(14), reason: 'general' },
			],
			questions: [],
			counts: {},
		});

		return seeded;
	});

	return <RootStoreProvider store={store}>{children}</RootStoreProvider>;
}
