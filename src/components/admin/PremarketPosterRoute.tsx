import { PosterGate } from './PosterGate';
import { PremarketPoster } from './PremarketPoster';

/**
 * The `premarketPosterPath` route, in its own module so the router loads it — and the Auth0
 * redirect in front of it — only when a worker opens it. For anyone running the queue, like the
 * standby poster.
 */
export function PremarketPosterRoute() {
	return (
		<PosterGate>
			<PremarketPoster />
		</PosterGate>
	);
}
