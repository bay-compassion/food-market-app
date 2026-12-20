import styled from '@emotion/styled';

import { QrCard } from '../../../models/qr-card';

const { widthMm, heightMm } = QrCard.label;

/**
 * The upright label every QR code card prints on, at its real size in millimetres. In black only:
 * the printer is thermal, so a tint or a brand colour would come out as speckle, and a speckled
 * code may not scan. Wider at the top and bottom than at the sides: those are the ends of the label
 * as it feeds, which the LabelWriter can't print right up to (the name tag leaves the same room at
 * its left and right), while its head spans all but a millimetre of the width.
 *
 * A card stacks, top to bottom: the market's name (`.eyebrow`), a heading, the QR code, and
 * whatever text belongs to that card.
 */
export const PortraitCard = styled.figure`
	box-sizing: border-box;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 1.3mm;
	width: ${widthMm}mm;
	height: ${heightMm}mm;
	margin: 0;
	padding: 5mm 2.5mm;
	overflow: hidden;
	color: #000;
	background: #fff;
	font-family: var(--font-body);
	text-align: center;

	.eyebrow {
		margin: 0;
		font-family: var(--font-brand, var(--font-heading));
		font-size: 3mm;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	/* Arabic and Farsi lose their joins with letter spacing. */
	&[dir='rtl'] .eyebrow {
		letter-spacing: 0;
	}

	h1 {
		margin: 0;
		font-family: var(--font-heading);
		font-size: 4.4mm;
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: normal;
		text-transform: none;
	}

	p {
		margin: 0;
		font-size: 2.8mm;
		line-height: 1.25;
	}

	address {
		font-size: 2.9mm;
		font-style: normal;
		font-weight: 500;
		line-height: 1.25;
	}

	.url {
		font-size: 2.4mm;
		overflow-wrap: anywhere;
	}

	/* What a card puts at its foot, such as the day a standby code is for. */
	.foot {
		margin-top: auto;
		font-weight: 700;
	}
`;
