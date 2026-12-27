import { adminTranslations } from '../src/adminLocales';
import { translations } from '../src/locales';
import { confirm, test, expect } from './fixtures';

const adminCopy = adminTranslations.en;
const copy = translations.en.guestView.visitStatus;

test(
	'a phone number entered from two browsers gets one chance in the draw',
	{ tag: '@large' },
	async ({ admin, database, guestBrowser }) => {
		const first = await guestBrowser('Ada');
		const again = await guestBrowser('Adah');

		await test.step('Two browsers register with the same number, under different names', async () => {
			await first.register('2025550100');
			await again.register('(202) 555-0100');
			await expect.poll(async () => (await database.visits()).length).toBe(2);
		});
		await test.step('Admin closes registration and runs the draw', async () => {
			await admin.getByRole('button', { name: adminCopy.closeRegistration, exact: true }).click();
			await confirm(admin);

			const draw = admin.getByRole('button', { name: adminCopy.runLottery, exact: true });

			await expect(draw).toBeVisible({ timeout: 50_000 });
			await draw.click();
			await confirm(admin);
		});
		await test.step('Only the first entry gets a number, though there is room for both', async () => {
			await expect
				.poll(async () =>
					Object.fromEntries(
						(await database.visits()).map((visit) => [visit.first_name, visit.status]),
					),
				)
				.toEqual({ Ada: 'waiting', Adah: 'not_placed' });
			await first.page.bringToFront();
			await expect(first.page.locator('.queue-number-board strong')).toHaveText('1');
			await again.page.bringToFront();
			await expect(again.page.getByText(copy.repeatEntry.header, { exact: true })).toBeVisible();
		});
	},
);
