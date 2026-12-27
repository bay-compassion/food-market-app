import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../../adminLocales';
import { useRootStore } from '../../../stores/react/store-context';
import { DiagnosticList } from './DiagnosticList';
import { NoShowRow } from './NoShowRow';

/** Everyone who has missed two or more sessions they had a place in. */
export const NoShowsCheck = observer(function NoShowsCheck({
	onOpenGuest,
}: {
	onOpenGuest: (guestId: string) => void;
}) {
	const t = adminTranslations.en.guestDiagnostics;
	const store = useRootStore().admin.guestDiagnostics;

	return (
		<DiagnosticList
			label={t.checks['no-shows']}
			items={store.noShows}
			failed={store.hasFailed('no-shows')}
			onRetry={() => void store.load('no-shows')}
			empty={t.noNoShows}
		>
			{(person) => <NoShowRow key={person.guestId} person={person} onOpenGuest={onOpenGuest} />}
		</DiagnosticList>
	);
});
