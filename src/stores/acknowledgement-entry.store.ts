import {
	Acknowledgement,
	AcknowledgementStatement,
	type AcknowledgementSubmission,
} from '../models/acknowledgement.ts';
import { makeReactive } from '../services/make-reactive.ts';
import type { GuestStore } from './guest.store.ts';

/**
 * The "Before You Enter the Lottery" statement while a guest reads it. Shown ahead of a lottery or
 * standby entry until the guest's record holds a current acknowledgement — one given within the
 * year, of the statement's current version. This phone keeps the server's word on that; the server
 * still refuses an entry without one, and the statement is then shown again.
 */
export class AcknowledgementEntryStore {
	readonly statement = AcknowledgementStatement.foodNeed;
	/** The guest tapped "I Understand"; sent with their next entry. */
	accepted = false;
	/** The server refused an entry for want of an acknowledgement this phone believed it held. */
	askedAgain = false;

	constructor(
		private readonly guestStore: Pick<GuestStore, 'identity' | 'clearAcknowledgement'>,
		private readonly now: () => Date = () => new Date(),
	) {
		return makeReactive(this, { guestStore: false, now: false, statement: false });
	}

	/** Whether the guest has no current acknowledgement, as far as this phone knows. */
	get isRequired(): boolean {
		const acknowledgement = Acknowledgement.from(this.guestStore.identity?.acknowledgement);

		return !acknowledgement?.isCurrentAt(this.now());
	}

	/** Whether the statement stands in front of the form. */
	get showsStep(): boolean {
		return this.isRequired && !this.accepted;
	}

	/** What to send with an entry: only an acknowledgement the guest has just given. */
	get submission(): AcknowledgementSubmission | undefined {
		return this.isRequired && this.accepted
			? { statement: this.statement.id, version: this.statement.version }
			: undefined;
	}

	accept(): void {
		this.accepted = true;
	}

	/** The server holds no current acknowledgement: forget the phone's and show the statement. */
	askAgain(): void {
		this.guestStore.clearAcknowledgement();
		this.accepted = false;
		this.askedAgain = true;
	}

	reset(): void {
		this.accepted = false;
		this.askedAgain = false;
	}
}
