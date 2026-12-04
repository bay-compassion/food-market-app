import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import { useId } from 'react';

import { useTranslation } from '../../stores/react/use-translation';
import { OpenExternalIcon } from '../ui/icons/OpenExternalIcon';
import { type FoodMarketCity, mapUrl } from './other-food-markets';

const Cities = styled.div`
	display: grid;
	gap: 20px;

	a {
		color: var(--color-brand-dark);
	}
`;

const CityHeader = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 4px 12px;
	align-items: baseline;
	justify-content: space-between;
	margin-bottom: 8px;

	h3 {
		margin: 0;
		font-size: 20px;
	}

	a {
		display: inline-flex;
		gap: 4px;
		align-items: center;
		font-weight: 700;
	}
`;

const List = styled.ul`
	display: grid;
	gap: 10px;
	margin: 0;
	padding: 0;
	list-style: none;

	li {
		display: grid;
		gap: 2px;
		padding: 12px 16px;
		border: 1px solid var(--color-border-soft);
		border-radius: var(--radius-md);
	}

	strong {
		font-size: 17px;
	}
`;

/** One city's name, its link to the food bank's days and times, and the places it names there. */
const CityMarkets = observer(function CityMarkets({ city }: { city: FoodMarketCity }) {
	const copy = useTranslation().closureNotice;
	const headingId = useId();

	return (
		<section aria-labelledby={headingId}>
			<CityHeader>
				<h3 id={headingId}>{city.city}</h3>
				<a href={city.url} target="_blank" rel="noopener" aria-describedby={headingId}>
					{copy.cityLink}
					<OpenExternalIcon fontSize="small" />
				</a>
			</CityHeader>
			{city.markets.length ? (
				<List>
					{city.markets.map((market) => (
						<li key={market.name}>
							<strong>{market.name}</strong>
							<a href={mapUrl(market.address, city.city)} target="_blank" rel="noreferrer">
								{market.address}
							</a>
							{market.phone ? (
								<a href={`tel:${market.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
									{market.phone}
								</a>
							) : null}
						</li>
					))}
				</List>
			) : null}
		</section>
	);
});

/** Other places to get food, nearest city first, each with a link to its days and times. */
export function OtherFoodMarketList({ cities }: { cities: readonly FoodMarketCity[] }) {
	return (
		<Cities>
			{cities.map((city) => (
				<CityMarkets key={city.city} city={city} />
			))}
		</Cities>
	);
}
