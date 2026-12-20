import { adminTranslations } from '../../../adminLocales';
import { translations } from '../../../locales';
import { CardQrCode } from './CardQrCode';
import { PortraitCard } from './PortraitCard';

/**
 * The premarket's code, for volunteers to check in with, worded as its poster is. Staff text, so
 * in English. The address is the same every week, so a card keeps working.
 */
export function PremarketCodeCard({ url }: { url: string }) {
	const t = adminTranslations.en.today;

	return (
		<PortraitCard className="qr-card" data-kind="premarket_code" dir="ltr" lang="en">
			<p className="eyebrow">{translations.en.marketName}</p>
			<h1>{t.premarketPosterTitle}</h1>
			<CardQrCode url={url} label={t.premarketCode} sizeMm={42} />
			<p>{t.premarketPosterDescription}</p>
			<p className="url">{url}</p>
		</PortraitCard>
	);
}
