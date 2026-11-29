import styled from '@emotion/styled';
import { AdapterLuxon } from '@mui/x-date-pickers/AdapterLuxon';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { observer } from 'mobx-react-lite';
import { useCallback, useEffect, useState } from 'react';

import { adminTranslations } from '../../adminLocales';
import type { MarketClosure } from '../../models/market-closure';
import type { LocalDate } from '../../models/market-location';
import type { ScheduleRow, ScheduleRowAction } from '../../models/schedule-row';
import { useScheduleStore } from '../../stores/react/use-schedule-store';
import { CloseDateDialog } from './CloseDateDialog';
import { ScheduleCalendar } from './ScheduleCalendar';
import { ScheduleEditorDialog, type ScheduleEditor } from './ScheduleEditorDialog';
import { ScheduleGrid } from './ScheduleGrid';
import { ScheduleToolbar } from './ScheduleToolbar';
import { useScheduleConfirm } from './use-schedule-confirm';

type DialogState = ScheduleEditor | { kind: 'close'; date: LocalDate | null };

export type ScheduleViewProps = {
	/** Opens the Session tab, where an active session is run. */
	onNavigateSession: () => void;
};

const Layout = styled.div`
	display: grid;
	gap: 18px;

	.schedule-toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
	}

	.schedule-toolbar-note {
		width: 100%;
		margin: 0;
		color: var(--color-text-subtle);
		font-size: 14px;
	}

	/* The calendar is a fixed 320px wide: centered on a phone, flush beside the grid on desktop. */
	.MuiDateCalendar-root {
		margin: 0 auto;
	}

	.schedule-help {
		margin: 0;
		color: var(--color-text-subtle);
		font-size: 14px;
		line-height: 1.5;
	}

	@media (min-width: 960px) {
		grid-template-columns: 320px minmax(0, 1fr);
		align-items: start;

		.MuiDateCalendar-root {
			margin: 0;
		}

		.schedule-help {
			grid-column: 1 / -1;
		}
	}
`;

/** The Schedule tab: the recurring pattern, what is coming up, and the calendar to find it on. */
export const ScheduleView = observer(function ScheduleView({
	onNavigateSession,
}: ScheduleViewProps) {
	const t = adminTranslations.en;
	const schedule = useScheduleStore();
	const confirm = useScheduleConfirm();
	const [dialog, setDialog] = useState<DialogState | null>(null);

	useEffect(() => {
		void schedule.load();
	}, [schedule]);

	const onAction = useCallback(
		async (row: ScheduleRow, action: ScheduleRowAction) => {
			switch (action) {
				case 'edit':
					setDialog(row.isPattern ? { kind: 'pattern' } : { kind: 'edit', sessionId: row.id });

					return;

				case 'go_to_session':
					onNavigateSession();

					return;

				case 'start_now':
					if (await confirm(t.scheduleConfirmStartNow, t.scheduleConfirmStartNowDetails)) {
						await schedule.startNow();
					}

					return;

				case 'close_date':
					// From the pattern, the date the calendar has selected; from a session, its own date.
					setDialog({ kind: 'close', date: row.date ?? schedule.selectedDate });

					return;

				case 'reopen_date':
					if (
						row.date &&
						(await confirm(t.scheduleConfirmReopenDate, t.scheduleConfirmReopenDateDetails))
					) {
						await schedule.reopenDate(row.date);
					}

					return;

				case 'create_next_session':
					if (await confirm(t.scheduleConfirmCreateNext)) {
						await schedule.createNextSession();
					}

					return;

				case 'delete':
					if (row.isPattern) {
						if (
							await confirm(
								t.scheduleConfirmDeletePattern,
								t.scheduleConfirmDeletePatternDetails,
								true,
							)
						) {
							await schedule.deletePattern();
						}
					} else if (await confirm(t.scheduleConfirmDeleteSession, undefined, true)) {
						await schedule.deleteSession(row.id);
					}
			}
		},
		[confirm, onNavigateSession, schedule, t],
	);

	async function closeDate(closure: MarketClosure) {
		if (await schedule.closeDate(closure)) {
			setDialog(null);
		}
	}

	return (
		<LocalizationProvider dateAdapter={AdapterLuxon}>
			<section className="admin-section schedule-view">
				<Layout>
					<ScheduleCalendar />
					<div>
						<ScheduleToolbar
							onAddPattern={() => setDialog({ kind: 'pattern' })}
							onAddOneOff={() => setDialog({ kind: 'one-off' })}
						/>
						<ScheduleGrid onAction={(row, action) => void onAction(row, action)} />
					</div>
					<p className="schedule-help">{t.scheduleIntro}</p>
				</Layout>
			</section>
			{dialog?.kind === 'close' ? (
				<CloseDateDialog
					initialDate={dialog.date}
					onSubmit={(closure) => void closeDate(closure)}
					onClose={() => setDialog(null)}
				/>
			) : null}
			{dialog && dialog.kind !== 'close' ? (
				<ScheduleEditorDialog editor={dialog} onClose={() => setDialog(null)} />
			) : null}
		</LocalizationProvider>
	);
});
