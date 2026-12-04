import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';

import { useTranslation } from '../../stores/react/use-translation';
import { OpenExternalIcon } from '../ui/icons/OpenExternalIcon';
import { foodBankFinderUrl, foodBankPhone, foodBankPhoneHref } from './other-food-markets';

const Card = styled.div`
	display: grid;
	gap: 12px;
	padding: 14px 20px 20px;
	border-radius: var(--radius-md);
	background: var(--color-surface-soft);
	line-height: 1.5;

	a {
		color: var(--color-brand-dark);
		font-weight: 700;
	}
`;

const FinderLink = styled.a`
	display: inline-flex;
	gap: 6px;
	align-items: center;
	font-size: 18px;
`;

/**
 * The food bank's own search and phone line, which know every site's current days and times. Shown
 * above the city list because it covers every city, not only the ones the page names.
 */
export const FoodBankFinder = observer(function FoodBankFinder() {
	const copy = useTranslation().closureNotice;

	return (
		<Card>
			<p>{copy.foodBankIntro}</p>
			<FinderLink href={foodBankFinderUrl} target="_blank" rel="noopener">
				{copy.finderLink}
				<OpenExternalIcon fontSize="small" />
			</FinderLink>
			<p>
				{copy.callFoodBank}
				<br />
				<a href={foodBankPhoneHref} dir="ltr">
					{foodBankPhone}
				</a>
			</p>
			<p>{copy.checkBeforeYouGo}</p>
		</Card>
	);
});
