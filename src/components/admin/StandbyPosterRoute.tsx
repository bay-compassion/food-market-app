import { fetchStandbyCode } from '../../services/qr-posters';
import { useRootStore } from '../../stores/react/store-context';
import { StandbyPosterStore } from '../../stores/standby-poster.store';
import { PosterGate } from './PosterGate';
import { StandbyPosterPage } from './StandbyPoster';

/** The `standbyPosterPath` route: for anyone running the queue, in its own lazily loaded module. */
export function StandbyPosterRoute() {
	const root = useRootStore();

	return (
		<PosterGate>
			<StandbyPosterPage
				createStore={() =>
					new StandbyPosterStore(async () => fetchStandbyCode(await root.requestHeaders()))
				}
			/>
		</PosterGate>
	);
}
