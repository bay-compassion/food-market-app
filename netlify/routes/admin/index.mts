import { withAuth0, type AdminEnv } from '../../lib/http-auth.mjs';
import { createRouter } from '../../lib/http.mjs';
import { broadcastRoutes } from './broadcast.mjs';
import { demoRoutes } from './demo-data.mjs';
import { guestClaimRoutes } from './guest-claims.mjs';
import { guestDiagnosticRoutes } from './guest-diagnostics.mjs';
import { guestNoteRoutes } from './guest-notes.mjs';
import { guestRoutes } from './guests.mjs';
import { householdServiceRoutes } from './household-service.mjs';
import { kioskRoutes } from './kiosk.mjs';
import { adminMarketRoutes } from './market.mjs';
import { printJobRoutes } from './print-jobs.mjs';
import { queueRoutes } from './queue.mjs';
import { reportRoutes } from './reports.mjs';
import { adminScheduleRoutes } from './schedule.mjs';
import { sessionRoutes } from './sessions.mjs';
import { visitEventRoutes } from './visit-events.mjs';
import { workerRoutes } from './workers.mjs';

export const adminApi = createRouter<AdminEnv>();

// Keep this gate before every route so new admin endpoints are protected by default.
adminApi.use('*', withAuth0);
adminApi.route('/', adminMarketRoutes);
adminApi.route('/', guestRoutes);
adminApi.route('/', guestDiagnosticRoutes);
adminApi.route('/', guestNoteRoutes);
adminApi.route('/', householdServiceRoutes);
adminApi.route('/', guestClaimRoutes);
adminApi.route('/', queueRoutes);
adminApi.route('/', broadcastRoutes);
adminApi.route('/', reportRoutes);
adminApi.route('/', adminScheduleRoutes);
adminApi.route('/', sessionRoutes);
adminApi.route('/', demoRoutes);
adminApi.route('/', kioskRoutes);
adminApi.route('/', visitEventRoutes);
adminApi.route('/', printJobRoutes);
adminApi.route('/', workerRoutes);
