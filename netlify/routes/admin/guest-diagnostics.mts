import { db } from '../../../db/index.mjs';
import { withPermission, type AdminEnv } from '../../lib/http-auth.mjs';
import { createRouter, methodNotAllowed, routeHandler } from '../../lib/http.mjs';
import { tracedQuery } from '../../lib/sentry.mjs';
import { GuestDiagnosticsReader } from '../../services/guest-diagnostics.mjs';

/**
 * The checks behind the Guest Diagnostics screen. Each names guests across sessions, as the guest
 * database does, so each takes the same permission.
 */
export const guestDiagnosticRoutes = createRouter<AdminEnv>();

guestDiagnosticRoutes.get(
	'/guest-diagnostics/phone-numbers',
	withPermission('read:guest-profiles'),
	async () =>
		Response.json(
			await tracedQuery('guest_diagnostics.phone_numbers', () =>
				new GuestDiagnosticsReader(db).phoneNumbers(),
			),
		),
);
guestDiagnosticRoutes.all('/guest-diagnostics/phone-numbers', methodNotAllowed);
guestDiagnosticRoutes.get(
	'/guest-diagnostics/shared-phones',
	withPermission('read:guest-profiles'),
	async () =>
		Response.json(
			await tracedQuery('guest_diagnostics.shared_phones', () =>
				new GuestDiagnosticsReader(db).sharedDevices(),
			),
		),
);
guestDiagnosticRoutes.all('/guest-diagnostics/shared-phones', methodNotAllowed);
guestDiagnosticRoutes.get(
	'/guest-diagnostics/no-shows',
	withPermission('read:guest-profiles'),
	async () =>
		Response.json(
			await tracedQuery('guest_diagnostics.no_shows', () =>
				new GuestDiagnosticsReader(db).noShows(),
			),
		),
);
guestDiagnosticRoutes.all('/guest-diagnostics/no-shows', methodNotAllowed);

export default routeHandler(createRouter<AdminEnv>().route('/api/admin', guestDiagnosticRoutes));
