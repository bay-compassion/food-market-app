import styled from '@emotion/styled';

import type { OtherFoodMarket } from './other-food-markets';

const List = styled.ul`
	display: grid;
	gap: 12px;
	margin: 0;
	padding: 0;
	list-style: none;

	li {
		display: grid;
		gap: 2px;
		padding: 14px 18px;
		border: 1px solid var(--color-border-soft);
		border-radius: var(--radius-md);
	}

	strong {
		font-size: 18px;
	}

	a {
		color: var(--color-brand-dark);
	}
`;

/** The other places to get food, each with its address and, where known, a map and phone link. */
export function OtherFoodMarketList({ markets }: { markets: readonly OtherFoodMarket[] }) {
	return (
		<List>
			{markets.map((market) => (
				<li key={market.name}>
					<strong>{market.name}</strong>
					{market.mapUrl ? (
						<a href={market.mapUrl} target="_blank" rel="noreferrer">
							{market.address}
						</a>
					) : (
						<span>{market.address}</span>
					)}
					{market.phone ? (
						<a href={`tel:${market.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
							{market.phone}
						</a>
					) : null}
				</li>
			))}
		</List>
	);
}
