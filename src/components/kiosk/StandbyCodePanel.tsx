import styled from '@emotion/styled';

import { StandbyQrCode } from './StandbyQrCode';

const Panel = styled.div`
	display: flex;
	justify-content: center;
	padding: 2vmin;
	border-radius: var(--radius-lg);
	background: rgb(255 255 255 / 8%);
`;

const Code = styled(StandbyQrCode)`
	width: 28vmin;
	padding: 1.5vmin;
`;

/**
 * The standby code on the board itself, for a display by the queue desk: guests joining standby scan
 * it there with their own phones. Just the code, with no words beside it, since the worker at the
 * desk tells them to scan it. See `docs/standby.md`.
 */
export function StandbyCodePanel({ code }: { code: string }) {
	return (
		<Panel>
			<Code code={code} />
		</Panel>
	);
}
