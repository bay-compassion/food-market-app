import type { QrCard } from '../../../models/qr-card';
import { MarketFlyerCard } from './MarketFlyerCard';
import { PremarketCodeCard } from './PremarketCodeCard';
import { StandbyCodeCard } from './StandbyCodeCard';

/**
 * The QR code card the print station is printing, laid out upright at the label's real size. The
 * address is built on `origin`, the station's own, as the posters build theirs.
 */
export function QrCardLabel({ card, origin }: { card: QrCard; origin: string }) {
	const url = card.urlAt(origin);

	if (!url) {
		return null;
	}

	switch (card.kind) {
		case 'premarket_code':
			return <PremarketCodeCard url={url} />;
		case 'standby_code':
			return <StandbyCodeCard card={card} url={url} />;
		case 'market_flyer':
			return <MarketFlyerCard card={card} url={url} />;
	}
}
