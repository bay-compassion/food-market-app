import { adminTranslations } from '../src/adminLocales';
import { translations } from '../src/locales';
import { confirm, test, expect, type GuestBrowser } from './fixtures';

const adminCopy = adminTranslations.en;
// Each status's `header` is the card's headline, a paragraph under a heading that names the status.
// Only `registered` uses its `header` as the heading, which `GuestBrowser.register` checks.
const copy = translations.en.guestView.visitStatus;

test(
	'guests register, enter the lottery, and follow the live queue through service and cancellation',
	{ tag: '@large' },
	async ({ admin, database, guestBrowser }) => {
		const guests = new Map<string, GuestBrowser>();

		await test.step('Four guests register for three places', async () => {
			for (const [index, name] of ['Ada', 'Bea', 'Cam', 'Dan'].entries()) {
				const guest = await guestBrowser(name);

				guests.set(name, guest);
				await guest.register(`202555010${index}`);
			}
			await expect
				.poll(async () => (await database.visits()).map((visit) => visit.status))
				.toEqual(Array(4).fill('registered'));
		});
		await test.step('Admin closes registration and waits for the real grace period', async () => {
			await admin.getByRole('button', { name: adminCopy.closeRegistration, exact: true }).click();
			await confirm(admin);
			await expect(
				admin.getByRole('button', { name: adminCopy.runLottery, exact: true }),
			).toBeVisible();
		});
		await test.step('Admin runs the lottery; guests see their actual results', async () => {
			await admin.getByRole('button', { name: adminCopy.runLottery, exact: true }).click();
			await confirm(admin);
			await expect
				.poll(
					async () =>
						(await database.visits()).filter((visit) => visit.status === 'waiting').length,
				)
				.toBe(3);
			const visits = await database.visits();

			expect(
				visits.filter((visit) => visit.status === 'waiting').map((visit) => visit.queue_position),
			).toEqual([1, 2, 3]);
			expect(visits.filter((visit) => visit.status === 'not_placed')).toHaveLength(1);

			for (const visit of visits) {
				const page = guests.get(visit.first_name)!.page;

				await page.bringToFront();

				if (visit.status === 'waiting') {
					await expect(page.locator('.queue-number-board strong')).toHaveText(
						String(visit.queue_position),
					);
				} else {
					await expect(page.getByText(copy.not_placed.header, { exact: true })).toBeVisible();
				}
			}
		});
		const [first, second, third] = (await database.visits()).filter(
			(visit) => visit.status === 'waiting',
		);
		const firstGuest = guests.get(first!.first_name)!;
		const secondGuest = guests.get(second!.first_name)!;
		const thirdGuest = guests.get(third!.first_name)!;

		await test.step('Admin calls the next guest; their browser updates without a reload', async () => {
			await admin.getByRole('button', { name: adminCopy.goToQueue, exact: true }).click();
			const responsePromise = admin.waitForResponse(
				(response) =>
					new URL(response.url()).pathname === '/api/admin/queue' &&
					response.request().method() === 'POST',
			);

			await admin
				.getByRole('button', {
					// The button names the number it is about to call.
					name: adminCopy.queueDesk.callNextNumber.replace(
						'{number}',
						String(first!.queue_position),
					),
					exact: true,
				})
				.click();
			expect((await responsePromise).status()).toBe(200);
			await firstGuest.page.bringToFront();
			await expect(firstGuest.page.getByText(copy.called.header, { exact: true })).toBeVisible();
			const visit = (await database.visits()).find((visit) => visit.id === first!.id)!;

			expect(visit.status).toBe('called');
			expect(visit.called_at).not.toBeNull();
		});
		await test.step('Admin serves the called guest; remaining guests advance', async () => {
			// Calling a guest opens their ticket, which holds what can be done with them.
			const ticket = admin.getByRole('region', { name: adminCopy.queueDesk.ticket, exact: true });

			// Its name tag shortens the last name to an initial.
			await expect(ticket.getByText(`${first!.first_name} Q.`, { exact: true })).toBeVisible();
			await ticket.getByRole('button', { name: adminCopy.markServed, exact: true }).click();
			await firstGuest.page.bringToFront();
			await expect(firstGuest.page.getByText(copy.served.header, { exact: true })).toBeVisible();
			// The rig runs with LaunchDarkly disabled, so `line-position-indicator` is at its
			// `now-calling` default: the guest's number and the number being called, with no count of
			// guests ahead to watch fall. The next step reads that count from what the phone is sent.
			await thirdGuest.page.bringToFront();
			await expect(thirdGuest.page.locator('.queue-number-board strong')).toHaveText(
				String(third!.queue_position),
			);
			const visit = (await database.visits()).find((visit) => visit.id === first!.id)!;

			expect(visit.status).toBe('served');
			expect(visit.served_at).not.toBeNull();
		});
		await test.step('A waiting guest cancels; the next guest is told nobody is ahead', async () => {
			await secondGuest.page.getByRole('button', { name: copy.cancelAction, exact: true }).click();
			await confirm(secondGuest.page);
			await expect(
				secondGuest.page.getByRole('button', { name: copy.cancelAction, exact: true }),
			).toHaveCount(0);
			await expect
				.poll(
					async () => (await database.visits()).find((visit) => visit.id === second!.id)?.status,
				)
				.toBe('cancelled');
			await expect(
				secondGuest.page.getByText(copy.cancelled.header, { exact: true }),
			).toBeVisible();
			await thirdGuest.page.bringToFront();
			// The phone's own refresh, not a reload: it keeps following the line on its own.
			await expect
				.poll(async () => {
					const response = await thirdGuest.page.waitForResponse((candidate) =>
						candidate.url().endsWith('/api/visit'),
					);

					return ((await response.json()) as { aheadOfYou: number | null }).aheadOfYou;
				})
				.toBe(0);
			// The default layout leaves "You are next" to the guests-ahead fallback.
			await expect(thirdGuest.page.getByText(copy.waiting.youAreNext, { exact: true })).toHaveCount(
				0,
			);
		});
	},
);

test('admin API rejects missing and invalid tokens', { tag: '@large' }, async ({ request }) => {
	for (const headers of [{}, { Authorization: 'Bearer invalid-token' }] as Record<
		string,
		string
	>[]) {
		const response = await request.post('/api/admin/queue', {
			headers,
			data: { action: 'call_next', count: 1 },
		});

		expect(response.status()).toBe(401);
	}
});
