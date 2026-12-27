import { defineConfig, devices } from '@playwright/test';

import { readRigState } from './e2e-queue/rig-state';

export default defineConfig({
	testDir: './e2e-queue',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	timeout: 480_000,
	// The rig answers one request at a time, about a second each, so with five pages polling a request
	// waits ten seconds or more for its turn. A change made on one screen reaches another only after
	// that wait, the guest's fifteen-second refresh, and the wait again.
	expect: { timeout: 60_000 },
	outputDir: 'test-results/queue',
	reporter: [
		['list', { printSteps: true }],
		['html', { outputFolder: 'playwright-report/queue', open: 'never' }],
	],
	use: {
		...devices['Pixel 7'],
		baseURL: readRigState().baseURL,
		actionTimeout: 60_000,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
});
