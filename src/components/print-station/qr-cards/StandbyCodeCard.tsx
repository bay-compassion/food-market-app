import { translations } from '../../../locales';
import type { QrCard } from '../../../models/qr-card';
import { CardQrCode } from './CardQrCode';
import { PortraitCard } from './PortraitCard';

/**
 * The session's standby code, for guests at the market to scan, worded as the standby poster is
 * and in the language the worker chose. A code works for one session, so the card carries the day.
 */
export function StandbyCodeCard({ card, url }: { card: QrCard; url: string }) {
	const t = translations[card.locale];

	return (
		<PortraitCard className="qr-card" data-kind="standby_code" dir={card.dir} lang={card.locale}>
			<p className="eyebrow">{t.marketName}</p>
			<h1>{t.standby.title}</h1>
			<CardQrCode url={url} label={t.standby.title} sizeMm={48} />
			<p>{t.standby.posterDescription}</p>
			<p className="foot">{card.date}</p>
		</PortraitCard>
	);
}
