import styled from '@emotion/styled';

import { type Translation, translations } from '../../../locales';
import type { QrCard } from '../../../models/qr-card';
import { marketAddress } from '../../../services/market-address';
import { CardQrCode } from './CardQrCode';
import { PortraitCard } from './PortraitCard';

const Schedule = styled.section`
	display: grid;
	gap: 0.8mm;
	width: 100%;
	padding-top: 1.2mm;
	border-top: 0.3mm solid #000;

	h2 {
		margin: 0;
		font-family: var(--font-heading);
		font-size: 3.4mm;
		font-weight: 700;
	}

	ol {
		display: grid;
		gap: 0.6mm;
		margin: 0;
		padding: 0;
		list-style: none;
		text-align: start;
	}

	li {
		display: grid;
		grid-template-columns: 15mm minmax(0, 1fr);
		gap: 1.5mm;
		align-items: baseline;
		font-size: 2.8mm;
		line-height: 1.2;
	}

	time {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
`;

/**
 * A pocket version of the paper flyer, for when those run out: the market's name and address, the
 * code to sign up with, the Saturday times, and the reminder to bring the same phone. Only what a
 * guest needs to act on; the paper flyer's tagline and its contrast with the old first-come sign-up
 * are left off to give the code the room. Apart from the address,
 * every word is the guest app's own `How it works` copy in the chosen language, already reviewed
 * for guests; it says nothing about standby, which is never advertised in print.
 */
export function MarketFlyerCard({ card, url }: { card: QrCard; url: string }) {
	const t: Translation = translations[card.locale];
	const timedSteps = t.help.steps.filter((step) => step.time);

	return (
		<PortraitCard className="qr-card" data-kind="market_flyer" dir={card.dir} lang={card.locale}>
			<p className="eyebrow">{t.marketName}</p>
			{/* Written in Latin script, so it reads left to right on an Arabic or Farsi card too. */}
			<address dir="ltr">
				{marketAddress.street}
				<br />
				{marketAddress.locality}
			</address>
			<CardQrCode url={url} label={t.qrCodeImageAlt} sizeMm={46} />
			<Schedule>
				<h2>{t.help.stepsHeading}</h2>
				<ol>
					{timedSteps.map((step) => (
						<li key={step.time}>
							<time>{step.time}</time>
							<span>{step.title}</span>
						</li>
					))}
				</ol>
			</Schedule>
			<p className="foot">{t.help.phoneNotice.heading}</p>
		</PortraitCard>
	);
}
