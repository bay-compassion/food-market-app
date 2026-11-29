import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../adminLocales';
import type { SessionInput } from '../../services/schedule-payload';
import { useScheduleStore } from '../../stores/react/use-schedule-store';
import { ScheduleFormDialog } from './ScheduleFormDialog';
import { useScheduleConfirm } from './use-schedule-confirm';

/** Which form is open: the pattern, a new one-off session, or an existing session. */
export type ScheduleEditor =
	| { kind: 'pattern' }
	| { kind: 'one-off' }
	| { kind: 'edit'; sessionId: string };

export type ScheduleEditorDialogProps = {
	editor: ScheduleEditor;
	onClose: () => void;
};

/**
 * The pattern, one-off, and edit-session forms: what each starts from, and the confirmation each
 * save needs before it replaces the next session.
 */
export const ScheduleEditorDialog = observer(function ScheduleEditorDialog({
	editor,
	onClose,
}: ScheduleEditorDialogProps) {
	const t = adminTranslations.en;
	const schedule = useScheduleStore();
	const confirm = useScheduleConfirm();

	async function submit(value: SessionInput) {
		let saved: boolean;

		if (editor.kind === 'pattern') {
			const { date, ...template } = value;

			if (
				schedule.pattern &&
				schedule.savingPatternReplacesPending &&
				!(await confirm(t.scheduleConfirmReplacePending, t.scheduleConfirmReplacePendingDetails))
			) {
				return;
			}

			saved = await schedule.savePattern({ ...template, startsOn: date });
		} else if (editor.kind === 'one-off') {
			if (
				schedule.unfinishedSession &&
				!(await confirm(
					t.scheduleConfirmReplaceWithOneOff,
					t.scheduleConfirmReplaceWithOneOffDetails,
				))
			) {
				return;
			}

			saved = await schedule.addOneOff(value);
		} else {
			saved = await schedule.updateSession(editor.sessionId, value);
		}

		if (saved) {
			onClose();
		}
	}

	const initial =
		editor.kind === 'edit'
			? schedule.sessionInputFor(editor.sessionId)
			: editor.kind === 'pattern' && schedule.patternInput
				? { ...schedule.patternInput, date: schedule.patternInput.startsOn }
				: { ...schedule.templateDefaults, date: schedule.selectedDate ?? schedule.today ?? '' };

	if (!initial) {
		return null;
	}

	return (
		<ScheduleFormDialog
			title={
				editor.kind === 'pattern'
					? t.schedulePatternDialogTitle
					: editor.kind === 'one-off'
						? t.scheduleOneOffDialogTitle
						: t.scheduleSessionDialogTitle
			}
			dateLabel={editor.kind === 'pattern' ? t.scheduleStartsOn : t.scheduleDate}
			initial={initial}
			busy={schedule.isBusy}
			onSubmit={(value) => void submit(value)}
			onClose={onClose}
		/>
	);
});
