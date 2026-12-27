import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../../adminLocales';
import { useRootStore } from '../../../stores/react/store-context';
import { DiagnosticList } from './DiagnosticList';
import { SharedDeviceRow } from './SharedDeviceRow';

/** Every phone that has held records for guests with different names. */
export const SharedDevicesCheck = observer(function SharedDevicesCheck({
	onOpenGuest,
}: {
	onOpenGuest: (guestId: string) => void;
}) {
	const t = adminTranslations.en.guestDiagnostics;
	const store = useRootStore().admin.guestDiagnostics;

	return (
		<DiagnosticList
			label={t.checks['shared-phones']}
			items={store.sharedDevices}
			failed={store.hasFailed('shared-phones')}
			onRetry={() => void store.load('shared-phones')}
			empty={t.noSharedDevices}
		>
			{(device) => (
				<SharedDeviceRow key={device.installId} device={device} onOpenGuest={onOpenGuest} />
			)}
		</DiagnosticList>
	);
});
