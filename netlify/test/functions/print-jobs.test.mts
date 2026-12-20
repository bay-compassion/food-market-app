import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../db/index.mjs', () => ({ db: {} }));
vi.mock('../../lib/auth.mjs', () => ({ requirePermission: vi.fn() }));

const queue = {
	isStationOnline: vi.fn(),
	enqueue: vi.fn(),
	enqueueCards: vi.fn(),
	pending: vi.fn(),
	complete: vi.fn(),
	heartbeat: vi.fn(),
};

const { testTag } = vi.hoisted(() => ({
	testTag: { kind: 'name_tag', visitId: 'printer-test', firstName: 'Printer Test' },
}));

vi.mock('../../services/print-queue.mjs', () => ({
	PrintQueue: {
		testTag,
		isGuestTag: (job: { kind: string; visitId?: string }) =>
			job.kind === 'name_tag' && job.visitId !== testTag.visitId,
	},
	printQueue: () => queue,
	nameTagFor: vi.fn(),
}));

vi.mock('../../services/visit-events.mjs', () => ({ recordNameTagEvent: vi.fn() }));
vi.mock('../../services/standby.mjs', () => ({ currentStandbyCode: vi.fn() }));

import { requirePermission } from '../../lib/auth.mjs';
import handler from '../../routes/admin/print-jobs.mjs';
import { nameTagFor } from '../../services/print-queue.mjs';
import { currentStandbyCode } from '../../services/standby.mjs';
import { recordNameTagEvent } from '../../services/visit-events.mjs';

const visitId = '6f1c2a4e-3b5d-4c7e-9f80-1a2b3c4d5e6f';
const jobId = '001791230000000-6f1c2a4e-3b5d-4c7e-9f80-1a2b3c4d5e6f';
const tag = {
	kind: 'name_tag' as const,
	visitId,
	firstName: 'Maria',
	lastInitial: 'S',
	pronunciation: null,
	queuePosition: 14,
	priorityNumber: null,
	standbyNumber: null,
	track: 'lottery' as const,
	locale: 'es' as const,
};

function request(method: string, path: string, body?: unknown) {
	return new Request(`https://example.com/api/admin${path}`, {
		method,
		headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

afterEach(() => {
	vi.mocked(requirePermission).mockReset();
	vi.mocked(nameTagFor).mockReset();
	vi.mocked(recordNameTagEvent).mockReset();
	vi.mocked(currentStandbyCode).mockReset();
	Object.values(queue).forEach((mock) => mock.mockReset());
});

describe('print jobs handler', () => {
	it('queues a tag built from the visit when a station is online', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);
		vi.mocked(nameTagFor).mockResolvedValueOnce(tag);

		const response = await handler(request('POST', '/print-jobs', { visitId }));

		expect(response.status).toBe(202);
		await expect(response.json()).resolves.toEqual({ queued: true });
		expect(queue.enqueue).toHaveBeenCalledWith(tag);
		expect(recordNameTagEvent).toHaveBeenCalledWith(
			'tag_sent',
			tag,
			expect.objectContaining({ kind: 'worker' }),
		);
	});

	it('still answers that the tag was queued when its history entry fails', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);
		vi.mocked(nameTagFor).mockResolvedValueOnce(tag);
		vi.mocked(recordNameTagEvent).mockRejectedValueOnce(new Error('database unavailable'));

		// Act
		const response = await handler(request('POST', '/print-jobs', { visitId }));

		// Assert
		expect(response.status).toBe(202);
	});

	it('queues nothing, and says why, with no station online', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(false);

		const response = await handler(request('POST', '/print-jobs', { visitId }));

		await expect(response.json()).resolves.toEqual({
			queued: false,
			reason: 'station_offline',
		});
		expect(queue.enqueue).not.toHaveBeenCalled();
	});

	it('rejects a visit id that is not a UUID', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);

		const response = await handler(request('POST', '/print-jobs', { visitId: 'visit-1' }));

		expect(response.status).toBe(400);
		expect(queue.enqueue).not.toHaveBeenCalled();
	});

	it('answers 404 for a visit that does not exist', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);
		vi.mocked(nameTagFor).mockResolvedValueOnce(null);

		const response = await handler(request('POST', '/print-jobs', { visitId }));

		expect(response.status).toBe(404);
	});

	it('queues the test tag when a station is online', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);

		const response = await handler(request('POST', '/print-jobs/test'));

		expect(response.status).toBe(202);
		await expect(response.json()).resolves.toEqual({ queued: true });
		expect(queue.enqueue).toHaveBeenCalledWith(testTag);
		expect(recordNameTagEvent).not.toHaveBeenCalled();
	});

	it('queues no test tag, and says why, with no station online', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(false);

		const response = await handler(request('POST', '/print-jobs/test'));

		await expect(response.json()).resolves.toEqual({
			queued: false,
			reason: 'station_offline',
		});
		expect(queue.enqueue).not.toHaveBeenCalled();
	});

	it('queues every copy of a QR code card in the language asked for', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);

		// Act
		const response = await handler(
			request('POST', '/print-jobs/cards', { kind: 'market_flyer', locale: 'vi', copies: 10 }),
		);

		// Assert
		expect(response.status).toBe(202);
		expect(queue.enqueueCards).toHaveBeenCalledWith(
			{ kind: 'market_flyer', locale: 'vi', standbyCode: null },
			10,
		);
		expect(requirePermission).toHaveBeenCalledWith(expect.anything(), 'manage:sessions', undefined);
	});

	it('prints the premarket card in English, whatever language was asked for', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);

		// Act
		await handler(
			request('POST', '/print-jobs/cards', { kind: 'premarket_code', locale: 'es', copies: 1 }),
		);

		// Assert
		expect(queue.enqueueCards).toHaveBeenCalledWith(
			{ kind: 'premarket_code', locale: 'en', standbyCode: null },
			1,
		);
	});

	it('puts the session’s standby code on a standby card', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);
		vi.mocked(currentStandbyCode).mockResolvedValueOnce('event-1.signature');

		// Act
		await handler(
			request('POST', '/print-jobs/cards', { kind: 'standby_code', locale: 'es', copies: 2 }),
		);

		// Assert
		expect(queue.enqueueCards).toHaveBeenCalledWith(
			{ kind: 'standby_code', locale: 'es', standbyCode: 'event-1.signature' },
			2,
		);
	});

	it('queues no standby card, and says why, with no session running', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);
		vi.mocked(currentStandbyCode).mockResolvedValueOnce(null);

		// Act
		const response = await handler(
			request('POST', '/print-jobs/cards', { kind: 'standby_code', locale: 'en', copies: 1 }),
		);

		// Assert
		await expect(response.json()).resolves.toEqual({ queued: false, reason: 'no_session' });
		expect(queue.enqueueCards).not.toHaveBeenCalled();
	});

	it('rejects a request for more cards than one request may print', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);

		// Act
		const response = await handler(
			request('POST', '/print-jobs/cards', { kind: 'market_flyer', locale: 'en', copies: 500 }),
		);

		// Assert
		expect(response.status).toBe(400);
		expect(queue.enqueueCards).not.toHaveBeenCalled();
	});

	it('records no history for a printed QR code card', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.complete.mockResolvedValueOnce({
			kind: 'market_flyer',
			id: jobId,
			locale: 'en',
			standbyCode: null,
			requestedAt: '2026-11-15T17:00:00.000Z',
		});

		// Act
		const response = await handler(request('DELETE', `/print-jobs/${jobId}`));

		// Assert
		expect(response.status).toBe(204);
		expect(recordNameTagEvent).not.toHaveBeenCalled();
	});

	it('marks the station online when it collects its tags', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.pending.mockResolvedValueOnce([]);

		const response = await handler(request('GET', '/print-jobs'));

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ jobs: [] });
		expect(queue.heartbeat).toHaveBeenCalledOnce();
	});

	it('removes a printed tag and records the print in its visit history', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		const job = { ...tag, id: jobId, requestedAt: '2026-11-15T17:00:00.000Z' };

		queue.complete.mockResolvedValueOnce(job);

		// Act
		const response = await handler(request('DELETE', `/print-jobs/${jobId}`));

		// Assert
		expect(response.status).toBe(204);
		expect(queue.complete).toHaveBeenCalledWith(jobId);
		expect(recordNameTagEvent).toHaveBeenCalledWith(
			'tag_printed',
			job,
			expect.objectContaining({ kind: 'worker' }),
		);
	});

	it('records nothing more for a removal retried after it went through', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.complete.mockResolvedValueOnce(null);

		// Act
		const response = await handler(request('DELETE', `/print-jobs/${jobId}`));

		// Assert
		expect(response.status).toBe(204);
		expect(recordNameTagEvent).not.toHaveBeenCalled();
	});

	it('records no history for the test tag', async () => {
		// Arrange
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.complete.mockResolvedValueOnce({ ...testTag, id: jobId });

		// Act
		const response = await handler(request('DELETE', `/print-jobs/${jobId}`));

		// Assert
		expect(response.status).toBe(204);
		expect(recordNameTagEvent).not.toHaveBeenCalled();
	});

	it('rejects a job id that is not one the queue issued', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);

		const response = await handler(request('DELETE', '/print-jobs/..%2Fstation%2Fheartbeat'));

		expect(response.status).toBe(400);
		expect(queue.complete).not.toHaveBeenCalled();
	});

	it('tells a phone whether a station is online', async () => {
		vi.mocked(requirePermission).mockResolvedValueOnce(null);
		queue.isStationOnline.mockResolvedValueOnce(true);

		const response = await handler(request('GET', '/print-station'));

		await expect(response.json()).resolves.toEqual({ online: true });
	});
});
