import { afterEach, describe, expect, it, vi } from 'vitest';

import { db, queueResult, resetDbStub } from '../dbStub.mjs';

vi.mock('../../../db/index.mjs', () => ({ db }));
vi.mock('../../lib/auth.mjs', () => ({ requirePermission: vi.fn() }));

import { requirePermission } from '../../lib/auth.mjs';
import broadcastHandler from '../../routes/admin/broadcast.mjs';
import guestClaimsHandler from '../../routes/admin/guest-claims.mjs';
import guestDiagnosticsHandler from '../../routes/admin/guest-diagnostics.mjs';
import guestNotesHandler from '../../routes/admin/guest-notes.mjs';
import guestsHandler from '../../routes/admin/guests.mjs';
import kioskHandler from '../../routes/admin/kiosk.mjs';
import marketHandler from '../../routes/admin/market.mjs';
import printJobsHandler from '../../routes/admin/print-jobs.mjs';
import queueHandler from '../../routes/admin/queue.mjs';
import reportsHandler from '../../routes/admin/reports.mjs';
import scheduleHandler from '../../routes/admin/schedule.mjs';
import sessionsHandler from '../../routes/admin/sessions.mjs';
import visitEventsHandler from '../../routes/admin/visit-events.mjs';
import lotteryRegistrationHandler from '../../routes/guests/lottery-registration.mjs';
import publicMarketHandler from '../../routes/market/market.mjs';
import stewardApiHandler from '../../routes/steward/index.mjs';

/**
 * Which permission each endpoint asks for.
 *
 * The other function tests mock `requirePermission` and only care that a refusal is passed
 * through. These check the argument — that the queue is gated on `run:queue`, the guest database
 * on `read:guest-profiles`, and the identifying export on `export:guest-data`, and not the other
 * way round. Getting one of these backwards is
 * exactly the mistake that would hand every volunteer the guest database.
 */

type Handler = (request: Request) => Promise<Response>;

function json(url: string, method: string, body?: unknown) {
	return new Request(url, {
		method,
		headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

/** Runs a request with the gate refusing, and reports the permission it was asked for. */
async function permissionAskedFor(handler: Handler, request: Request) {
	vi.mocked(requirePermission).mockResolvedValueOnce(
		Response.json({ error: 'nope' }, { status: 403 }),
	);
	await handler(request);
	const call = vi.mocked(requirePermission).mock.calls.at(-1);

	return call?.[1];
}

afterEach(() => {
	resetDbStub();
	vi.mocked(requirePermission).mockReset();
});

describe('endpoint permissions', () => {
	const cases: [name: string, handler: Handler, request: Request, expected: string][] = [
		[
			'reading a report',
			reportsHandler,
			json(
				'https://x/api/admin/reports?report=session-summary&from=2026-01-01&to=2026-08-08',
				'GET',
			),
			'read:reports',
		],
		[
			'exporting every visit',
			reportsHandler,
			json('https://x/api/admin/reports?view=export&from=2026-01-01&to=2026-08-08', 'GET'),
			'export:guest-data',
		],
		[
			'checking phone numbers across sessions',
			guestDiagnosticsHandler,
			json('https://x/api/admin/guest-diagnostics/phone-numbers', 'GET'),
			'read:guest-profiles',
		],
		[
			'checking shared phones across sessions',
			guestDiagnosticsHandler,
			json('https://x/api/admin/guest-diagnostics/shared-phones', 'GET'),
			'read:guest-profiles',
		],
		[
			'checking no-shows across sessions',
			guestDiagnosticsHandler,
			json('https://x/api/admin/guest-diagnostics/no-shows', 'GET'),
			'read:guest-profiles',
		],
		[
			'listing the whole guest database',
			guestsHandler,
			json('https://x/api/admin/guests?scope=all', 'GET'),
			'read:guest-profiles',
		],
		[
			'reading a guest’s profile',
			guestsHandler,
			json('https://x/api/admin/guests/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f', 'GET'),
			'read:guest-profiles',
		],
		[
			'reading the records linked to a guest',
			guestsHandler,
			json('https://x/api/admin/guests/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f/related', 'GET'),
			'read:guest-profiles',
		],
		[
			'running a visit command',
			guestsHandler,
			json('https://x/api/admin/guests', 'PATCH', { id: 'visit-1', command: 'serve' }),
			'run:queue',
		],
		[
			'adding a guest as a worker',
			guestsHandler,
			json('https://x/api/admin/guests', 'POST', {
				firstName: 'Ana',
				lastName: 'Reyes',
				ageRange: '30-44',
				householdSize: 3,
				childrenCount: 0,
				seniorsCount: 0,
				phone: '5105550123',
				locale: 'en',
				source: 'admin',
				marketEventId: 'event-1',
				answers: {},
			}),
			'run:queue',
		],
		[
			'creating a phone code at all',
			guestClaimsHandler,
			json('https://x/api/admin/guest-claims', 'POST', {
				guestId: '6f1c1c2e-8a4b-4f3e-9d0a-1b2c3d4e5f60',
			}),
			'run:queue',
		],
		[
			'calling the next guests',
			queueHandler,
			json('https://x/api/admin/queue', 'POST', { action: 'call_next', count: 3 }),
			'run:queue',
		],
		[
			'reading a visit’s history',
			visitEventsHandler,
			json('https://x/api/admin/visits/6f1c2a4e-3b5d-4c7e-9f80-1a2b3c4d5e6f/events', 'GET'),
			'run:queue',
		],
		[
			'sending a name tag to the print station',
			printJobsHandler,
			json('https://x/api/admin/print-jobs', 'POST', {
				visitId: '6f1c2a4e-3b5d-4c7e-9f80-1a2b3c4d5e6f',
			}),
			'run:queue',
		],
		[
			'printing a test name tag',
			printJobsHandler,
			json('https://x/api/admin/print-jobs/test', 'POST'),
			'run:queue',
		],
		[
			'printing QR code cards',
			printJobsHandler,
			json('https://x/api/admin/print-jobs/cards', 'POST', {
				kind: 'market_flyer',
				locale: 'en',
				copies: 1,
			}),
			'manage:sessions',
		],
		[
			'asking whether a print station is online',
			printJobsHandler,
			json('https://x/api/admin/print-station', 'GET'),
			'run:queue',
		],
		[
			'collecting name tags at the print station',
			printJobsHandler,
			json('https://x/api/admin/print-jobs', 'GET'),
			'print:name-tags',
		],
		[
			'removing a printed name tag',
			printJobsHandler,
			json(
				'https://x/api/admin/print-jobs/001791230000000-6f1c2a4e-3b5d-4c7e-9f80-1a2b3c4d5e6f',
				'DELETE',
			),
			'print:name-tags',
		],
		[
			'reading session history',
			marketHandler,
			json('https://x/api/admin/market?view=history', 'GET'),
			'run:queue',
		],
		[
			'closing the day',
			marketHandler,
			json('https://x/api/admin/market', 'POST', { action: 'close_session' }),
			'run:queue',
		],
		[
			'reading the schedule',
			scheduleHandler,
			json('https://x/api/admin/schedule', 'GET'),
			'manage:sessions',
		],
		[
			'saving the recurrence pattern',
			scheduleHandler,
			json('https://x/api/admin/schedule/pattern', 'PUT', {}),
			'manage:sessions',
		],
		[
			'adding a one-off session',
			scheduleHandler,
			json('https://x/api/admin/schedule/sessions', 'POST', {}),
			'manage:sessions',
		],
		[
			'deleting a session',
			scheduleHandler,
			json('https://x/api/admin/schedule/sessions/event-1', 'DELETE'),
			'manage:sessions',
		],
		[
			'postponing the lottery',
			marketHandler,
			json('https://x/api/admin/market', 'POST', { action: 'postpone_lottery', minutes: 5 }),
			'manage:sessions',
		],
		[
			'running the lottery',
			marketHandler,
			json('https://x/api/admin/market', 'POST', { action: 'run_lottery' }),
			'manage:sessions',
		],
		[
			'resetting a session',
			marketHandler,
			json('https://x/api/admin/market', 'POST', { action: 'reset_session' }),
			'manage:sessions',
		],
		[
			'broadcasting to every guest',
			broadcastHandler,
			json('https://x/api/admin/broadcast', 'POST', { title: 'Hi', body: 'We are open' }),
			'manage:sessions',
		],
		[
			'previewing a guest’s permanent deletion',
			guestsHandler,
			json('https://x/api/admin/guests/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f/deletion', 'GET'),
			'delete:guest-data',
		],
		[
			'deleting a guest permanently',
			guestsHandler,
			json('https://x/api/admin/guests/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f', 'DELETE', {
				phone: '925-555-0100',
			}),
			'delete:guest-data',
		],
		[
			'previewing a test session’s permanent deletion',
			sessionsHandler,
			json('https://x/api/admin/sessions/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f/deletion', 'GET'),
			'delete:guest-data',
		],
		[
			'deleting a test session permanently',
			sessionsHandler,
			json('https://x/api/admin/sessions/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f', 'DELETE', {
				confirmation: '2026-11-14 09:30',
			}),
			'delete:guest-data',
		],
		[
			'correcting a guest’s status in an ended session',
			sessionsHandler,
			json(
				'https://x/api/admin/sessions/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f/visits/0b8f3d2e-6a4c-4e1f-9b7a-3c2d1e0f9a8b',
				'PATCH',
				{ fromStatus: 'no_show', status: 'served' },
			),
			'export:guest-data',
		],
		[
			'issuing a code to unlock a room display',
			kioskHandler,
			json('https://x/api/admin/kiosk/unlock-codes', 'POST'),
			'run:queue',
		],
		[
			'reading the standby code for its poster',
			kioskHandler,
			json('https://x/api/admin/standby-code', 'GET'),
			'run:queue',
		],
		[
			'adding a staff note',
			guestNotesHandler,
			json('https://x/api/admin/guests/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f/notes', 'POST', {
				kind: 'text',
				body: 'Uses a cane.',
			}),
			'run:queue',
		],
		[
			'adding a note category',
			guestNotesHandler,
			json('https://x/api/admin/guest-note-categories', 'POST', { label: 'Mobility' }),
			'manage:guest-notes',
		],
		[
			'retiring a note category',
			guestNotesHandler,
			json(
				'https://x/api/admin/guest-note-categories/7d1e1f4a-2c3b-4d5e-8f90-1a2b3c4d5e6f',
				'PATCH',
				{ archived: true },
			),
			'manage:guest-notes',
		],
	];

	for (const [name, handler, request, expected] of cases) {
		it(`gates ${name} on ${expected}`, async () => {
			expect(await permissionAskedFor(handler, request)).toBe(expected);
		});
	}

	it('gates the current session roster on run:queue', async () => {
		// The worker's daily screen names the live session explicitly; that is their job.
		queueResult([{ id: 'event-1' }]);

		const asked = await permissionAskedFor(
			guestsHandler,
			json('https://x/api/admin/guests?marketEventId=event-1', 'GET'),
		);

		expect(asked).toBe('run:queue');
	});

	it('gates the defaulted current roster on run:queue', async () => {
		// No scope and no event id falls through to the current session, so a worker reaches it.
		const asked = await permissionAskedFor(
			guestsHandler,
			json('https://x/api/admin/guests', 'GET'),
		);

		expect(asked).toBe('run:queue');
	});

	it('gates a past session’s guests on export:guest-data', async () => {
		// The live session is event-1; asking for any other one is historical, cross-session PII.
		queueResult([{ id: 'event-1' }]);

		const asked = await permissionAskedFor(
			guestsHandler,
			json('https://x/api/admin/guests?marketEventId=ended-event', 'GET'),
		);

		expect(asked).toBe('export:guest-data');
	});

	it('keeps the report by odds from anyone without read:stewardship', async () => {
		// Arrange
		vi.mocked(requirePermission)
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce(Response.json({ error: 'nope' }, { status: 403 }));

		// Act
		const response = await reportsHandler(
			json(
				'https://x/api/admin/reports?report=lottery-outcomes&from=2026-01-01&to=2026-08-08',
				'GET',
			),
		);

		// Assert
		expect(vi.mocked(requirePermission).mock.calls.at(-1)?.[1]).toBe('read:stewardship');
		expect(response.status).toBe(403);
	});

	it('gates the steward ledger on read:stewardship', async () => {
		// Act
		const asked = await permissionAskedFor(
			stewardApiHandler,
			json('https://x/api/steward/ledger', 'GET'),
		);

		// Assert
		expect(asked).toBe('read:stewardship');
	});

	it('needs manage:stewardship as well to change odds', async () => {
		// Arrange: the area's own gate lets a reader through, then the change is refused.
		vi.mocked(requirePermission)
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce(Response.json({ error: 'nope' }, { status: 403 }));

		// Act
		const response = await stewardApiHandler(
			json('https://x/api/steward/people/6f1c1c2e-8a4b-4f3e-9d0a-1b2c3d4e5f60/odds', 'POST', {
				weight: 2,
				scope: 'open',
				reason: 'Staff judgment',
			}),
		);

		// Assert
		expect(vi.mocked(requirePermission).mock.calls.at(-1)?.[1]).toBe('manage:stewardship');
		expect(response.status).toBe(403);
		expect(db.insert).not.toHaveBeenCalled();
	});

	it('refuses a raised lottery weight without manage:stewardship', async () => {
		// Arrange: a worker gets through the first gate, then the odds gate refuses.
		vi.mocked(requirePermission)
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce(Response.json({ error: 'nope' }, { status: 403 }));

		// Act
		const response = await guestsHandler(
			json('https://x/api/admin/guests', 'POST', {
				firstName: 'Ana',
				lastName: 'Reyes',
				ageRange: '30-44',
				householdSize: 3,
				childrenCount: 0,
				seniorsCount: 0,
				phone: '5105550123',
				locale: 'en',
				source: 'admin',
				marketEventId: 'event-1',
				answers: {},
				admission: 'lottery',
				lotteryWeight: 100,
			}),
		);

		// Assert
		expect(vi.mocked(requirePermission).mock.calls.at(-1)?.[1]).toBe('manage:stewardship');
		expect(response.status).toBe(403);
		expect(db.insert).not.toHaveBeenCalled();
	});

	it('checks manage:guest-access, and only that, before overriding a worker’s limits', async () => {
		// A worker gets through the first gate, then the override gate refuses.
		vi.mocked(requirePermission)
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce(Response.json({ error: 'nope' }, { status: 403 }));
		queueResult([{ deviceTokenHash: 'their-phone', createdAt: new Date() }]);

		const response = await guestClaimsHandler(
			json('https://x/api/admin/guest-claims', 'POST', {
				guestId: '6f1c1c2e-8a4b-4f3e-9d0a-1b2c3d4e5f60',
			}),
		);

		expect(vi.mocked(requirePermission).mock.calls.at(-1)?.[1]).toBe('manage:guest-access');
		// Without it, a guest already on a phone stays where they are.
		expect(response.status).toBe(409);
		expect(db.insert).not.toHaveBeenCalled();
	});

	it('leaves the guest-facing overview open, with no permission check at all', async () => {
		queueResult([]);

		await publicMarketHandler(json('https://x/api/market', 'GET'));

		expect(requirePermission).not.toHaveBeenCalled();
	});

	it('leaves self-service registration open, with no permission check at all', async () => {
		queueResult([]);

		await lotteryRegistrationHandler(
			json('https://x/api/lottery-registration', 'POST', {
				firstName: 'Ana',
				lastName: 'Reyes',
				ageRange: '30-44',
				householdSize: 3,
				childrenCount: 0,
				seniorsCount: 0,
				phone: '5105550123',
				locale: 'en',
				source: 'self',
				deviceToken: null,
				marketEventId: 'event-1',
				answers: {},
			}),
		);

		expect(requirePermission).not.toHaveBeenCalled();
	});

	it('refuses an unknown market action without revealing that it is unknown', async () => {
		// Gating first means an anonymous caller cannot tell a bad action from a forbidden one.
		vi.mocked(requirePermission).mockResolvedValueOnce(
			Response.json({ error: 'Authorization required.' }, { status: 401 }),
		);

		const response = await marketHandler(
			json('https://x/api/admin/market', 'POST', { action: 'drop_everything' }),
		);

		expect(response.status).toBe(401);
		expect(db.select).not.toHaveBeenCalled();
	});

	it('still rejects an unknown action once the caller is allowed through', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);

		const response = await marketHandler(
			json('https://x/api/admin/market', 'POST', { action: 'drop_everything' }),
		);

		expect(response.status).toBe(400);
	});
});
