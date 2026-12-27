import styled from '@emotion/styled';
import { useId, useState, type ReactNode } from 'react';

const Item = styled.li`
	display: grid;
	border: 1.5px solid var(--color-border-soft);
	border-radius: var(--radius-md);
	background: var(--color-surface);

	&[data-open='true'] {
		border-color: var(--color-brand);
	}

	.toggle {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 64px;
		padding: 10px 12px 10px 16px;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: start;
		cursor: pointer;
	}

	.summary {
		display: grid;
		flex: 1;
		gap: 2px;
		min-width: 0;
	}

	.summary strong {
		font-size: 15px;
		overflow-wrap: anywhere;
	}

	.detail {
		color: var(--color-text-subtle);
		font-size: 13px;
	}

	.flag {
		color: var(--color-warning);
		font-size: 13px;
		font-weight: 700;
	}

	.toggle svg {
		flex-shrink: 0;
		color: var(--color-text-subtle);
		transition: transform 120ms;
	}

	&[data-open='true'] .toggle svg {
		transform: rotate(180deg);
	}

	.evidence {
		display: grid;
		gap: 12px;
		padding: 0 16px 14px;
	}
`;

export type DiagnosticRowProps = {
	title: string;
	/** Plain facts about the row. */
	details: string[];
	/** What makes it worth a look, if anything beyond being listed. */
	flag?: string | null;
	/** What the row is based on, shown once it is opened. */
	children: ReactNode;
};

/** One finding: a summary that opens onto the visits behind it. */
export function DiagnosticRow({ title, details, flag, children }: DiagnosticRowProps) {
	const [isOpen, setIsOpen] = useState(false);
	const evidenceId = useId();

	return (
		<Item data-open={isOpen}>
			<button
				type="button"
				className="toggle"
				aria-expanded={isOpen}
				aria-controls={isOpen ? evidenceId : undefined}
				onClick={() => setIsOpen(!isOpen)}
			>
				<span className="summary">
					<strong>{title}</strong>
					{flag ? <span className="flag">{flag}</span> : null}
					<span className="detail">{details.join(' · ')}</span>
				</span>
				<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
					<path
						d="M7 10l5 5 5-5"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
					/>
				</svg>
			</button>
			{isOpen ? (
				<div className="evidence" id={evidenceId}>
					{children}
				</div>
			) : null}
		</Item>
	);
}
