import styled from '@emotion/styled';
import { Button, TextField } from '@mui/material';
import { observer } from 'mobx-react-lite';
import { useId, useState, type FormEvent } from 'react';

import { adminTranslations } from '../../adminLocales';
import {
	closureReasons,
	type ClosureReason,
	type MarketClosure,
} from '../../models/market-closure';
import type { LocalDate } from '../../models/market-location';
import { closureReasonLabels } from '../../models/schedule-row';
import { useScheduleStore } from '../../stores/react/use-schedule-store';
import { Dialog } from '../ui/Dialog';

export type CloseDateDialogProps = {
	/** The date to start on, when the dialog was opened from it; otherwise the next closable one. */
	initialDate: LocalDate | null;
	onSubmit: (closure: MarketClosure) => void;
	onClose: () => void;
};

const Form = styled.form`
	display: grid;
	gap: 15px;

	p {
		margin: 0;
		color: var(--color-text-subtle);
		font-size: 14px;
		line-height: 1.5;
	}
`;

/**
 * Closes the market on one of the pattern's dates: which date, and which notice guests see. Only
 * dates whose registration has not opened are offered. Mounted only while open.
 */
export const CloseDateDialog = observer(function CloseDateDialog({
	initialDate,
	onSubmit,
	onClose,
}: CloseDateDialogProps) {
	const t = adminTranslations.en;
	const formId = useId();
	const schedule = useScheduleStore();
	const location = schedule.location;
	const dates = schedule.closableDates;
	const [date, setDate] = useState<LocalDate>(() =>
		initialDate && dates.includes(initialDate) ? initialDate : (dates[0] ?? ''),
	);
	const [reason, setReason] = useState<ClosureReason>(closureReasons[0]);

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (date) {
			onSubmit({ date, reason });
		}
	}

	return (
		<Dialog
			open
			title={t.scheduleCloseDateDialogTitle}
			closeLabel={t.cancel}
			onClose={onClose}
			actions={
				<>
					<Button type="button" variant="outlined" onClick={onClose}>
						{t.cancel}
					</Button>
					<Button type="submit" form={formId} disabled={schedule.isBusy || !date}>
						{t.scheduleCloseDate}
					</Button>
				</>
			}
		>
			<Form id={formId} className="admin-dashboard" onSubmit={handleSubmit}>
				<TextField
					select
					slotProps={{ select: { native: true } }}
					label={t.scheduleDate}
					value={date}
					onChange={(event) => setDate(event.target.value)}
					disabled={!dates.length}
					helperText={dates.length ? undefined : t.scheduleCloseDateNoDates}
				>
					{dates.map((candidate) => (
						<option key={candidate} value={candidate}>
							{location?.formatLongDate(candidate) ?? candidate}
						</option>
					))}
				</TextField>
				<TextField
					select
					slotProps={{ select: { native: true } }}
					label={t.scheduleCloseDateReason}
					value={reason}
					onChange={(event) => setReason(event.target.value as ClosureReason)}
					helperText={t.scheduleCloseDateReasonHelp}
				>
					{closureReasons.map((candidate) => (
						<option key={candidate} value={candidate}>
							{closureReasonLabels[candidate]}
						</option>
					))}
				</TextField>
				<p>{t.scheduleCloseDateDetails}</p>
			</Form>
		</Dialog>
	);
});
