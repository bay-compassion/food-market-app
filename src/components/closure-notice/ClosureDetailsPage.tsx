import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import { useLayoutEffect } from 'react';
import { useNavigate } from 'react-router';

import { useRootStore } from '../../stores/react/store-context';
import { useTranslation } from '../../stores/react/use-translation';
import { NextRegistrationDetails } from '../guest-view/status-card/NextRegistrationDetails';
import { BackButton } from '../ui/BackButton';
import { FoodBankFinder } from './FoodBankFinder';
import { foodMarketCities } from './other-food-markets';
import { OtherFoodMarketList } from './OtherFoodMarketList';

const Page = styled.section`
	display: grid;
	gap: 24px;
	width: min(100% - 36px, 560px);
	margin: 0 auto;
	padding: 24px 0 48px;
`;

const Heading = styled.h1`
	color: var(--color-brand);
`;

const SectionHeading = styled.h2`
	margin-bottom: 10px;
	color: var(--color-brand);
	font-family: var(--font-heading);
	font-size: 22px;
	text-transform: uppercase;
`;

const Days = styled.ul`
	display: grid;
	gap: 6px;
	margin: 0;
	padding: 0;
	list-style: none;
	color: var(--color-error);
	font-family: var(--font-heading);
	font-size: 24px;
	font-weight: 700;
	line-height: 1.2;
`;

const Details = styled.div`
	display: grid;
	gap: 12px;
	line-height: 1.5;
`;

const MarketsSection = styled.section`
	display: grid;
	gap: 16px;

	h2 {
		margin-bottom: 0;
	}
`;

const Next = styled.div`
	padding: 14px 20px 20px;
	border-radius: var(--radius-md);
	background: var(--color-surface-soft);
`;

/**
 * Why the market is closed and what to do instead: the closed days, each reason's notice, when
 * registration opens next, and other places to get food: the food bank's finder and phone line,
 * then nearby places by city. A guest reaches it from the home screen's notice; with nothing closed
 * it says when the market opens next and where else to find food.
 */
export const ClosureDetailsPage = observer(function ClosureDetailsPage() {
	const t = useTranslation();
	const { session, translations } = useRootStore();
	const navigate = useNavigate();
	const copy = t.closureNotice;
	const notice = session.closureNotice;

	// Reached from the home screen part-way down; open at the top.
	useLayoutEffect(() => {
		window.scrollTo({ top: 0, behavior: 'instant' });
	}, []);

	return (
		<Page aria-labelledby="closure-heading" lang={translations.locale}>
			<BackButton label={t.backToGuest} onClick={() => void navigate('/')} />
			<Heading id="closure-heading">{copy.pageTitle}</Heading>

			{notice.isEmpty ? null : (
				<section aria-labelledby="closure-days-heading">
					<SectionHeading id="closure-days-heading">{copy.daysHeading}</SectionHeading>
					<Days>
						{notice.days(translations.locale).map((day) => (
							<li key={day}>{day}</li>
						))}
					</Days>
				</section>
			)}

			{notice.reasons.map((reason) => (
				<Details key={reason}>
					<p>
						<strong>{copy.reasons[reason].summary}</strong>
					</p>
					{copy.reasons[reason].details.map((paragraph) => (
						<p key={paragraph}>{paragraph}</p>
					))}
				</Details>
			))}

			<Next>
				<NextRegistrationDetails variant="lead" />
			</Next>

			<MarketsSection aria-labelledby="closure-markets-heading">
				<SectionHeading id="closure-markets-heading">{copy.otherMarketsHeading}</SectionHeading>
				<FoodBankFinder />
				<OtherFoodMarketList cities={foodMarketCities} />
			</MarketsSection>
		</Page>
	);
});
