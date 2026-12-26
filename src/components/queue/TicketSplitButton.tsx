import styled from '@emotion/styled';
import { Menu, MenuItem } from '@mui/material';
import { useId, useState } from 'react';

export type TicketSplitButtonOption = {
	label: string;
	disabled?: boolean;
	onSelect: () => void;
};

export type TicketSplitButtonProps = {
	className?: string;
	/** The likely choice, which the wide half runs in one tap. */
	main: TicketSplitButtonOption;
	/** Names the arrow, which has no text of its own. */
	optionsLabel: string;
	/** What the arrow's menu lists. */
	options: TicketSplitButtonOption[];
	/** Disables the arrow. The main half and each option say for themselves whether they wait. */
	optionsDisabled?: boolean;
	/** Fills both halves, as the ticket's likely next step. */
	primary?: boolean;
};

/**
 * One pill split in two. The pill shape and colors come from the action row around it; this only
 * squares off the inner edges so the halves read as one control.
 */
const Group = styled.div`
	display: inline-flex;
	gap: 2px;

	&& > button:first-of-type {
		border-start-end-radius: 0;
		border-end-end-radius: 0;
	}

	&& > button:last-of-type {
		padding: 0 12px;
		border-start-start-radius: 0;
		border-end-start-radius: 0;
	}
`;

function ArrowDown() {
	return (
		<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none">
			<path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
		</svg>
	);
}

/** An action in a ticket's row, with its less usual variations behind the arrow beside it. */
export function TicketSplitButton({
	className,
	main,
	optionsLabel,
	options,
	optionsDisabled,
	primary,
}: TicketSplitButtonProps) {
	const menuId = useId();
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	const fill = primary ? 'primary' : undefined;

	return (
		<Group className={className}>
			<button type="button" className={fill} disabled={main.disabled} onClick={main.onSelect}>
				{main.label}
			</button>
			<button
				type="button"
				className={fill}
				aria-label={optionsLabel}
				aria-haspopup="menu"
				aria-controls={anchor ? menuId : undefined}
				aria-expanded={anchor ? 'true' : undefined}
				disabled={optionsDisabled}
				onClick={(event) => setAnchor(event.currentTarget)}
			>
				<ArrowDown />
			</button>
			<Menu
				id={menuId}
				anchorEl={anchor}
				open={anchor !== null}
				onClose={() => setAnchor(null)}
				anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
				transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
				// Above the ticket sheet it opens from, which is itself a modal drawer.
				sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
			>
				{options.map(({ label, disabled, onSelect }) => (
					<MenuItem
						key={label}
						disabled={disabled}
						onClick={() => {
							setAnchor(null);
							onSelect();
						}}
					>
						{label}
					</MenuItem>
				))}
			</Menu>
		</Group>
	);
}
