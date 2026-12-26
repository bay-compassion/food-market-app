import { keyframes } from '@emotion/react';
import styled from '@emotion/styled';

import type { QueueBoard } from '../../models/queue-board';
import { boardColumns } from './board-columns';
import { Bilingual, useKioskLanguages } from './kiosk-languages';
import { KioskHeader } from './KioskHeader';
import { LanguageIndicator } from './LanguageIndicator';
import { StandbyCodePanel } from './StandbyCodePanel';
import { UnclaimedNumbers } from './UnclaimedNumbers';

const announce = keyframes`
	0%, 100% { color: var(--color-on-brand); transform: scale(1); }
	50% { color: var(--color-focus); transform: scale(1.06); }
`;

/* The "Already Called" panel keeps its place even while empty, so the board doesn't jump sideways
   the moment the first unclaimed number lands in it. */
const Layout = styled.div`
	display: grid;
	flex: 1;
	grid-template-columns: ${boardColumns.template};
	grid-template-rows: minmax(0, 1fr);
	gap: ${boardColumns.gap};
	min-height: 0;

	@media (orientation: portrait) {
		grid-template-columns: 1fr;
		grid-template-rows: minmax(0, 3fr) minmax(0, 2fr);

		/* The code needs room under the numbers already called, so the one being called gives some up. */
		&[data-standby] {
			grid-template-rows: minmax(0, 3fr) minmax(0, 4fr);

			strong > span:first-of-type {
				font-size: clamp(6rem, 32vmin, 26rem);
			}

			strong[data-native] > span:first-of-type {
				font-size: clamp(5rem, 23vmin, 20rem);
			}

			strong > span + span {
				font-size: clamp(3rem, 13vmin, 12rem);
			}
		}
	}
`;

/* The numbers keep a bounded height, since they measure how many of themselves fit. */
const Side = styled.div`
	display: grid;
	grid-template-rows: minmax(0, 1fr) auto;
	gap: 3vmin;
	min-height: 0;
`;

const NowCalling = styled.section`
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	text-align: center;

	h1,
	p {
		/* Explicit, so a right-to-left second line stays centred under the English. */
		text-align: center;
	}

	h1 {
		margin: 0;
		font-size: clamp(2rem, 7vmin, 6rem);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	strong {
		display: flex;
		flex-direction: column;
		align-items: center;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		animation: ${announce} 1.2s ease-in-out 3;

		@media (prefers-reduced-motion: reduce) {
			animation: none;
		}
	}

	/* Shrinks to make room when the language's own digits sit underneath. */
	strong > span:first-of-type {
		font-size: clamp(8rem, 42vmin, 36rem);
	}

	strong[data-native] > span:first-of-type {
		font-size: clamp(6rem, 30vmin, 26rem);
	}

	/* Roboto has no Arabic-script digits, so these come from a fallback font, which may have no bold
	   face; base.css turns synthesis off globally, which would leave them thin across the room. */
	strong > span + span {
		margin-top: 1vmin;
		font-size: clamp(4rem, 18vmin, 16rem);
		font-synthesis: weight;
	}

	p {
		margin: 4vmin 0 0;
		font-size: clamp(1.5rem, 5vmin, 4rem);
		font-weight: 500;
	}
`;

const Footer = styled.footer`
	padding-top: 3vmin;
`;

export type KioskBoardProps = {
	board: QueueBoard;
	/** The latest read failed; the board on screen is the last one that succeeded. */
	reconnecting: boolean;
	/** Puts the standby code, once standby opens, under the numbers called earlier. */
	showStandbyCode?: boolean;
};

/**
 * The room display while numbers are being called: the number called now, filling most of the
 * screen, and beside it the numbers called earlier that have not come to the table yet.
 *
 * Every line is English with the rotating language under it. The number is keyed on itself so its
 * highlight replays each time a new one is called — the flash across the room is what makes a
 * guest look up. While the rotating language is Arabic or Farsi it is also written in that
 * language's own digits, since guests read one set or the other but not always both.
 */
export function KioskBoard({ board, reconnecting, showStandbyCode = false }: KioskBoardProps) {
	const { secondary } = useKioskLanguages();
	const native = secondary?.numerals.hasNativeDigits ? secondary : null;
	const { nowCalling, stillWaitingFor } = board;
	const standbyCode = showStandbyCode ? board.standbyCode : null;
	// A new language can change every tile's size, so start the fitting over.
	const unclaimed = (
		<UnclaimedNumbers
			key={secondary?.locale ?? 'en'}
			numbers={stillWaitingFor}
			compact={standbyCode !== null}
		/>
	);

	return (
		<>
			<KioskHeader
				status={
					reconnecting ? (
						<span role="status">
							<Bilingual text={(copy) => copy.reconnecting} />
						</span>
					) : null
				}
				end={
					<Bilingual
						text={(copy, numerals) =>
							copy.waitingCount.replace('{count}', numerals.inline(board.waitingCount))
						}
					/>
				}
			/>
			<Layout data-standby={standbyCode ? true : undefined}>
				<NowCalling aria-live="polite">
					<h1>
						<Bilingual text={(copy) => copy.nowCalling} />
					</h1>
					{nowCalling === null ? (
						<p>
							<Bilingual text={(copy) => copy.nowCallingNone} />
						</p>
					) : (
						<strong key={nowCalling.label} data-native={native ? true : undefined}>
							<span>{nowCalling.label}</span>
							{native ? (
								<span lang={native.locale}>
									{nowCalling.format((value) => native.numerals.nativeOf(value) ?? String(value))}
								</span>
							) : null}
						</strong>
					)}
				</NowCalling>
				{standbyCode ? (
					<Side>
						{unclaimed}
						<StandbyCodePanel code={standbyCode} />
					</Side>
				) : (
					unclaimed
				)}
			</Layout>
			<Footer>
				<LanguageIndicator />
			</Footer>
		</>
	);
}
