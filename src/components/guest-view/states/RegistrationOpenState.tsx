import { observer } from 'mobx-react-lite';

import { AcknowledgementStep } from '@/components/guest-view/forms/AcknowledgementStep.tsx';
import { GuestCombinedForm } from '@/components/guest-view/forms/GuestCombinedForm.tsx';
import { useRootStore } from '@/stores/react/store-context.tsx';

/**
 * The registration form, set straight on the page rather than in a card: it is the screen's one
 * job, so a frame around it only narrows the fields. Its clock is pinned under the app bar by
 * `GuestHome`. A guest without a current acknowledgement reads the statement first.
 */
export const RegistrationOpenState = observer(function RegistrationOpenState() {
	const { registration } = useRootStore();

	// The wrapper is what the tour and the guest guide point at, whichever of the two it holds.
	return (
		<div data-tour="registration-form">
			{registration.acknowledgement.showsStep ? <AcknowledgementStep /> : <GuestCombinedForm />}
		</div>
	);
});
