import styled from '@emotion/styled';
import { useMemo } from 'react';

import { createQrCodeSvg } from '../../../services/qrCode';

/*
 * The SVG brings its own white quiet zone. Sized in millimetres, per card: the standby code carries
 * a signature, so it is the densest and gets the most of the label's width.
 */
const Code = styled.div<{ sizeMm: number }>`
	flex: none;
	width: ${({ sizeMm }) => sizeMm}mm;
	background: #fff;

	svg {
		display: block;
		width: 100%;
		height: auto;
	}
`;

/** A card's QR code for `url`, an address the app builds, never one anybody typed. */
export function CardQrCode({ url, label, sizeMm }: { url: string; label: string; sizeMm: number }) {
	const svg = useMemo(() => createQrCodeSvg(url), [url]);

	return (
		<Code
			className="qr"
			sizeMm={sizeMm}
			role="img"
			aria-label={label}
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}
