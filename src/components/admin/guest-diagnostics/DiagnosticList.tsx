import styled from '@emotion/styled';
import { Button } from '@mui/material';
import type { ReactNode } from 'react';

import { adminTranslations } from '../../../adminLocales';

const List = styled.ul`
	display: grid;
	gap: 10px;
	margin: 0;
	padding: 0;
	list-style: none;
`;

const Failure = styled.div`
	display: grid;
	gap: 10px;
	justify-items: start;

	p {
		margin: 0;
	}
`;

export type DiagnosticListProps<T> = {
	label: string;
	/** The findings; `null` until they have been read. */
	items: readonly T[] | null;
	failed: boolean;
	onRetry: () => void;
	/** What to say when nothing was found. */
	empty: string;
	/** Renders one finding, as a keyed `DiagnosticRow`. */
	children: (item: T) => ReactNode;
};

/** A check's findings, or why there are none to show: still loading, failed, or nothing found. */
export function DiagnosticList<T>({
	label,
	items,
	failed,
	onRetry,
	empty,
	children,
}: DiagnosticListProps<T>) {
	const t = adminTranslations.en.guestDiagnostics;

	if (failed) {
		return (
			<Failure>
				<p role="alert">{t.loadFailed}</p>
				<Button type="button" onClick={onRetry}>
					{t.retry}
				</Button>
			</Failure>
		);
	}

	if (items === null) {
		return (
			<p className="empty-state" role="status">
				{t.loading}
			</p>
		);
	}

	return items.length === 0 ? (
		<p className="empty-state">{empty}</p>
	) : (
		<List aria-label={label}>{items.map((item) => children(item))}</List>
	);
}
