import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../adminLocales';
import type { KioskStore } from '../../stores/kiosk.store';
import { useFullscreen } from '../hooks/use-fullscreen';
import { QrCodeIcon } from '../ui/icons/QrCodeIcon';
import { FullscreenGlyph } from './FullscreenGlyph';
import { useKioskLanguages } from './kiosk-languages';

/* Out of the board's layout, in the bottom corners either side of the language row, and quiet: for
   whoever sets the display up, not for the room. */
const Controls = styled.div`
	font-size: clamp(1rem, 2.5vmin, 1.5rem);

	button {
		position: fixed;
		right: 2vmin;
		bottom: 2vmin;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5em;
		border: 1px solid currentColor;
		border-radius: var(--radius-pill);
		background: transparent;
		color: inherit;
		font-size: inherit;
		opacity: 0.7;
		cursor: pointer;
	}

	button:hover,
	button:focus-visible {
		opacity: 1;
	}

	button[aria-pressed] {
		right: auto;
		left: 2vmin;
	}

	button[aria-pressed='true'] {
		border-color: var(--color-on-brand);
		background: var(--color-on-brand);
		color: var(--color-brand-dark);
	}
`;

export type KioskControlsProps = {
	/** Offers the standby code switch. Left out on a screen the code can't be added to. */
	store?: KioskStore;
};

/**
 * The display's setup buttons: showing the standby code on the board, and going full screen. They go
 * away once the display is full screen, since nobody in the room should see them; Escape brings the
 * browser back, and the buttons with it.
 *
 * Just glyphs, with their names in English for assistive tech: setup controls, not lines for the
 * room.
 */
export const KioskControls = observer(function KioskControls({ store }: KioskControlsProps) {
	const { primary } = useKioskLanguages();
	const { supported, active, enter } = useFullscreen();

	if (active) {
		return null;
	}

	const standbyLabel = adminTranslations.en.kioskUnlock.standbyToggle;

	return (
		<Controls>
			{store ? (
				<button
					type="button"
					aria-label={standbyLabel}
					title={standbyLabel}
					aria-pressed={store.showsStandbyCode}
					onClick={() => store.toggleStandbyCode()}
				>
					<QrCodeIcon sx={{ fontSize: '1.25em' }} />
				</button>
			) : null}
			{supported ? (
				<button type="button" aria-label={primary.copy.fullscreen} onClick={enter}>
					<FullscreenGlyph />
				</button>
			) : null}
		</Controls>
	);
});
