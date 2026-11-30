import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchCurrentVisit } from './guestVisitApi.ts';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('fetchCurrentVisit', () => {
	it.each([401, 410])('reads %i as a token the server is finished with', async (status) => {
		// Arrange
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status })));

		// Act
		const lookup = await fetchCurrentVisit('token-1');

		// Assert
		expect(lookup).toEqual({ found: false, reason: 'expired', status });
	});

	it.each([429, 500, 502, 503, 504])(
		'reads %i as a failed lookup, not an expiry',
		async (status) => {
			// Arrange
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status })));

			// Act
			const lookup = await fetchCurrentVisit('token-1');

			// Assert
			expect(lookup).toEqual({ found: false, reason: 'unreachable', status });
		},
	);

	it('reads a network failure as a lookup with no status', async () => {
		// Arrange
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Load failed')));

		// Act
		const lookup = await fetchCurrentVisit('token-1');

		// Assert
		expect(lookup).toEqual({ found: false, reason: 'unreachable', status: null });
	});
});
