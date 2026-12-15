import styled from '@emotion/styled';
import { Button } from '@mui/material';
import { observer } from 'mobx-react-lite';
import { useEffect, useRef } from 'react';

import { useRootStore } from '../../../stores/react/store-context';
import { useTranslation } from '../../../stores/react/use-translation';
import { OpenExternalIcon } from '../../ui/icons/OpenExternalIcon';

/** The federal government's charts of how long food keeps and the temperatures that make it safe. */
const foodSafetyChartsUrl = 'https://www.foodsafety.gov/food-safety-charts';

/**
 * The food bank's poster "Is My Food Okay to Eat?": how long common foods keep past their date
 * labels. It exists in English and Spanish; every other language gets the English one.
 */
const bestByPosterUrl = {
	en: 'https://www.foodbankccs.org/wp-content/uploads/2025/05/Informational-Poster-Best-by-dates_FINAL-web.pdf',
	es: 'https://www.foodbankccs.org/wp-content/uploads/2025/09/Informational-Poster-Best-by-dates_Spanish-11x17-web.pdf',
};

const Statement = styled.section`
	display: grid;
	gap: 14px;

	h2 {
		margin: 0;
		font-family: var(--font-heading);
		font-size: 29px;
		letter-spacing: var(--tracking-heading);
		text-transform: uppercase;
		color: var(--color-text);
	}

	h2:focus {
		outline: none;
	}

	p {
		margin: 0;
		color: var(--color-text);
		font-size: 17px;
		line-height: 1.55;
	}

	.further-reading {
		display: grid;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 17px;
		line-height: 1.45;
	}

	/* The icon follows the link's last word, however the text wraps. */
	.further-reading svg {
		margin-inline-start: 4px;
		vertical-align: -4px;
	}

	.confirmation {
		padding-top: 14px;
		border-top: 1px solid var(--color-border-soft);
		font-weight: 700;
	}

	.asked-again {
		color: var(--color-brand);
		font-size: 15px;
		font-weight: 700;
	}

	button {
		min-height: 52px;
		margin-top: 4px;
	}
`;

/** The statement itself, set apart in a card like the saved household's. */
const Card = styled.div`
	display: grid;
	gap: 14px;
	padding: 16px;
	border: 2px solid var(--color-brand);
	border-radius: var(--radius-md);
	background: var(--color-surface-soft);
`;

/**
 * The statement a guest accepts before entering the lottery or joining standby, in place of the
 * form until they tap "I Understand". Accepting only marks it to be sent with the entry: nothing
 * is recorded unless the entry goes through.
 */
export const AcknowledgementStep = observer(function AcknowledgementStep({
	heading,
}: {
	/** Overrides "Before You Enter the Lottery", for standby. */
	heading?: string;
}) {
	const t = useTranslation();
	const copy = t.guestView.forms.acknowledgement;
	const { registration, translations } = useRootStore();
	const posterUrl = translations.locale === 'es' ? bestByPosterUrl.es : bestByPosterUrl.en;
	const { askedAgain } = registration.acknowledgement;
	const headingRef = useRef<HTMLHeadingElement>(null);

	// Shown again after "Join" was refused, it replaces the form under the guest's finger: move focus
	// to it so a screen reader says why.
	useEffect(() => {
		if (askedAgain) {
			headingRef.current?.focus();
		}
	}, [askedAgain]);

	return (
		<Statement aria-labelledby="acknowledgement-heading">
			{askedAgain ? (
				<p className="asked-again" role="alert">
					{copy.askedAgain}
				</p>
			) : null}
			<Card>
				<h2 id="acknowledgement-heading" ref={headingRef} tabIndex={-1}>
					{heading ?? copy.heading}
				</h2>
				<p>{copy.program}</p>
				<p>{copy.rescuedFood}</p>
				<p>{copy.checkItems}</p>
				<ul className="further-reading">
					<li>
						<ExternalLink href={posterUrl}>{copy.bestByPosterLink}</ExternalLink>
					</li>
					<li>
						<ExternalLink href={foodSafetyChartsUrl}>{copy.foodSafetyLink}</ExternalLink>
					</li>
				</ul>
				<p className="confirmation">{copy.confirmation}</p>
			</Card>
			<Button size="large" fullWidth onClick={() => registration.acknowledgement.accept()}>
				{copy.confirm}
			</Button>
		</Statement>
	);
});

/** A link that opens another site in a new tab, marked with the icon that says so. */
function ExternalLink({ href, children }: { href: string; children: string }) {
	return (
		<a href={href} target="_blank" rel="noopener">
			{children}
			<OpenExternalIcon fontSize="small" />
		</a>
	);
}
