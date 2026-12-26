import styled from '@emotion/styled';

import { Bilingual } from './kiosk-languages';
import { KioskHeader } from './KioskHeader';
import { LanguageIndicator } from './LanguageIndicator';
import { StandbyQrCode } from './StandbyQrCode';

const Layout = styled.section`
	display: flex;
	flex: 1;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 4vmin;
	text-align: center;

	h1 {
		margin: 0;
		/* Sized to the screen's width so the English line fits on one line on any iPad. */
		font-size: clamp(1.4rem, 4.4vw, 4.5rem);
		font-weight: 700;
		line-height: 1.2;
		text-align: center;
	}

	/* The English line never wraps; the rotating language under it may. */
	h1 > span:first-of-type {
		white-space: nowrap;
	}

	h1 > span:not(:first-of-type) {
		max-width: 32ch;
		margin-inline: auto;
	}
`;

const Code = styled(StandbyQrCode)`
	width: min(60vmin, 80vw);
	padding: 3vmin;
`;

/**
 * What a standby iPad shows once standby has opened: the session's code, as a QR code a guest scans
 * with their own phone to pull a ticket, under a line saying what it is for. The code is the same
 * all session; see `docs/standby.md`.
 */
export function StandbyCodeScreen({ code }: { code: string }) {
	return (
		<>
			<KioskHeader />
			<Layout>
				<h1>
					<Bilingual text={(copy) => copy.standbyScan} />
				</h1>
				<Code code={code} />
			</Layout>
			<LanguageIndicator />
		</>
	);
}
