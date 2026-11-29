import { Button, Chip } from '@mui/material';
import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../adminLocales';
import { useScheduleStore } from '../../stores/react/use-schedule-store';

export type ScheduleToolbarProps = {
	onAddPattern: () => void;
	onAddOneOff: () => void;
};

/** The Schedule tab's buttons, the selected-date chip, and why a one-off can't be added. */
export const ScheduleToolbar = observer(function ScheduleToolbar({
	onAddPattern,
	onAddOneOff,
}: ScheduleToolbarProps) {
	const t = adminTranslations.en;
	const schedule = useScheduleStore();
	const oneOffBlock = schedule.oneOffBlock;
	const location = schedule.location;

	return (
		<div className="schedule-toolbar">
			<Button
				type="button"
				disabled={!schedule.canAddPattern || schedule.isBusy}
				onClick={onAddPattern}
			>
				{t.scheduleAddPattern}
			</Button>
			<Button
				type="button"
				variant="outlined"
				disabled={!schedule.isLoaded || oneOffBlock !== null || schedule.isBusy}
				onClick={onAddOneOff}
			>
				{t.scheduleAddOneOff}
			</Button>
			{schedule.selectedDate && location ? (
				<Chip
					label={t.scheduleShowingDate.replace(
						'{date}',
						location.formatDate(schedule.selectedDate),
					)}
					onDelete={() => schedule.selectDate(null)}
					deleteIcon={<span aria-label={t.scheduleClearDate}>×</span>}
				/>
			) : null}
			{oneOffBlock ? (
				<p className="schedule-toolbar-note">
					{oneOffBlock === 'active-session'
						? t.scheduleOneOffBlockedActive
						: t.scheduleOneOffBlockedPending}
				</p>
			) : null}
		</div>
	);
});
