import { rm } from 'node:fs/promises';
import { createServer } from 'node:net';

import type { NetlifyDev } from '@netlify/dev';

import { buildScenario } from '../scripts/fake-data.mjs';

/**
 * Netlify's PGlite gateway shares one PostgreSQL session across connections. Serialize complete
 * handler invocations and fixture commands, not individual SQL statements inside transactions.
 * The private Unix socket is fixture IPC; no test routes are installed in the application.
 */
export class DatabaseControl {
	private pending: Promise<unknown> = Promise.resolve();
	private readonly server = createServer((socket) => {
		let input = '';

		socket.setEncoding('utf8');
		socket.on('error', () => {
			/* The test process may have been interrupted. */
		});
		socket.on('data', (chunk: string) => {
			input += chunk;

			if (!input.endsWith('\n')) {
				return;
			}
			const command = input.trim();

			input = '';
			void this.run(() => this.execute(command)).then(
				(result) => socket.end(JSON.stringify({ result }) + '\n'),
				(error: unknown) => socket.end(JSON.stringify({ error: String(error) }) + '\n'),
			);
		});
	});

	constructor(
		private readonly database: NonNullable<NetlifyDev['db']>,
		/** Where Netlify Dev's local Blobs server keeps its files; it reads them afresh every time. */
		private readonly blobsDirectory: string,
	) {}

	run<T>(operation: () => Promise<T>): Promise<T> {
		const next = this.pending.then(operation);

		this.pending = next.catch(() => undefined);

		return next;
	}

	async start(socketPath: string) {
		await new Promise<void>((resolve, reject) => {
			this.server.once('error', reject);
			this.server.listen(socketPath, resolve);
		});
	}

	async stop() {
		await this.pending;
		await new Promise<void>((resolve) => this.server.close(() => resolve()));
	}

	private async execute(command: string): Promise<unknown> {
		if (command === 'visits') {
			return (
				await this.database.query(
					`SELECT v.id, g.first_name, v.status, v.lottery_weight, v.suggested_lottery_weight, v.queue_position, v.called_at, v.served_at
				 FROM visits v JOIN guests g ON g.id = v.guest_id
				 ORDER BY v.queue_position NULLS LAST, g.first_name`,
				)
			).rows;
		}

		if (command === 'guests') {
			return (
				await this.database.query(
					`SELECT g.first_name, g.device_token_hash IS NOT NULL AS has_device,
						(SELECT count(*)::int FROM guest_claims c WHERE c.guest_id = g.id) AS outstanding_claims
					 FROM guests g
					 ORDER BY g.first_name`,
				)
			).rows;
		}

		if (command !== 'reset') {
			throw new Error('Unknown fixture command.');
		}
		await this.database.exec('TRUNCATE guests, market_events CASCADE');
		// `/api/market` answers from a five-second snapshot in Blobs. Left behind, it would hand the
		// next test the last test's session, and a guest who registers quickly would be refused.
		await rm(this.blobsDirectory, { recursive: true, force: true });
		const data = buildScenario({
			stage: 'registration_open',
			guests: 0,
			capacity: 3,
			seed: 1,
			now: new Date(),
		});
		const session = data.sessions[0]!;

		// The location comes from the migrations' seed, which `TRUNCATE` leaves in place; picking the
		// oldest matches how the app itself resolves the current location (`currentLocation`).
		await this.database.query(
			`INSERT INTO market_events (id, location_id, registration_opens_at, registration_closes_at, capacity, status)
			 VALUES ($1, (SELECT id FROM market_locations ORDER BY created_at LIMIT 1), $2, $3, $4, $5)`,
			[
				session.id,
				session.registrationOpensAt,
				new Date(Date.now() + 12 * 60 * 60 * 1000),
				session.capacity,
				session.status,
			],
		);

		return null;
	}
}
