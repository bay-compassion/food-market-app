import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../adminLocales';
import type { QueueGuest } from '../../services/admin-api';
import { useQueueDesk } from './queue-desk-context';
import { TicketSplitButton } from './TicketSplitButton';

/**
 * Checks a guest in with one tap: prints their name tag, marks them served, and — for the guest
 * called most recently, with someone still in line — calls the next one. The arrow beside it holds
 * the same steps without the ones a volunteer wants to leave out.
 *
 * Shown in place of the plain serve buttons while a tag can print: see `printsOnServe`.
 */
export const PrintAndServeButton = observer(function PrintAndServeButton({
	guest,
}: {
	guest: QueueGuest;
}) {
	const t = adminTranslations.en;
	const desk = useQueueDesk();
	const waits = desk.isBusy || desk.isSendingNameTag(guest);
	// These call a guest too, so they also wait for a call already on its way.
	const callWaits = waits || desk.isCalling;

	const printAndServe = {
		label: t.queueDesk.printAndServe,
		disabled: waits,
		onSelect: () => void desk.printAndServe(guest),
	};
	const serve = {
		label: t.markServed,
		disabled: waits,
		onSelect: () => {
			desk.dismiss();
			void desk.run(guest, 'serve');
		},
	};
	const shared = {
		className: 'print-and-serve',
		optionsLabel: t.queueDesk.serveOptions,
		optionsDisabled: waits,
		primary: true,
	};

	return desk.canServeAndCallNext(guest) ? (
		<TicketSplitButton
			{...shared}
			main={{
				label: t.queueDesk.printServeAndCallNext,
				disabled: callWaits,
				onSelect: () => void desk.printAndServe(guest, { callNext: true }),
			}}
			options={[
				{
					label: t.queueDesk.serveAndCallNext,
					disabled: callWaits,
					onSelect: () => void desk.serveAndCallNext(guest),
				},
				printAndServe,
				serve,
			]}
		/>
	) : (
		<TicketSplitButton {...shared} main={printAndServe} options={[serve]} />
	);
});
