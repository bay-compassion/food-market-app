import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';

import { languages, type Locale, translations } from '../../../locales';
import { QrCard } from '../../../models/qr-card';
import type { QrCardKind } from '../../../services/print-jobs';
import { QrCardLabel } from './QrCardLabel';

type QrCardArgs = { kind: QrCardKind; locale: Locale };

/** A fixed day and origin, so the stories and their screenshots don't change with either. */
const requestedAt = '2026-12-19T18:00:00.000Z';
const origin = 'https://app.thebaycompassion.org';

/** An outline shows the label's edge on screen; the printed label has none. */
function Card({ kind, locale }: QrCardArgs) {
	const card = new QrCard({
		kind,
		id: 'story',
		locale,
		standbyCode:
			kind === 'standby_code' ? 'b6f3c1d2-8a4e-4f7b-9c0d-1e2f3a4b5c6d.Zq3xP0kL9mN2bV7cR1tYw' : null,
		requestedAt,
	});

	return (
		<div style={{ display: 'inline-block', margin: 16, outline: '1px dashed #999' }}>
			<QrCardLabel card={card} origin={origin} />
		</div>
	);
}

/**
 * The QR code cards the print station prints on the name tag label, stood upright, at their real
 * size: the guests' market flyer, for when the paper ones run out; the premarket's code; and the
 * session's standby code. Guest cards print in the language the worker picked; switch it in the
 * toolbar to check each one still fits.
 */
const meta = {
	title: 'Staff/Print Station/QR Code Card',
	component: Card,
	parameters: { shell: 'bare' },
	argTypes: {
		kind: { control: 'select', options: ['market_flyer', 'premarket_code', 'standby_code'] },
		locale: { control: 'select', options: languages.map(({ code }) => code) },
	},
	args: { kind: 'market_flyer', locale: 'en' },
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

/** About a millimetre at screen resolution: the station's renderer won't match this one exactly. */
const slackPx = 4;

/**
 * Fits every card's text inside its label with a little room to spare, since a card clips what
 * doesn't fit rather than warning. Measured once the web fonts have loaded, as the print station
 * waits for them before it prints.
 */
async function expectFits(canvasElement: HTMLElement) {
	await document.fonts.ready;

	const cards = [...canvasElement.querySelectorAll<HTMLElement>('.qr-card')];
	const overflowing = cards
		.filter((card) => {
			const style = getComputedStyle(card);
			const children = [...card.children];
			const content =
				children.reduce((sum, child) => sum + child.getBoundingClientRect().height, 0) +
				parseFloat(style.rowGap) * (children.length - 1);
			const room =
				card.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);

			return content > room - slackPx;
		})
		.map((card) => card.lang);

	await expect(cards.length).toBeGreaterThan(0);
	await expect(overflowing).toEqual([]);
}

export const MarketFlyer: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText(translations.en.help.phoneNotice.heading)).toBeVisible();
		await expectFits(canvasElement);
	},
};

export const MarketFlyerInSpanish: Story = {
	globals: { locale: 'es' },
	play: async ({ canvasElement }) => expectFits(canvasElement),
};

/** Right to left, and the longest of the translations. */
export const MarketFlyerInFarsi: Story = {
	globals: { locale: 'fa' },
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector('.qr-card')).toHaveAttribute('dir', 'rtl');
		await expectFits(canvasElement);
	},
};

/** Every guest language, side by side, to check each fits the label. */
export const MarketFlyerInEveryLanguage: Story = {
	render: () => (
		<div style={{ display: 'flex', flexWrap: 'wrap' }}>
			{languages.map(({ code }) => (
				<Card key={code} kind="market_flyer" locale={code} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => expectFits(canvasElement),
};

export const PremarketCode: Story = {
	args: { kind: 'premarket_code' },
	play: async ({ canvasElement }) => expectFits(canvasElement),
};

export const StandbyCode: Story = {
	args: { kind: 'standby_code' },
	play: async ({ canvasElement }) => expectFits(canvasElement),
};

/** Every guest language, side by side, to check each fits the label. */
export const StandbyCodeInEveryLanguage: Story = {
	render: () => (
		<div style={{ display: 'flex', flexWrap: 'wrap' }}>
			{languages.map(({ code }) => (
				<Card key={code} kind="standby_code" locale={code} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => expectFits(canvasElement),
};
