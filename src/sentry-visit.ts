import * as Sentry from '@sentry/react';

/**
 * Something that happened to the visit token this phone holds — the only record of a guest's
 * number on their phone, which the server cannot hand out again once registration closes.
 *
 * - `dropped` — the phone threw its token away. `cause` says why: the server no longer
 *   recognized it (`not_recognized`, a 401), its session ended (`session_ended`, a 410), the
 *   market moved on to a new session (`new_session`), or a worker's claim code replaced it
 *   (`claimed`).
 * - `lookup_failed` — a status check got an answer that was neither the visit nor a 401/410, and
 *   the token was kept. Before this was told apart from expiry, every one of these lost a number.
 */
export type VisitTokenEvent =
	| {
			kind: 'dropped';
			cause: 'not_recognized' | 'session_ended' | 'new_session' | 'claimed';
			visitStatus: string | null;
	  }
	| { kind: 'lookup_failed'; httpStatus: number };

/**
 * Sends a visit token event to Sentry, tagged so it can be counted by cause and by device. The
 * event carries the install ID and the browser and OS like every other browser event (see
 * `docs/observability.md`), and never the token itself.
 *
 * A drop nobody expects — `not_recognized`, `claimed` — is a warning; the others are routine and
 * reported as info, so a market's worth of them can still be counted.
 */
export function reportVisitTokenEvent(event: VisitTokenEvent): void {
	if (event.kind === 'lookup_failed') {
		Sentry.captureMessage('visit_token.lookup_failed', {
			level: 'warning',
			tags: { visit_token_event: event.kind, http_status: String(event.httpStatus) },
		});

		return;
	}

	Sentry.captureMessage('visit_token.dropped', {
		level: event.cause === 'not_recognized' || event.cause === 'claimed' ? 'warning' : 'info',
		tags: {
			visit_token_event: event.kind,
			visit_token_cause: event.cause,
			visit_status: event.visitStatus ?? 'unknown',
		},
	});
}
