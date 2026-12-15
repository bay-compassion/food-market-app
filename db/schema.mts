import { sql } from 'drizzle-orm';
import {
	boolean,
	check,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	pgView,
	text,
	time,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from 'drizzle-orm/pg-core';

import {
	GuestNote,
	GuestNoteCategory,
	guestNoteKinds,
	type GuestNoteKind,
} from '../src/models/guest-note.js';
import type { ClosureReason } from '../src/models/market-closure.js';
import {
	RaceEthnicity,
	raceEthnicityCodes,
	type RaceEthnicityCode,
} from '../src/models/race-ethnicity.js';
import type { AgeRange } from '../src/services/ageRanges.js';
import {
	guestDeviceSources,
	type GuestDeviceSource,
	userAgentMaxLength,
} from '../src/services/guest-devices.js';
import type { SessionStatus } from '../src/services/sessionStateMachine.js';
import type {
	VisitEventActor,
	VisitEventDetails,
	VisitEventKind,
} from '../src/services/visit-events.js';
import type { VisitTrack } from '../src/services/visit-track.js';
import type { VisitStatus } from '../src/services/visitStateMachine.js';

/** Where a market happens. Its time zone is what every local date and time there is read in. */
export const marketLocations = pgTable('market_locations', {
	id: uuid('id').defaultRandom().primaryKey(),
	name: text('name').notNull(),
	/** An IANA time zone name, such as `America/Los_Angeles`. */
	timeZone: text('time_zone').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * A weekly schedule. It occurs on the weekday of `startsOn`, and only its next occurrence is ever
 * a session — see `RecurrencePattern` in `src/models/recurrence-pattern.ts`.
 */
export const recurrencePatterns = pgTable(
	'recurrence_patterns',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		locationId: uuid('location_id')
			.notNull()
			.references(() => marketLocations.id),
		startsOn: date('starts_on').notNull(),
		/** Local wall-clock time at the location, with no time zone. */
		registrationOpensAt: time('registration_opens_at').notNull(),
		registrationDurationMinutes: integer('registration_duration_minutes').notNull().default(60),
		capacity: integer('capacity').notNull(),
		/** Minutes after the grace deadline the lottery draws on its own; null draws by hand. */
		lotteryDelayMinutes: integer('lottery_delay_minutes'),
		/** Minutes after registration opens the session ends on its own; null never does. */
		autoCloseAfterMinutes: integer('auto_close_after_minutes').default(720),
		/** When shopping starts, as local wall-clock time; null when the market has published none. */
		shoppingStartsAt: time('shopping_starts_at'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	},
	// One pattern per location for now; dropping this index is the change for several.
	(table) => [uniqueIndex('recurrence_patterns_location_idx').on(table.locationId)],
);

/**
 * A date the pattern would occur on but the market is closed. The pattern passes over it, so no
 * session is ever created for it; `reason` names the notice guests are shown (`ClosureReason` in
 * `src/models/market-closure.ts`).
 */
export const recurrencePatternClosures = pgTable(
	'recurrence_pattern_closures',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		recurrencePatternId: uuid('recurrence_pattern_id')
			.notNull()
			.references(() => recurrencePatterns.id, { onDelete: 'cascade' }),
		/** The location's local date the market is closed on. */
		date: date('date').notNull(),
		reason: text('reason').$type<ClosureReason>().notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		uniqueIndex('recurrence_pattern_closures_date_idx').on(table.recurrencePatternId, table.date),
	],
);

export const recurrencePatternQuestions = pgTable('recurrence_pattern_questions', {
	id: uuid('id').defaultRandom().primaryKey(),
	recurrencePatternId: uuid('recurrence_pattern_id')
		.notNull()
		.references(() => recurrencePatterns.id, { onDelete: 'cascade' }),
	prompt: text('prompt').notNull(),
	type: text('type').notNull().default('text'),
	required: boolean('required').notNull().default(false),
	position: integer('position').notNull().default(0),
});

export const marketEvents = pgTable(
	'market_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		locationId: uuid('location_id')
			.notNull()
			.references(() => marketLocations.id),
		/** The pattern that created this session; null for a one-off. */
		recurrencePatternId: uuid('recurrence_pattern_id').references(() => recurrencePatterns.id, {
			onDelete: 'set null',
		}),
		registrationOpensAt: timestamp('registration_opens_at', { withTimezone: true }).notNull(),
		registrationClosesAt: timestamp('registration_closes_at', { withTimezone: true }).notNull(),
		/** The brief late-arrival window after the guest UI closes registration. */
		registrationGraceEndsAt: timestamp('registration_grace_ends_at', { withTimezone: true }),
		capacity: integer('capacity').notNull(),
		/** Minutes after the grace deadline the lottery draws on its own; null draws by hand. */
		lotteryDelayMinutes: integer('lottery_delay_minutes'),
		/** Minutes after registration opens the session ends on its own; null never does. */
		autoCloseAfterMinutes: integer('auto_close_after_minutes'),
		/** When shopping starts, for display only: it gates nothing. Null when none is published. */
		shoppingStartsAt: timestamp('shopping_starts_at', { withTimezone: true }),
		status: text('status').$type<SessionStatus>().notNull().default('scheduled'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		// At most one unfinished session per location — what "the current session" relies on.
		uniqueIndex('market_events_one_unfinished_per_location_idx')
			.on(table.locationId)
			.where(sql`status <> 'ended'`),
	],
);

export const registrationQuestions = pgTable('registration_questions', {
	id: uuid('id').defaultRandom().primaryKey(),
	marketEventId: uuid('market_event_id')
		.notNull()
		.references(() => marketEvents.id, { onDelete: 'cascade' }),
	prompt: text('prompt').notNull(),
	type: text('type').notNull().default('text'),
	required: boolean('required').notNull().default(false),
	position: integer('position').notNull().default(0),
});

export const guests = pgTable(
	'guests',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		firstName: text('first_name').notNull(),
		lastName: text('last_name').notNull(),
		/** How to say the guest's name, written by the guest or a worker; null when neither has. */
		pronunciation: text('pronunciation'),
		/**
		 * The single staff note guests had before `guest_notes`, copied there by the migration that
		 * added it. Nothing reads or writes it now; it stays until a later backfill-then-drop removes it.
		 */
		staffNotes: text('staff_notes'),
		/** Still present for the pending backfill-then-drop follow-up; superseded by `ageRange`. */
		age: integer('age'),
		phone: text('phone').notNull(),
		normalizedPhone: text('normalized_phone').notNull(),
		/** Synthetic guest records must never reach external notification providers. */
		fake: boolean('fake').notNull().default(false),
		/** Hash of the browser-local credential. Null for admin-created and earlier guests. */
		deviceTokenHash: text('device_token_hash'),
		locale: text('locale').notNull(),
		/**
		 * How the guest describes themselves, in SPD 15 codes; null when never asked. Identity, not a
		 * per-visit snapshot, so it is asked once. Never reported except as aggregate counts.
		 */
		raceEthnicity: text('race_ethnicity').$type<RaceEthnicityCode>().array(),
		/** The guest's own words for `another`. Stays in this table: no report or export reads it. */
		raceEthnicityOther: text('race_ethnicity_other'),
		/** When the guest last answered, so reports take a person's latest answer across records. */
		raceEthnicityAnsweredAt: timestamp('race_ethnicity_answered_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		// `age_range`, `household_size`, `children_count`, and `seniors_count` still exist as physical
		// columns pending a later backfill-then-drop follow-up — household composition now lives only
		// on `visits`, snapshotted per visit rather than carried on the guest's identity.
	},
	(table) => [
		uniqueIndex('guests_device_token_hash_idx').on(table.deviceTokenHash),
		check(
			'guests_race_ethnicity_check',
			sql`${table.raceEthnicity} <@ ARRAY[${sql.raw(raceEthnicityCodes.map((code) => `'${code}'`).join(', '))}]::text[]`,
		),
		check(
			'guests_race_ethnicity_other_check',
			sql`char_length(${table.raceEthnicityOther}) <= ${sql.raw(String(RaceEthnicity.otherTextMaxLength))}`,
		),
	],
);

/**
 * A single-use code a worker shows as a QR code so a guest can adopt their record on their own
 * phone — a guest just added by hand, or, with a manager's override, any guest at all. Only the
 * token's hash is stored, a guest has at most one outstanding code, and the row is deleted the
 * moment it is redeemed.
 */
export const guestClaims = pgTable(
	'guest_claims',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		/**
		 * The device credential this code may replace — null when the guest has none. Redeeming only
		 * succeeds while the guest still holds exactly this one, so a code cannot overwrite a phone that
		 * adopted the record after it was issued. Non-null only for a manager's override.
		 */
		replacesDeviceTokenHash: text('replaces_device_token_hash'),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		uniqueIndex('guest_claims_guest_idx').on(table.guestId),
		uniqueIndex('guest_claims_token_hash_idx').on(table.tokenHash),
	],
);

/**
 * Every claim code a worker has issued: who, under which authority, from which browser, and whether
 * it was a manager's override that takes the record from a phone already holding it. `guest_claims`
 * cannot keep this, since a code's row is replaced by the next one and deleted once redeemed. The
 * phone that redeems a code is recorded in `guest_devices` (`first_source = 'claim'`). Append-only;
 * nothing updates or deletes a row except deleting the guest.
 */
export const guestClaimIssuances = pgTable(
	'guest_claim_issuances',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		/** A worker's code for a guest just added, or a manager's override for any guest. */
		authority: text('authority').$type<'worker' | 'manager'>().notNull(),
		/** Whether a phone held the record when the code was issued, so redeeming it takes it away. */
		replacesDevice: boolean('replaces_device').notNull(),
		/** The worker's Auth0 subject. Null only for a token without one. */
		actorId: text('actor_id'),
		/** The worker's name as their sign-in gave it at the time, not looked up later. */
		actorName: text('actor_name'),
		/** The worker's browser (`src/install-id.ts`), when it sent a well-formed install ID. */
		installId: uuid('install_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		index('guest_claim_issuances_guest_idx').on(table.guestId, table.createdAt),
		check(
			'guest_claim_issuances_authority_check',
			sql`${table.authority} IN ('worker', 'manager')`,
		),
	],
);

export const visits = pgTable(
	'visits',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		marketEventId: uuid('market_event_id')
			.notNull()
			.references(() => marketEvents.id),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id),
		status: text('status').$type<VisitStatus>().notNull().default('registered'),
		/**
		 * How the guest takes part: through the lottery and the line; in the premarket before it — a
		 * volunteer who shops first, with a guaranteed place and no number; or on standby after it,
		 * the postmarket, with no guarantee at all.
		 */
		track: text('track').$type<VisitTrack>().notNull().default('lottery'),
		/**
		 * The guest's queue number in the main series — what the draw or a worker gave them, and what
		 * their phone, text, and name tag show. Never changes once given; the line's order is
		 * `queueFront` and `queueOrder`. Null before the draw, and for a guest with a `priorityNumber`.
		 */
		queuePosition: integer('queue_position'),
		/** The number of a guest a worker put at the front ahead of others, shown as `P1`, `P2`, …. */
		priorityNumber: integer('priority_number'),
		/** A standby guest's number, shown as `S1`, `S2`, …, in the order they joined. */
		standbyNumber: integer('standby_number'),
		/** Whether a worker put this guest at the front: called before everyone else, in `queueOrder`. */
		queueFront: boolean('queue_front').notNull().default(false),
		/** The order the line is called in, within `queueFront`. Null for a visit not in the line. */
		queueOrder: integer('queue_order'),
		/** Relative odds in the lottery: a visit weighted 2 is twice as likely to be drawn as a 1. */
		lotteryWeight: integer('lottery_weight').notNull().default(1),
		/** What the automatic rule would have given this visit. A preview: the draw never reads it. */
		suggestedLotteryWeight: integer('suggested_lottery_weight'),
		ageRange: text('age_range').$type<AgeRange>(),
		householdSize: integer('household_size').notNull(),
		/** Snapshot of the guest's counts at the time of this visit, for accurate per-visit reporting. */
		childrenCount: integer('children_count').notNull().default(0),
		seniorsCount: integer('seniors_count').notNull().default(0),
		/** Snapshot used to reconcile renewed or duplicate guest records during later analysis. */
		normalizedPhone: text('normalized_phone'),
		calledAt: timestamp('called_at', { withTimezone: true }),
		/** When service finished. Null for a visit never served, and for one recorded after the fact. */
		servedAt: timestamp('served_at', { withTimezone: true }),
		answers: jsonb('answers').$type<Record<string, string | number>>().notNull().default({}),
		source: text('source').notNull().default('self'),
		accessTokenHash: text('access_token_hash').notNull().unique(),
		visitDate: date('visit_date')
			.notNull()
			.default(sql`CURRENT_DATE`),
		isFirstVisit: boolean('is_first_visit').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		check('visits_track_check', sql`${table.track} IN ('lottery', 'premarket', 'postmarket')`),
		check(
			'visits_standby_number_check',
			sql`${table.standbyNumber} IS NULL OR ${table.track} = 'postmarket'`,
		),
		uniqueIndex('visits_standby_number_idx')
			.on(table.marketEventId, table.standbyNumber)
			.where(sql`${table.standbyNumber} IS NOT NULL`),
	],
);

/**
 * A visit's history: one row per status change, written in the same transaction as the change
 * itself, naming who made it — plus a row each time its name tag is sent or printed. Append-only — nothing updates or deletes a row except the visit's
 * own deletion. Visits from before this table existed simply have no rows.
 */
export const visitEvents = pgTable(
	'visit_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		visitId: uuid('visit_id')
			.notNull()
			.references(() => visits.id, { onDelete: 'cascade' }),
		kind: text('kind').$type<VisitEventKind>().notNull(),
		toStatus: text('to_status').$type<VisitStatus>().notNull(),
		actorKind: text('actor_kind').$type<VisitEventActor['kind']>().notNull(),
		/** The worker's Auth0 subject. Null for a guest or the system, or a token without one. */
		actorId: text('actor_id'),
		/** The worker's name as their sign-in gave it at the time, not looked up later. */
		actorName: text('actor_name'),
		details: jsonb('details').$type<VisitEventDetails>().notNull().default({}),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [index('visit_events_visit_idx').on(table.visitId, table.createdAt)],
);

/**
 * Every change a steward has made to a person's odds, oldest to newest; the newest that covers a
 * draw is what the draw uses, and a weight of 1 holds someone at Standard on purpose. Nothing
 * updates or deletes a row except deleting the guest. It is anchored on the guest record the steward
 * chose and read per person, because the ids `GuestReconciliation` hands out are never stored.
 */
export const lotteryOddsChanges = pgTable(
	'lottery_odds_changes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		previousWeight: integer('previous_weight').notNull(),
		weight: integer('weight').notNull(),
		/** Set when the change covers this one session only. */
		marketEventId: uuid('market_event_id').references(() => marketEvents.id, {
			onDelete: 'cascade',
		}),
		/** Set when the change stops covering draws after this time. */
		endsAt: timestamp('ends_at', { withTimezone: true }),
		reason: text('reason').notNull(),
		note: text('note'),
		/** The steward's Auth0 subject. */
		actorId: text('actor_id'),
		/** The steward's name as their sign-in gave it at the time, not looked up later. */
		actorName: text('actor_name'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [index('lottery_odds_changes_guest_idx').on(table.guestId, table.createdAt)],
);

/**
 * The labels a staff note can be filed under ("Warning", "Escalate to Lead", …). Retiring one sets
 * `archivedAt` instead of deleting it, so the notes filed under it keep their label.
 */
export const guestNoteCategories = pgTable(
	'guest_note_categories',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		label: text('label').notNull(),
		archivedAt: timestamp('archived_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		uniqueIndex('guest_note_categories_active_label_idx')
			.on(sql`lower(${table.label})`)
			.where(sql`${table.archivedAt} IS NULL`),
		check(
			'guest_note_categories_label_check',
			sql`char_length(btrim(${table.label})) BETWEEN 1 AND ${sql.raw(String(GuestNoteCategory.labelMaxLength))}`,
		),
	],
);

/**
 * What workers keep about a guest, one row per note, newest last. Read and written only through the
 * admin API and never sent to the guest's own phone; deleting the guest deletes them. Who may change
 * a note is `GuestNotePolicy`'s call, which is why the author and the session are kept.
 */
export const guestNotes = pgTable(
	'guest_notes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		/** The session open when the note was written; null for a note written between sessions. */
		marketEventId: uuid('market_event_id').references(() => marketEvents.id, {
			onDelete: 'set null',
		}),
		categoryId: uuid('category_id').references(() => guestNoteCategories.id),
		kind: text('kind').$type<GuestNoteKind>().notNull(),
		/** The note's words: required for a `text` note, an optional remark on any other kind. */
		body: text('body'),
		/** A structured note's particulars, shaped by its `kind`. */
		data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
		/** The author's Auth0 subject. */
		authorId: text('author_id'),
		/** The author's name as their sign-in gave it at the time, not looked up later. */
		authorName: text('author_name'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		index('guest_notes_guest_idx').on(table.guestId, table.createdAt),
		check(
			'guest_notes_kind_check',
			sql`${table.kind} IN (${sql.raw(guestNoteKinds.map((kind) => `'${kind}'`).join(', '))})`,
		),
		check(
			'guest_notes_body_check',
			sql`char_length(${table.body}) <= ${sql.raw(String(GuestNote.bodyMaxLength))}`,
		),
		check('guest_notes_text_body_check', sql`${table.kind} <> 'text' OR ${table.body} IS NOT NULL`),
	],
);

/**
 * Which browsers have held which guest records: one row per guest and install ID, written whenever a
 * guest's own phone registers, signs up, or claims a record. It is how two records left by one
 * browser that lost its data, or one guest's several browsers, are told apart. The install ID names a
 * browser, not a person, and is not a credential; deleting the guest deletes these rows.
 */
export const guestDevices = pgTable(
	'guest_devices',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		installId: uuid('install_id').notNull(),
		/** How this browser first came to hold the record. */
		firstSource: text('first_source').$type<GuestDeviceSource>().notNull(),
		/** The browser's user-agent string as of its latest visit, cut to `userAgentMaxLength`. */
		userAgent: text('user_agent'),
		/** How many times this browser has registered, signed up, or claimed for this guest. */
		uses: integer('uses').notNull().default(1),
		firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
		lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		uniqueIndex('guest_devices_guest_install_idx').on(table.guestId, table.installId),
		index('guest_devices_install_idx').on(table.installId),
		check(
			'guest_devices_first_source_check',
			sql`${table.firstSource} IN (${sql.raw(guestDeviceSources.map((source) => `'${source}'`).join(', '))})`,
		),
		check(
			'guest_devices_user_agent_check',
			sql`char_length(${table.userAgent}) <= ${sql.raw(String(userAgentMaxLength))}`,
		),
	],
);

/**
 * Every time a guest accepted a statement before asking for food — today the "Before You Enter the
 * Lottery" statement, asked before a lottery or standby entry from the guest's own phone. Which
 * statements exist, their current versions, and how long an acknowledgement stands are in
 * `AcknowledgementStatement` (`src/models/acknowledgement.ts`), not here. Append-only: a guest asked
 * again a year on, or for a new version, gains a row, and nothing updates or deletes one except
 * deleting the guest.
 */
export const guestAcknowledgements = pgTable(
	'guest_acknowledgements',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		/** `AcknowledgementStatement.id`. */
		statement: text('statement').notNull(),
		/** The version of the statement the guest was shown. */
		version: integer('version').notNull(),
		/** The language the guest read it in. */
		locale: text('locale').notNull(),
		/** The browser it came from (`src/install-id.ts`), when it sent a well-formed install ID. */
		installId: uuid('install_id'),
		acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		index('guest_acknowledgements_guest_idx').on(
			table.guestId,
			table.statement,
			table.acknowledgedAt,
		),
	],
);

export const pushSubscriptions = pgTable(
	'push_subscriptions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		visitId: uuid('visit_id')
			.notNull()
			.references(() => visits.id, { onDelete: 'cascade' }),
		endpoint: text('endpoint').notNull(),
		p256dh: text('p256dh').notNull(),
		auth: text('auth').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [
		uniqueIndex('push_subscriptions_visit_idx').on(table.visitId),
		uniqueIndex('push_subscriptions_endpoint_idx').on(table.endpoint),
	],
);

export const notificationDeliveries = pgTable(
	'notification_deliveries',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		visitId: uuid('visit_id')
			.notNull()
			.references(() => visits.id, { onDelete: 'cascade' }),
		type: text('type').notNull(),
		dedupeKey: text('dedupe_key').notNull(),
		/** Which transport delivers this row: 'push' via web-push, 'sms' via Twilio. */
		channel: text('channel').$type<'push' | 'sms'>().notNull().default('push'),
		title: text('title'),
		body: text('body'),
		status: text('status').notNull().default('pending'),
		attempts: integer('attempts').notNull().default(0),
		lastError: text('last_error'),
		claimedAt: timestamp('claimed_at', { withTimezone: true }),
		claimedBy: text('claimed_by'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		sentAt: timestamp('sent_at', { withTimezone: true }),
	},
	(table) => [
		uniqueIndex('notification_deliveries_visit_dedupe_channel_idx').on(
			table.visitId,
			table.dedupeKey,
			table.channel,
		),
		index('notification_deliveries_status_idx').on(table.status, table.createdAt),
		index('notification_deliveries_claim_idx').on(
			table.status,
			table.channel,
			table.claimedAt,
			table.createdAt,
		),
	],
);

export const smsSubscriptions = pgTable(
	'sms_subscriptions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		consentedAt: timestamp('consented_at', { withTimezone: true }).notNull().defaultNow(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [uniqueIndex('sms_subscriptions_guest_idx').on(table.guestId)],
);

/**
 * The Twilio sender that received a STOP from a guest. Twilio blocks both the Messaging Service
 * and that sender, so a later website re-consent must clear both records through the Consent API.
 */
export const smsOptOuts = pgTable(
	'sms_opt_outs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		guestId: uuid('guest_id')
			.notNull()
			.references(() => guests.id, { onDelete: 'cascade' }),
		senderPhone: text('sender_phone').notNull(),
		optedOutAt: timestamp('opted_out_at', { withTimezone: true }).notNull().defaultNow(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [uniqueIndex('sms_opt_outs_guest_idx').on(table.guestId)],
);

/** Anonymous completed shopping: one row per household, never a fabricated guest or visit. */
/**
 * A place on the standby list, pulled by scanning the session's code at the market before the
 * guest fills in their details. It holds the next S number, so the list keeps scan order, and it is
 * spent once, when the form arrives. Only the token's hash is stored. See `docs/standby.md`.
 */
export const standbyTickets = pgTable(
	'standby_tickets',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		marketEventId: uuid('market_event_id')
			.notNull()
			.references(() => marketEvents.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull().unique(),
		standbyNumber: integer('standby_number').notNull(),
		issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
		/** When the guest's form spent it; null while it is still waiting for one. */
		usedAt: timestamp('used_at', { withTimezone: true }),
		visitId: uuid('visit_id').references(() => visits.id, { onDelete: 'set null' }),
	},
	(table) => [unique('standby_tickets_number_unique').on(table.marketEventId, table.standbyNumber)],
);

export const householdServiceEntries = pgTable(
	'household_service_entries',
	{
		/** Client-generated operation id makes a retried create idempotent. */
		id: uuid('id').primaryKey(),
		marketEventId: uuid('market_event_id')
			.notNull()
			.references(() => marketEvents.id),
		householdSize: integer('household_size').notNull(),
		/** Original submitted size, retained so a retry still matches after another worker corrects it. */
		initialHouseholdSize: integer('initial_household_size').notNull(),
		createdBy: text('created_by'),
		updatedBy: text('updated_by'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		voidedAt: timestamp('voided_at', { withTimezone: true }),
		version: integer('version').notNull().default(1),
	},
	(table) => [
		index('household_service_entries_event_idx').on(table.marketEventId),
		check('household_service_entries_size_check', sql`${table.householdSize} BETWEEN 1 AND 30`),
	],
);

/**
 * Every household served, one row each: served visits and count-only entries that were not undone.
 * A count-only row has only a session and a household size; the rest is null because it was never
 * collected. `existing()` because the migration, not drizzle, defines the query.
 */
export const servedHouseholds = pgView('served_households', {
	/** The row's id in `visits` or `household_service_entries`, as `kind` says. */
	id: uuid('id').notNull(),
	kind: text('kind').$type<'visit' | 'count_only'>().notNull(),
	marketEventId: uuid('market_event_id').notNull(),
	guestId: uuid('guest_id'),
	track: text('track').$type<VisitTrack>(),
	householdSize: integer('household_size').notNull(),
	childrenCount: integer('children_count'),
	seniorsCount: integer('seniors_count'),
	ageRange: text('age_range').$type<AgeRange>(),
	servedAt: timestamp('served_at', { withTimezone: true }),
}).existing();
