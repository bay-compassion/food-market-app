import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '../../db/index.mjs';
import { marketEvents, registrationQuestions, visits } from '../../db/schema.mjs';
import {
	AcknowledgementStatement,
	type Acknowledgement,
	type AcknowledgementRecord,
} from '../../src/models/acknowledgement.js';
import {
	HouseholdComposition,
	householdCounts,
	type HouseholdCount,
	type HouseholdCounts,
	type HouseholdIssue,
} from '../../src/models/household-composition.js';
import { PremarketWindow } from '../../src/models/premarket-window.js';
import { QueueNumber } from '../../src/models/queue-number.js';
import {
	RaceEthnicity,
	raceEthnicityCodes,
	type RaceEthnicityIssue,
} from '../../src/models/race-ethnicity.js';
import { SessionTimeline } from '../../src/models/session-timeline.js';
import { ageRanges } from '../../src/services/ageRanges.js';
import {
	admissionNeedsAcknowledgement,
	admissionNeedsQueuePosition,
	admissionTakesStandbyNumber,
	admissionTakesLotteryWeight,
	admissionTrack,
	admissionVisitStatus,
	canAdmitGuest,
	guestAdmissions,
	type GuestAdmission,
} from '../../src/services/guestAdmission.js';
import { normalizeLotteryWeight } from '../../src/services/lotteryWeight.js';
import type { VisitEventActor } from '../../src/services/visit-events.js';
import type { VisitStatus } from '../../src/services/visitStateMachine.js';
import { tracedQuery } from '../lib/sentry.mjs';
import { acknowledgementEnforced, GuestAcknowledgements } from './guest-acknowledgements.mjs';
import type { GuestDevice } from './guest-devices.mjs';
import {
	deviceTokenSchema,
	findGuestByDeviceToken,
	guestIdentitySchema,
	persistGuestInformation,
	type Transaction,
} from './guest-information.mjs';
import { issueDeviceToken, issueVisitToken, normalizePhone } from './guestCredentials.mjs';
import { locationById } from './marketLocation.mjs';
import { recordTicketVisit, spendStandbyTicket } from './standby.mjs';
import { recordVisitEvents } from './visit-events.mjs';
import { nextStandbyNumber, placeInLine } from './visitQueue.mjs';

/**
 * A household count as it arrives. Coercing here would read an empty field as `0`, so the counts
 * are checked by `HouseholdComposition` instead — the same rules the registration form applies.
 */
const householdCountSchema = z.union([z.number(), z.string()]).nullish();

const submissionFields = guestIdentitySchema.extend({
	ageRange: z.enum(ageRanges),
	householdSize: householdCountSchema,
	childrenCount: householdCountSchema,
	seniorsCount: householdCountSchema,
	marketEventId: z
		.string()
		.nullish()
		.transform((eventId) => eventId ?? null),
	answers: z
		.record(z.string(), z.union([z.string(), z.number()]))
		.nullish()
		.transform((answers) => answers ?? {}),
	queuePlacement: z.enum(['end', 'next']).catch('end'),
	// `queue` keeps the original walk-in behaviour for any caller that predates the admission field.
	admission: z.enum(guestAdmissions).catch('queue'),
	// Anything a caller omits or fudges lands on the default odds rather than failing the insert.
	lotteryWeight: z.unknown().optional().transform(normalizeLotteryWeight),
});

/**
 * Reports each of the household's issues against its own field, then hands on the counts as
 * numbers. The issue's message is its `HouseholdIssue` code, which `describeSubmissionIssues` words.
 */
function withHousehold<Output extends HouseholdCounts>(schema: z.ZodType<Output>) {
	return schema
		.superRefine((submission, context) => {
			const { issues } = new HouseholdComposition(submission);

			for (const count of householdCounts) {
				const issue = issues[count];

				if (issue) {
					context.addIssue({ code: 'custom', path: [count], message: issue });
				}
			}
		})
		.transform((submission): Omit<Output, HouseholdCount> & Record<HouseholdCount, number> => ({
			...submission,
			...new HouseholdComposition(submission).values,
		}));
}

/**
 * How the guest describes themselves, checked by `RaceEthnicity` — the same rules the form applies.
 * Absent, or nothing ticked, leaves what is stored alone: a phone sends it only until it is answered.
 */
const raceEthnicitySchema = z
	.object({
		codes: z.array(z.enum(raceEthnicityCodes)).max(raceEthnicityCodes.length * 2),
		otherText: z.string().max(1000).nullish(),
	})
	.optional()
	.superRefine((value, context) => {
		const issue = value ? new RaceEthnicity(value.codes, value.otherText).issue : null;

		if (issue) {
			context.addIssue({ code: 'custom', path: ['otherText'], message: issue });
		}
	})
	.transform((value) => {
		const answer = value ? new RaceEthnicity(value.codes, value.otherText) : null;

		return answer?.isAnswered ? answer.answer : undefined;
	});

/**
 * The statement a guest's phone says they have just accepted. Anything but the current version of a
 * statement that exists is dropped rather than refused: the entry is then treated as carrying none.
 */
const acknowledgementSchema = z
	.object({ statement: z.string(), version: z.number().int() })
	.optional()
	.catch(undefined)
	.transform((sent) => {
		const statement = sent ? AcknowledgementStatement.byId(sent.statement) : null;

		return statement?.version === sent?.version ? (statement ?? undefined) : undefined;
	});

/** A worker adding a guest from the admin console, which has no device credential to offer. */
const adminSubmissionSchema = withHousehold(
	submissionFields.extend({
		source: z.literal('admin'),
		deviceToken: z
			.unknown()
			.optional()
			.transform(() => null),
	}),
);

/** A guest registering on their own phone, which may carry the credential we issued that browser. */
const selfSubmissionSchema = withHousehold(
	submissionFields.extend({
		source: z
			.unknown()
			.optional()
			.transform(() => 'self' as const),
		deviceToken: deviceTokenSchema,
		// Asked of the guest alone: a worker adding someone never answers this for them.
		raceEthnicity: raceEthnicitySchema,
		// Accepted by the guest alone, before their own lottery or standby entry.
		acknowledgement: acknowledgementSchema,
	}),
);

export type GuestSubmission =
	| z.output<typeof adminSubmissionSchema>
	| z.output<typeof selfSubmissionSchema>;

/** Why a submission was refused: a sentence for a person, and a code per field for a form. */
export type SubmissionIssues = {
	error: string;
	fields: Record<string, string>;
};

export type SubmissionValidation =
	| { success: true; data: GuestSubmission }
	| ({ success: false } & SubmissionIssues);

const fieldNames: Record<string, string> = {
	firstName: 'First name',
	lastName: 'Last name',
	phone: 'Phone number',
	locale: 'Language',
	pronunciation: 'Pronunciation',
	ageRange: 'Age range',
	householdSize: 'Household size',
	childrenCount: 'Number of children',
	seniorsCount: 'Number of seniors',
	marketEventId: 'Market event',
	answers: 'Answers',
	'raceEthnicity.codes': 'Race and ethnicity',
	'raceEthnicity.otherText': 'Some other race and/or ethnicity',
	deviceToken: 'Device credential',
};

const householdIssueText: Record<HouseholdIssue, (field: string, count: HouseholdCount) => string> =
	{
		required: (field) => `${field} is required.`,
		'not-whole-number': (field) => `${field} must be a whole number.`,
		'out-of-range': (field, count) => {
			const { min, max } = HouseholdComposition.ranges[count];

			return `${field} must be from ${min} to ${max}.`;
		},
		'exceeds-household': () =>
			'Children and seniors together cannot be more than the household size.',
		'no-adult': () =>
			'A household must include at least one adult, since children cannot shop on their own.',
	};

const raceEthnicityIssueText: Record<RaceEthnicityIssue, string> = {
	'other-text-required':
		'Please describe your race and/or ethnicity, or untick "Some other race and/or ethnicity".',
	'other-text-too-long': `Some other race and/or ethnicity must be ${RaceEthnicity.otherTextMaxLength} characters or fewer.`,
};

function isRaceEthnicityIssue(message: string): message is RaceEthnicityIssue {
	return Object.hasOwn(raceEthnicityIssueText, message);
}

/** The message a field left out of the request is given, so it reads as missing, not mistyped. */
const missingField = 'required';

/** Zod's own wording for a missing field is "expected string, received undefined". */
const reportMissingFields: z.core.$ZodErrorMap = (issue) =>
	issue.input === undefined ? missingField : undefined;

function isHouseholdCount(field: string): field is HouseholdCount {
	return (householdCounts as readonly string[]).includes(field);
}

function isHouseholdIssue(message: string): message is HouseholdIssue {
	return Object.hasOwn(householdIssueText, message);
}

/** Words each of zod's issues for a person, and keys its code by the field it concerns. */
export function describeSubmissionIssues(error: z.ZodError): SubmissionIssues {
	const sentences: string[] = [];
	const fields: Record<string, string> = {};

	for (const issue of error.issues) {
		const field = issue.path.map(String).join('.');
		const name = fieldNames[field] ?? (field || 'Registration');

		if (isHouseholdCount(field) && isHouseholdIssue(issue.message)) {
			sentences.push(householdIssueText[issue.message](name, field));
			fields[field] ??= issue.message;
		} else if (isRaceEthnicityIssue(issue.message)) {
			sentences.push(raceEthnicityIssueText[issue.message]);
			fields[field] ??= issue.message;
		} else if (issue.message === missingField) {
			sentences.push(`${name} is required.`);
			fields[field] ??= missingField;
		} else {
			sentences.push(`${name}: ${issue.message}`);
			fields[field] ??= issue.code;
		}
	}

	return { error: sentences.join(' '), fields };
}

/**
 * Checks a registration, saying what is wrong with it when it is refused. Only a submission that
 * says `source: 'admin'` is checked as one; everything else — including a caller that omits
 * `source` entirely — is a guest registering for themselves. Choosing the schema up front, rather
 * than trying both, keeps a refusal's issues about the fields themselves.
 */
export function validateSubmission(value: unknown): SubmissionValidation {
	const isAdmin =
		typeof value === 'object' && value !== null && 'source' in value && value.source === 'admin';
	const result = (isAdmin ? adminSubmissionSchema : selfSubmissionSchema).safeParse(value, {
		error: reportMissingFields,
	});

	return result.success
		? { success: true, data: result.data }
		: { success: false, ...describeSubmissionIssues(result.error) };
}

export type RegisterGuestResult =
	| {
			ok: true;
			status: 200 | 201;
			body: {
				id: string;
				guestId: string;
				status: string;
				visitToken?: string;
				deviceToken?: string;
				/** Whether the guest's record holds an answer, so their phone stops asking. */
				raceEthnicityAnswered: boolean;
				/**
				 * The guest's current acknowledgement, so their phone knows when to ask again; `null` when
				 * they have none. Absent for an entry that does not ask, so a phone keeps what it knew.
				 */
				acknowledgement?: AcknowledgementRecord | null;
			};
	  }
	| { ok: false; status: number; error: string; fields?: Record<string, string> };

export function parseSubmission(value: unknown): GuestSubmission | null {
	const validation = validateSubmission(value);

	return validation.success ? validation.data : null;
}

export type RegisterGuestOptions = {
	/**
	 * A guest checking themselves in for the premarket, from its link or QR code. The caller has
	 * resolved the session. Only meaningful for a self submission:
	 * a worker says `admission: 'premarket'` instead.
	 */
	premarket?: boolean;
	/**
	 * The standby ticket a guest pulled by scanning the session's code at the market. The caller has
	 * resolved the session. The ticket is spent with the registration, and holds the guest's S
	 * number. Only meaningful for a self submission: a worker says `admission: 'standby'` instead.
	 */
	standbyTicket?: string;
	/**
	 * The browser a self registration came from, recorded against the guest it lands on (see
	 * `GuestDevice`). Ignored for a worker's submission, which comes from the worker's own device.
	 */
	device?: GuestDevice | null;
};

/**
 * The statuses a guest's own visit can be moved onto standby from: those that are through without
 * having shopped. A guest still in line keeps their place there, and their ticket is left unspent.
 */
const standbyConvertible: VisitStatus[] = ['not_placed', 'cancelled', 'no_show'];

/** Thrown inside the registration's transaction when its standby ticket can't be spent. */
class StandbyTicketRefused extends Error {}

/**
 * Thrown inside the registration's transaction when a guest's entry needs an acknowledgement they
 * have not given, so nothing the entry wrote — a new guest, the visit, a spent ticket — is kept.
 */
class AcknowledgementRequired extends Error {}

/**
 * The statuses a guest's own visit can be moved to the premarket from: every one but `served`. A
 * guest already served shopped with the line, and that record stands.
 */
const premarketConvertible: VisitStatus[] = [
	'registered',
	'cancelled',
	'waiting',
	'called',
	'not_placed',
	'no_show',
];

/**
 * Validates eligibility, then creates or updates the guest and their visit in a single
 * transaction. Assumes the caller has already gated admin-source submissions behind
 * `requirePermission` — this function only checks registration-window and question eligibility.
 *
 * `actor` is who is registering: the guest themselves, or the worker adding them by hand. It is
 * recorded in the visit's history.
 *
 * A guest who checks in for the premarket with a lottery entry already on their phone has that visit
 * moved to the premarket, never a second visit: nobody holds both a guaranteed place and a chance
 * in the draw. Registering for the lottery after the premarket leaves the premarket visit as it is.
 */
export async function registerGuest(
	submission: GuestSubmission,
	actor: VisitEventActor,
	options: RegisterGuestOptions = {},
): Promise<RegisterGuestResult> {
	// How the visit joins. A self registration is the lottery, unless it came from the premarket link.
	const admission: GuestAdmission =
		submission.source === 'admin'
			? submission.admission
			: options.premarket
				? 'premarket'
				: options.standbyTicket
					? 'standby'
					: 'lottery';
	const isPremarket = admission === 'premarket';
	const standbyTicket = submission.source === 'self' ? options.standbyTicket : undefined;
	// Only a self premarket registration reads the market's local date, so only it needs the location.
	let premarketLocation: Awaited<ReturnType<typeof locationById>> | null = null;

	if (submission.source === 'admin' && !submission.marketEventId) {
		return { ok: false, status: 409, error: 'No market event has been configured.' };
	}

	if (submission.source === 'admin') {
		const [event] = await tracedQuery('registration.read_event_status', () =>
			db
				.select({ status: marketEvents.status })
				.from(marketEvents)
				.where(eq(marketEvents.id, submission.marketEventId!))
				.limit(1),
		);

		if (!event) {
			return { ok: false, status: 409, error: 'No market event has been configured.' };
		}

		// A worker can add a guest at any stage, but what "adding" means changes as the session
		// progresses — see `admissionsFor` for which options each stage allows.
		if (!canAdmitGuest(event.status, submission.admission)) {
			return {
				ok: false,
				status: 409,
				error: 'That way of adding a guest is not available while the session is in this state.',
			};
		}
	}

	if (submission.source === 'self') {
		if (!submission.marketEventId) {
			return { ok: false, status: 409, error: 'Registration is not open.' };
		}

		// TypeScript drops the non-null narrowing on a property read inside a closure, so the id is
		// captured here for the queries below to close over — the same reason `getCurrentEvent`
		// captures its event.
		const marketEventId = submission.marketEventId;
		const [event] = await tracedQuery('registration.read_event', () =>
			db.select().from(marketEvents).where(eq(marketEvents.id, marketEventId)).limit(1),
		);

		if (!event) {
			return { ok: false, status: 409, error: 'Registration is not open.' };
		}

		const now = new Date();

		if (standbyTicket) {
			// The ticket was only issued once standby opened; the session has to still be running.
			if (event.status !== 'service_started') {
				return { ok: false, status: 409, error: 'Standby isn’t open.' };
			}
		} else if (isPremarket) {
			premarketLocation = await locationById(db, event.locationId);

			if (!new PremarketWindow(event, premarketLocation).isOpenAt(now)) {
				return { ok: false, status: 409, error: 'The premarket is not open.' };
			}
		} else if (!new SessionTimeline(event).acceptsSelfRegistration(now)) {
			// Once the guest UI closes, an already-in-flight request may still land during the short
			// grace period. `lottery_pending` is the hard boundary where the pool has been frozen.
			return { ok: false, status: 409, error: 'Registration is not open.' };
		}

		// The session's questions are asked of guests entering the draw; a volunteer, or a guest on
		// standby, is not entering it.
		const questions =
			isPremarket || standbyTicket
				? []
				: await tracedQuery('registration.read_questions', () =>
						db
							.select({
								id: registrationQuestions.id,
								type: registrationQuestions.type,
								required: registrationQuestions.required,
							})
							.from(registrationQuestions)
							.where(eq(registrationQuestions.marketEventId, marketEventId)),
					);

		for (const question of questions) {
			const answer = submission.answers[question.id];

			if (question.required && (answer === undefined || answer === '')) {
				return {
					ok: false,
					status: 400,
					error: 'Please answer all required registration questions.',
				};
			}

			if (
				question.type === 'scale' &&
				answer !== undefined &&
				(!Number.isInteger(answer) || Number(answer) < 1 || Number(answer) > 10)
			) {
				return { ok: false, status: 400, error: 'Please provide valid registration answers.' };
			}
		}
	}

	const existingGuest =
		submission.source === 'self' ? await findGuestByDeviceToken(submission.deviceToken) : null;
	let existingVisit: { id: string; status: VisitStatus } | null = null;

	if (existingGuest) {
		const [visit] = await tracedQuery('registration.read_existing_visit', () =>
			db
				.select({ id: visits.id, status: visits.status })
				.from(visits)
				.where(
					and(
						eq(visits.guestId, existingGuest.id),
						eq(visits.marketEventId, submission.marketEventId!),
					),
				)
				.limit(1),
		);

		existingVisit = visit ?? null;
	}

	// A first visit is the record's first visit to any session, not its first appearance: a guest
	// who signed up early, or claimed a record a worker made, already has a record but no visit.
	// Only a new visit is flagged, so the record's visit history is read only when one is coming.
	const hasEarlierVisit =
		existingGuest !== null &&
		existingVisit === null &&
		(
			await tracedQuery('registration.read_earlier_visit', () =>
				db
					.select({ id: visits.id })
					.from(visits)
					.where(eq(visits.guestId, existingGuest.id))
					.limit(1),
			)
		).length > 0;
	const isFirstVisit = !hasEarlierVisit;
	const deviceCredential =
		submission.source === 'self' && !existingGuest ? issueDeviceToken() : null;
	const visitCredential = issueVisitToken();
	const registration = await tracedQuery('registration.persist', () =>
		db
			.transaction(async (tx) => {
				const [event] = await tx
					.select()
					.from(marketEvents)
					.where(eq(marketEvents.id, submission.marketEventId!))
					.limit(1)
					.for('update');

				// The session's row lock is also what keeps a premarket conversion from racing the draw.
				const stillOpen =
					submission.source === 'admin'
						? canAdmitGuest(event?.status ?? 'ended', submission.admission)
						: standbyTicket
							? event?.status === 'service_started'
							: premarketLocation
								? new PremarketWindow(event!, premarketLocation).isOpenAt(new Date())
								: new SessionTimeline(event!).acceptsSelfRegistration(new Date());

				if (!event || !stillOpen) {
					throw new Error('INVALID_REGISTRATION_STATE');
				}

				const guest = await persistGuestInformation(tx, {
					existingGuest,
					information: submission,
					deviceTokenHash: deviceCredential?.tokenHash ?? null,
				});

				if (submission.source === 'self') {
					await options.device?.recordFor(tx, guest.id, 'registration');
				}

				const acknowledgement =
					submission.source === 'self' && admissionNeedsAcknowledgement(admission)
						? await settleAcknowledgement(tx, guest.id, submission, options.device ?? null)
						: undefined;

				// Only a guest going straight into the line, or onto standby, needs a number now. Everyone
				// else is either still pre-lottery and gets theirs from `runLottery`, or is not queued at all.
				const addsByHand = !existingVisit && submission.source === 'admin';
				const slot =
					addsByHand && admissionNeedsQueuePosition(submission.admission)
						? await placeInLine(tx, submission.marketEventId!, submission.queuePlacement)
						: addsByHand && admissionTakesStandbyNumber(submission.admission)
							? (await nextStandbyNumber(tx, submission.marketEventId!)).toSource()
							: null;
				// A guest scanning in onto standby spends their ticket for its S number — unless they are
				// still in the line, which they keep, leaving the ticket for nobody.
				const joinsStandby =
					standbyTicket !== undefined &&
					(existingVisit === null || standbyConvertible.includes(existingVisit.status));
				const standbyNumber = joinsStandby
					? await spendStandbyTicket(tx, standbyTicket, submission.marketEventId!)
					: null;

				if (joinsStandby && standbyNumber === null) {
					throw new StandbyTicketRefused();
				}

				const standbySlot =
					standbyNumber === null ? null : QueueNumber.standby(standbyNumber).toSource();
				const number = slot
					? QueueNumber.of(slot)
					: standbySlot
						? QueueNumber.of(standbySlot)
						: null;
				const household = {
					answers: submission.answers,
					ageRange: submission.ageRange,
					householdSize: submission.householdSize,
					childrenCount: submission.childrenCount,
					seniorsCount: submission.seniorsCount,
					normalizedPhone: normalizePhone(submission.phone),
				};
				const joinsPremarket =
					isPremarket &&
					existingVisit !== null &&
					premarketConvertible.includes(existingVisit.status);
				const [visit] =
					joinsStandby && existingVisit
						? await tx
								.update(visits)
								.set({
									...household,
									accessTokenHash: visitCredential.tokenHash,
									track: 'postmarket',
									status: 'waiting',
									...standbySlot,
									// Off the line for good: no place in it, and no call or service of its own yet.
									queueFront: false,
									queueOrder: null,
									calledAt: null,
									servedAt: null,
								})
								.where(eq(visits.id, existingVisit.id))
								.returning({ id: visits.id, status: visits.status })
						: joinsPremarket
							? await tx
									.update(visits)
									.set({
										...household,
										accessTokenHash: visitCredential.tokenHash,
										track: 'premarket',
										status: 'served',
										servedAt: new Date(),
										// The draw or a worker may have placed the guest in line; a premarket place takes
										// no number and no place in it.
										queuePosition: null,
										priorityNumber: null,
										// Only a standby visit may hold an S number, which the database checks.
										standbyNumber: null,
										queueFront: false,
										queueOrder: null,
										lotteryWeight: 1,
									})
									.where(eq(visits.id, existingVisit!.id))
									.returning({ id: visits.id, status: visits.status })
							: existingVisit
								? await tx
										.update(visits)
										.set({
											...household,
											accessTokenHash: visitCredential.tokenHash,
											// A live premarket visit stays one if its guest later enters the draw. A cancelled one —
											// a volunteer a worker removed — enters the draw like anyone else, on the lottery's track.
											...(existingVisit.status === 'cancelled'
												? {
														status: 'registered' as const,
														track: 'lottery' as const,
														standbyNumber: null,
													}
												: { status: existingVisit.status }),
										})
										.where(eq(visits.id, existingVisit.id))
										.returning({ id: visits.id, status: visits.status })
								: await tx
										.insert(visits)
										.values({
											guestId: guest.id,
											marketEventId: submission.marketEventId!,
											status: admissionVisitStatus(admission),
											track: admissionTrack(admission),
											servedAt: isPremarket ? new Date() : null,
											...slot,
											...standbySlot,
											...household,
											source: submission.source,
											accessTokenHash: visitCredential.tokenHash,
											isFirstVisit,
											// Only a guest actually entering the draw can carry anything but the default odds.
											lotteryWeight:
												submission.source === 'admin' &&
												admissionTakesLotteryWeight(submission.admission)
													? submission.lotteryWeight
													: 1,
										})
										.returning({ id: visits.id, status: visits.status });

				// A new visit starts its history; an existing one only gains an entry when a guest who
				// had cancelled registers again, or checks in for the premarket. Updating the details of a
				// live visit changes no status.
				if (joinsStandby) {
					await recordTicketVisit(tx, standbyTicket!, visit!.id);
					await recordVisitEvents(tx, [
						{
							visitId: visit!.id,
							kind: 'standby_joined',
							toStatus: visit!.status,
							actor,
							details: number ? number.toDetails() : undefined,
						},
					]);
				} else if (joinsPremarket) {
					await recordVisitEvents(tx, [
						{ visitId: visit!.id, kind: 'premarket_check_in', toStatus: 'served', actor },
					]);
				} else if (!existingVisit) {
					await recordVisitEvents(tx, [
						{
							visitId: visit!.id,
							kind: isPremarket
								? 'premarket_check_in'
								: submission.source === 'admin'
									? 'added'
									: 'registered',
							toStatus: visit!.status,
							actor,
							details: number ? number.toDetails() : undefined,
						},
					]);
				} else if (existingVisit.status === 'cancelled') {
					await recordVisitEvents(tx, [
						{ visitId: visit!.id, kind: 'registered', toStatus: visit!.status, actor },
					]);
				}

				return {
					id: visit!.id,
					guestId: guest.id,
					status: visit!.status,
					visitToken: submission.source === 'self' ? visitCredential.token : undefined,
					deviceToken: deviceCredential?.token,
					raceEthnicityAnswered: Boolean(guest.raceEthnicity?.length),
					...(acknowledgement === undefined
						? {}
						: { acknowledgement: acknowledgement?.toRecord() ?? null }),
				};
			})
			.catch((cause: unknown) => {
				if (cause instanceof Error && cause.message === 'INVALID_REGISTRATION_STATE') {
					return null;
				}

				if (cause instanceof StandbyTicketRefused) {
					return 'ticket_spent' as const;
				}

				if (cause instanceof AcknowledgementRequired) {
					return 'acknowledgement_required' as const;
				}

				throw cause;
			}),
	);

	if (registration === 'acknowledgement_required') {
		return {
			ok: false,
			status: 409,
			error: 'Please read and accept the statement before entering.',
			fields: { acknowledgement: 'required' },
		};
	}

	if (registration === 'ticket_spent') {
		return { ok: false, status: 409, error: 'This standby ticket has already been used.' };
	}

	if (!registration) {
		return {
			ok: false,
			status: 409,
			error:
				submission.source === 'admin'
					? 'That way of adding a guest is not available while the session is in this state.'
					: isPremarket
						? 'The premarket is not open.'
						: standbyTicket
							? 'Standby isn’t open.'
							: 'Registration is not open.',
		};
	}

	return { ok: true, status: existingVisit ? 200 : 201, body: registration };
}

/**
 * Records the acknowledgement a guest's entry carries, or else finds the one they gave before. Returns
 * it while it stands, and `null` when there is none — which refuses the entry once
 * `ACKNOWLEDGEMENT_ENFORCED` is on.
 */
async function settleAcknowledgement(
	tx: Transaction,
	guestId: string,
	submission: Extract<GuestSubmission, { source: 'self' }>,
	device: GuestDevice | null,
): Promise<Acknowledgement | null> {
	const statement = AcknowledgementStatement.foodNeed;
	const acknowledgements = new GuestAcknowledgements(tx, guestId);
	const acknowledgement = submission.acknowledgement
		? await acknowledgements.record(submission.acknowledgement, {
				locale: submission.locale,
				installId: device?.installId ?? null,
			})
		: await acknowledgements.latest(statement);
	const current = acknowledgement?.isCurrentAt(new Date()) ? acknowledgement : null;

	if (!current && acknowledgementEnforced()) {
		throw new AcknowledgementRequired();
	}

	return current;
}
