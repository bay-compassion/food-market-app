import { adminTranslations } from '../../adminLocales';
import type { QueuePlacement } from '../../services/guestAdmission';
import { TicketSplitButton } from './TicketSplitButton';

export type ReturnToQueueButtonProps = {
	disabled?: boolean;
	onReturn: (placement: QueuePlacement) => void;
};

/**
 * Puts a guest back in line. The button sends them to the back, which is where a no-show has
 * earned; the arrow beside it offers the front instead, for a guest called by mistake or one the
 * volunteer judges should not lose their turn.
 */
export function ReturnToQueueButton({ disabled, onReturn }: ReturnToQueueButtonProps) {
	const t = adminTranslations.en.queueDesk;
	const toBack = { label: t.returnToBack, disabled, onSelect: () => onReturn('end') };

	return (
		<TicketSplitButton
			className="return-to-queue"
			main={toBack}
			optionsLabel={t.returnOptions}
			options={[toBack, { label: t.returnToFront, disabled, onSelect: () => onReturn('next') }]}
			optionsDisabled={disabled}
		/>
	);
}
