import styled from '@emotion/styled';
import { useMemo } from 'react';

import { createQrCodeSvg } from '../../services/qrCode';
import { standbyUrl } from '../../services/standby';
import { useKioskLanguages } from './kiosk-languages';

/* A quiet zone of white all round, as a scanner needs, whatever the frame's own colors. */
const Code = styled.div`
	flex-shrink: 0;
	border-radius: var(--radius-lg);
	background: #fff;

	svg {
		display: block;
		width: 100%;
		height: auto;
	}
`;

/** The session's standby code as a QR code. The screen placing it sets its size and padding. */
export function StandbyQrCode({ code, className }: { code: string; className?: string }) {
	// The SVG comes from our own QR encoder, never from anything a guest typed.
	const svg = useMemo(() => createQrCodeSvg(standbyUrl(window.location.origin, code)), [code]);
	const { primary } = useKioskLanguages();

	return (
		<Code
			className={className}
			role="img"
			aria-label={primary.copy.standbyScan}
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}
