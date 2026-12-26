/**
 * The QR code posters only signed-in workers show or print: the premarket's, the same every week,
 * and standby's, one per session. Both sit under `/admin` so only a signed-in worker reaches them, and
 * `App` hides the bar there when printing, as on `/qr-code`. See `docs/standby.md`.
 */
export const standbyPosterPath = '/admin/standby-code';

/**
 * Who may open the posters, and see them in the app bar: anyone running the queue, since they show
 * the codes to guests and volunteers at the desk.
 */
export const posterPermission = 'run:queue';

/** The screens the queue's menu opens a poster from, which its Back button returns to. */
export type PosterOrigin = '/queue' | '/admin/queue';

/** Reads the screen a poster was opened from out of a route's untyped location state. */
export function posterOriginFrom(state: unknown): PosterOrigin | null {
	if (typeof state !== 'object' || state === null || !('posterOrigin' in state)) {
		return null;
	}

	const { posterOrigin } = state;

	return posterOrigin === '/queue' || posterOrigin === '/admin/queue' ? posterOrigin : null;
}

/** Reads the current session's standby code, or `null` when there is none to show. Throws on failure. */
export async function fetchStandbyCode(headers: HeadersInit): Promise<string | null> {
	const response = await fetch('/api/admin/standby-code', { headers });

	if (!response.ok) {
		throw new Error(`The standby code couldn’t be read (${response.status}).`);
	}

	return ((await response.json()) as { code: string | null }).code;
}
