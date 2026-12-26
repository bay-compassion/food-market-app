import styled from '@emotion/styled';
import { Button, TextField } from '@mui/material';
import { observer } from 'mobx-react-lite';
import { useEffect, useId } from 'react';

import { adminTranslations } from '../../adminLocales';
import { useRootStore } from '../../stores/react/store-context';

const Form = styled.form`
	display: grid;
	gap: 16px;
	margin-top: 18px;

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
`;

/**
 * Writes a link to the NFC sticker inside the "Tap Here" placard (`signage/tap-placard`). Part of
 * the Dev Mode screen, so only a worker holding `manage:demo-data` is offered it. Where the browser
 * has no Web NFC, which is everywhere but Chrome on Android, it says what to use instead.
 */
export const NfcTagWriter = observer(function NfcTagWriter() {
	const t = adminTranslations.en.nfcTag;
	const { nfcTag } = useRootStore().admin;
	const headingId = useId();

	// Leaving the screen stops the wait, so a tag touched later isn't written by surprise.
	useEffect(() => () => nfcTag.cancel(), [nfcTag]);

	return (
		<section className="admin-section action-card" aria-labelledby={headingId}>
			<h2 id={headingId}>{t.title}</h2>
			<p>{t.intro}</p>
			{nfcTag.isSupported ? (
				<Form
					onSubmit={(event) => {
						event.preventDefault();
						void nfcTag.write();
					}}
				>
					<TextField
						label={t.link}
						value={nfcTag.url}
						disabled={nfcTag.isWaitingForTag}
						error={!nfcTag.link}
						helperText={nfcTag.link ? undefined : t.invalidLink}
						onChange={({ target }) => nfcTag.chooseUrl(target.value)}
						slotProps={{ htmlInput: { inputMode: 'url', autoCapitalize: 'none' } }}
					/>
					<p role="status">{nfcTag.isWaitingForTag ? t.waiting : null}</p>
					<div className="actions">
						<Button
							type="submit"
							variant="outlined"
							disabled={!nfcTag.link || nfcTag.isWaitingForTag}
						>
							{t.write}
						</Button>
						{nfcTag.isWaitingForTag ? (
							<Button type="button" variant="outlined" onClick={() => nfcTag.cancel()}>
								{adminTranslations.en.cancel}
							</Button>
						) : null}
					</div>
				</Form>
			) : (
				<p>{t.unsupported}</p>
			)}
		</section>
	);
});
