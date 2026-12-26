import styled from '@emotion/styled';
import { Button, TextField } from '@mui/material';
import { observer } from 'mobx-react-lite';
import { useId } from 'react';

import { adminTranslations } from '../../adminLocales';
import { isLocale, languages } from '../../locales';
import { isQrCardKind, maxQrCardCopies, qrCardKinds } from '../../services/print-jobs';
import { useRootStore } from '../../stores/react/store-context';

const Form = styled.form`
	display: grid;
	gap: 12px;
	padding-top: 12px;
	border-top: 1px solid var(--color-border-soft);

	h3 {
		margin: 0;
		color: var(--color-brand-dark);
		font-family: var(--font-heading);
		font-size: 16px;
		font-weight: 700;
	}

	.fields {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 12px;
	}

	.fields > :first-of-type {
		grid-column: 1 / -1;
	}

	.hint {
		margin: 0;
		color: var(--color-text-subtle);
		font-size: 13px;
	}

	button {
		justify-self: start;
	}
`;

/**
 * Prints QR code cards on the label printer, standing upright: a market flyer for guests when the
 * paper ones run out, the premarket's code, or the session's standby code. For admins
 * and team leaders, though anyone running the queue can open the codes on a screen; disabled, saying why, while the
 * station is offline. Native selects, so a phone shows its own picker.
 */
export const PrintQrCards = observer(function PrintQrCards() {
	const t = adminTranslations.en.qrCards;
	const { admin } = useRootStore();
	const cards = admin.qrCards;
	const online = admin.printStationOnline;
	const headingId = useId();
	const hintId = useId();

	if (online === null || !admin.can('manage:sessions')) {
		return null;
	}

	return (
		<Form
			aria-labelledby={headingId}
			onSubmit={(event) => {
				event.preventDefault();
				void cards.send();
			}}
		>
			<h3 id={headingId}>{t.title}</h3>
			<p>{t.help}</p>
			<div className="fields">
				<TextField
					select
					label={t.card}
					value={cards.kind}
					onChange={({ target }) => isQrCardKind(target.value) && cards.chooseKind(target.value)}
					slotProps={{ select: { native: true } }}
				>
					{qrCardKinds.map((kind) => (
						<option key={kind} value={kind}>
							{t.kinds[kind]}
						</option>
					))}
				</TextField>
				<TextField
					select
					label={t.language}
					value={cards.locale}
					disabled={!cards.hasLanguage}
					helperText={cards.hasLanguage ? undefined : t.premarketInEnglish}
					onChange={({ target }) => isLocale(target.value) && cards.chooseLocale(target.value)}
					slotProps={{ select: { native: true } }}
				>
					{languages.map(({ code, label, englishLabel }) => (
						<option key={code} value={code}>
							{label === englishLabel ? label : `${englishLabel} · ${label}`}
						</option>
					))}
				</TextField>
				<TextField
					type="number"
					label={t.copies}
					value={cards.copies}
					onChange={({ target }) => cards.chooseCopies(Number(target.value))}
					slotProps={{ htmlInput: { min: 1, max: maxQrCardCopies, inputMode: 'numeric' } }}
				/>
			</div>
			<Button
				type="submit"
				variant="outlined"
				aria-describedby={online ? undefined : hintId}
				disabled={!online || cards.isSending}
			>
				{t.print}
			</Button>
			{online ? null : (
				<p className="hint" id={hintId}>
					{t.offline}
				</p>
			)}
		</Form>
	);
});
