import { adminTranslations } from '../../../adminLocales';
import type { SharedDevice } from '../../../models/shared-device';
import { formatUsPhone } from '../../../services/phoneFormat';
import { formatSessionDay } from './diagnostic-date';
import { DiagnosticRow } from './DiagnosticRow';
import { GuestLine, GuestLines } from './GuestLine';

/** One phone: who it has held records for, how it came to hold each, and its ID for looking it up. */
export function SharedDeviceRow({
	device,
	onOpenGuest,
}: {
	device: SharedDevice;
	onOpenGuest: (guestId: string) => void;
}) {
	const t = adminTranslations.en.guestDiagnostics;
	const { names, phoneNumberCount } = device;

	return (
		<DiagnosticRow
			title={names.join(', ')}
			flag={
				phoneNumberCount > 1
					? t.differentPhoneNumbers.replace('{count}', String(phoneNumberCount))
					: null
			}
			details={[
				t.deviceKinds[device.kind],
				t.names.replace('{count}', String(names.length)),
				t.lastUsed.replace('{date}', formatSessionDay(device.lastSeenAt)),
			]}
		>
			<GuestLines>
				{device.held.map((held) => (
					<GuestLine
						key={held.guestId}
						guest={held}
						detail={[
							t.heldBy[held.firstSource],
							formatSessionDay(held.firstSeenAt),
							formatUsPhone(held.phone),
						].join(' · ')}
						onOpenGuest={onOpenGuest}
					/>
				))}
			</GuestLines>
			<span className="detail">{t.deviceId.replace('{id}', device.installId)}</span>
		</DiagnosticRow>
	);
}
