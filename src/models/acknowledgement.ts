/**
 * A statement a guest must accept before asking for food, and the version they are asked to accept.
 *
 * Bump `version` only when the statement's meaning changes: every guest is then asked again, at
 * the next entry. A typo or a translation fix is not a new version.
 */
export class AcknowledgementStatement {
	/** "Before You Enter the Lottery": rescued food, "best by" dates, and the household's need. */
	static readonly foodNeed = new AcknowledgementStatement('food-need', 1);

	static readonly all: readonly AcknowledgementStatement[] = [AcknowledgementStatement.foodNeed];

	/** How long an acknowledgement stands before the guest is asked again. */
	static readonly validForYears = 1;

	private constructor(
		readonly id: string,
		readonly version: number,
	) {}

	static byId(id: string): AcknowledgementStatement | null {
		return AcknowledgementStatement.all.find((statement) => statement.id === id) ?? null;
	}
}

/** An acknowledgement as it travels: in a registration response, and in the phone's storage. */
export type AcknowledgementRecord = {
	statement: string;
	version: number;
	/** ISO 8601. */
	acknowledgedAt: string;
};

/** What a phone sends with an entry the guest has just acknowledged. */
export type AcknowledgementSubmission = Pick<AcknowledgementRecord, 'statement' | 'version'>;

/**
 * Where an acknowledgement stands: `current` until it expires, `expired` a year on, and `outdated`
 * once its statement has a newer version — or is no longer asked at all.
 */
export type AcknowledgementStanding = 'current' | 'expired' | 'outdated';

/**
 * One time a guest accepted a statement. A value object, free of MobX and the DOM: the phone
 * decides whether to show the statement through it, and the server whether to accept an entry, so
 * the two cannot disagree about when one runs out.
 */
export class Acknowledgement {
	constructor(
		readonly statement: string,
		readonly version: number,
		readonly acknowledgedAt: Date,
	) {}

	/** Reads one from storage or a response. Anything malformed is `null`: the guest is asked again. */
	static from(value: unknown): Acknowledgement | null {
		if (
			typeof value !== 'object' ||
			value === null ||
			!('statement' in value) ||
			typeof value.statement !== 'string' ||
			!('version' in value) ||
			typeof value.version !== 'number' ||
			!Number.isInteger(value.version) ||
			!('acknowledgedAt' in value) ||
			(typeof value.acknowledgedAt !== 'string' && !(value.acknowledgedAt instanceof Date))
		) {
			return null;
		}

		const acknowledgedAt = new Date(value.acknowledgedAt);

		return Number.isNaN(acknowledgedAt.getTime())
			? null
			: new Acknowledgement(value.statement, value.version, acknowledgedAt);
	}

	/** A year to the day after it was given; a 29 February acknowledgement runs to 1 March. */
	get expiresAt(): Date {
		const expiresAt = new Date(this.acknowledgedAt);

		expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + AcknowledgementStatement.validForYears);

		return expiresAt;
	}

	/** Whether it accepted the version of its statement that guests are asked to accept now. */
	get isLatestVersion(): boolean {
		return AcknowledgementStatement.byId(this.statement)?.version === this.version;
	}

	standingAt(now: Date): AcknowledgementStanding {
		if (!this.isLatestVersion) {
			return 'outdated';
		}

		return now < this.expiresAt ? 'current' : 'expired';
	}

	isCurrentAt(now: Date): boolean {
		return this.standingAt(now) === 'current';
	}

	toRecord(): AcknowledgementRecord {
		return {
			statement: this.statement,
			version: this.version,
			acknowledgedAt: this.acknowledgedAt.toISOString(),
		};
	}
}
