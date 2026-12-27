import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import { useEffect, type ComponentType } from 'react';

import { adminTranslations } from '../../../adminLocales';
import { guestDiagnostics, type GuestDiagnostic } from '../../../services/guest-diagnostics';
import { useRootStore } from '../../../stores/react/store-context';
import { ChoiceChips } from '../ChoiceChips';
import { NoShowsCheck } from './NoShowsCheck';
import { PhoneNumbersCheck } from './PhoneNumbersCheck';
import { SharedDevicesCheck } from './SharedDevicesCheck';

const Section = styled.section`
	display: grid;
	gap: 14px;

	.help {
		margin: 0;
		color: var(--color-text-subtle);
		font-size: 14px;
		line-height: 1.5;
	}
`;

const checks: Record<GuestDiagnostic, ComponentType<{ onOpenGuest: (guestId: string) => void }>> = {
	'phone-numbers': PhoneNumbersCheck,
	'shared-phones': SharedDevicesCheck,
	'no-shows': NoShowsCheck,
};

export type GuestDiagnosticsViewProps = {
	/** The check the route names; the first one when it names none. */
	diagnostic?: GuestDiagnostic;
	onSelect: (diagnostic: GuestDiagnostic) => void;
	/** Opens a guest's profile in the guest database. */
	onOpenGuest: (guestId: string) => void;
};

/**
 * Checks that look across every session for something a single guest's record would not show. A
 * finding is a place to start looking, not a verdict, so each opens onto the visits behind it.
 */
export const GuestDiagnosticsView = observer(function GuestDiagnosticsView({
	diagnostic = guestDiagnostics[0],
	onSelect,
	onOpenGuest,
}: GuestDiagnosticsViewProps) {
	const t = adminTranslations.en.guestDiagnostics;
	const store = useRootStore().admin.guestDiagnostics;
	const Check = checks[diagnostic];

	useEffect(() => {
		void store.load(diagnostic);
	}, [store, diagnostic]);

	return (
		<Section className="admin-section">
			<ChoiceChips
				label={t.checkLabel}
				options={guestDiagnostics.map((value) => ({ value, label: t.checks[value] }))}
				value={diagnostic}
				onChange={onSelect}
			/>
			<p className="help">{t.help[diagnostic]}</p>
			<Check onOpenGuest={onOpenGuest} />
		</Section>
	);
});
