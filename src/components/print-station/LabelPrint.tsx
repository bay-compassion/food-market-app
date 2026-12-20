import { css, Global } from '@emotion/react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import type { LabelSize } from '../../stores/print-station.store';

/**
 * While the print station has a label to print, printing the page prints that label and nothing
 * else: the page is the label's size with no margins, and everything on it but the label is
 * hidden. Mounted only while a label is waiting, so these rules never apply to any other screen.
 */
const printOnlyTheLabel = ({ widthMm, heightMm }: LabelSize) => css`
	@page {
		size: ${widthMm}mm ${heightMm}mm;
		margin: 0;
	}

	@media print {
		html,
		body {
			margin: 0;
			padding: 0;
			background: #fff;
		}

		body > :not(.label-print) {
			display: none !important;
		}
	}

	@media screen {
		.label-print {
			display: none;
		}
	}
`;

/**
 * A name tag or a QR code card at its real size, laid out for the label printer. It sits directly
 * in `<body>` so the print rules can hide every other part of the page.
 */
export function LabelPrint({ size, children }: { size: LabelSize; children: ReactNode }) {
	return createPortal(
		<div className="label-print">
			<Global styles={printOnlyTheLabel(size)} />
			{children}
		</div>,
		document.body,
	);
}
