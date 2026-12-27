import { TextField } from '@mui/material';
import { observer } from 'mobx-react-lite';

import { adminTranslations } from '../../../adminLocales';
import { phoneNumberFilters } from '../../../services/guest-diagnostics';
import { useRootStore } from '../../../stores/react/store-context';
import { ChoiceChips } from '../ChoiceChips';
import { DiagnosticList } from './DiagnosticList';
import { PhoneNumberRow } from './PhoneNumberRow';

/** Every phone number with more than one registration, narrowed by how it was shared. */
export const PhoneNumbersCheck = observer(function PhoneNumbersCheck({
	onOpenGuest,
}: {
	onOpenGuest: (guestId: string) => void;
}) {
	const t = adminTranslations.en.guestDiagnostics;
	const store = useRootStore().admin.guestDiagnostics;

	return (
		<>
			<TextField
				type="search"
				placeholder={t.searchPhones}
				value={store.phoneSearch}
				onChange={(event) => store.setPhoneSearch(event.target.value)}
				slotProps={{ htmlInput: { 'aria-label': t.searchPhones } }}
			/>
			<ChoiceChips
				label={t.phoneFilterLabel}
				options={phoneNumberFilters.map((value) => ({ value, label: t.phoneFilters[value] }))}
				value={store.phoneFilter}
				onChange={(filter) => store.setPhoneFilter(filter)}
			/>
			<DiagnosticList
				label={t.checks['phone-numbers']}
				items={store.phoneNumbers}
				failed={store.hasFailed('phone-numbers')}
				onRetry={() => void store.load('phone-numbers')}
				empty={store.phoneSearch.trim() ? t.noMatchingPhones : t.noPhones}
			>
				{(phone) => <PhoneNumberRow key={phone.phone} phone={phone} onOpenGuest={onOpenGuest} />}
			</DiagnosticList>
		</>
	);
});
