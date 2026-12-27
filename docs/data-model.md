<!-- diagram-sources: db/schema.mts=42388d35785a -->

# Database structure

A map of every table this app stores data in, and how they relate. The tables are defined in
[`../db/schema.mts`](../db/schema.mts); the migrations that created them are in
`netlify/database/migrations/` (see [`migrations.md`](migrations.md)).

The diagram is written in [Mermaid](https://mermaid.js.org/), a plain-text diagram format GitHub
renders automatically when viewing this file on github.com. It is maintained by hand — see
[keeping the diagrams honest](#keeping-the-diagrams-honest) at the bottom.

Companion diagrams: [`session-lifecycle.md`](session-lifecycle.md) for the states a market session
moves through, and [`user-journey.md`](user-journey.md) for the path a guest takes through the app.

```mermaid
erDiagram
    market_locations ||--o{ market_events : "hosts"
    market_locations ||--o| recurrence_patterns : "repeats on"
    recurrence_patterns ||--o{ recurrence_pattern_questions : "asks"
    recurrence_patterns ||--o{ recurrence_pattern_closures : "skips"
    recurrence_patterns |o--o{ market_events : "created"
    market_events ||--o{ registration_questions : "asks"
    market_events ||--o{ visits : "hosts"
    market_events ||--o{ household_service_entries : "counts anonymous shopping"
    market_events ||--o{ standby_tickets : "holds standby places for"
    visits |o--o| standby_tickets : "spent a"
    guests ||--o{ visits : "attends"
    visits ||--o| push_subscriptions : "notifies"
    guests ||--o| sms_subscriptions : "consents"
    guests ||--o| sms_opt_outs : "records STOP"
    guests ||--o| guest_claims : "awaits a phone"
    guests ||--o{ guest_claim_issuances : "had codes issued by"
    visits ||--o{ notification_deliveries : "queues"
    visits ||--o{ visit_events : "records"
    guests ||--o{ lottery_odds_changes : "has odds set by"
    market_events |o--o{ lottery_odds_changes : "scopes"
    guests ||--o{ guest_notes : "has noted by staff"
    guests ||--o{ guest_devices : "was held by"
    guests ||--o{ guest_acknowledgements : "accepted"
    market_events |o--o{ guest_notes : "was open for"
    guest_note_categories |o--o{ guest_notes : "files"

    market_locations {
        uuid id PK
        text name
        text time_zone "IANA name; local dates and times are read in it"
        timestamptz created_at
    }

    recurrence_patterns {
        uuid id PK
        uuid location_id FK "unique: one pattern per location for now"
        date starts_on "repeats weekly on this date's weekday"
        time registration_opens_at "local wall-clock time"
        integer registration_duration_minutes
        integer capacity
        integer lottery_delay_minutes "nullable; null draws by hand"
        integer auto_close_after_minutes "nullable; null never closes automatically"
        time shopping_starts_at "nullable; local wall-clock time shopping is published to start"
        timestamptz created_at
        timestamptz updated_at
    }

    recurrence_pattern_closures {
        uuid id PK
        uuid recurrence_pattern_id FK "cascade delete; unique with date"
        date date "local date the market is closed; the pattern passes over it"
        text reason "ClosureReason: names the localized notice guests see"
        timestamptz created_at
    }

    recurrence_pattern_questions {
        uuid id PK
        uuid recurrence_pattern_id FK "cascade delete; copied onto each new session"
        text prompt
        text type "text | scale"
        boolean required
        integer position
    }

    market_events {
        uuid id PK
        uuid location_id FK "at most one unfinished session per location"
        uuid recurrence_pattern_id FK "nullable; null for a one-off; set null when the pattern is deleted"
        timestamptz registration_opens_at
        timestamptz registration_closes_at
        timestamptz registration_grace_ends_at "nullable; freezes the lottery pool when reached"
        integer capacity
        integer lottery_delay_minutes "nullable; minutes after the grace deadline"
        integer auto_close_after_minutes "nullable; minutes after registration opens"
        timestamptz shopping_starts_at "nullable; published time only, gates nothing"
        text status "see session-lifecycle.md"
        timestamptz created_at
    }

    registration_questions {
        uuid id PK
        uuid market_event_id FK "cascade delete"
        text prompt
        text type "text | scale"
        boolean required
        integer position
    }

    guests {
        uuid id PK
        text first_name
        text last_name
        text pronunciation "nullable; how to say the guest's name"
        text staff_notes "nullable; superseded by guest_notes, dropped in a later migration"
        integer age "nullable; superseded by age_range, dropped in a later migration"
        text phone
        text normalized_phone
		boolean fake "suppresses external SMS for synthetic guests"
		text device_token_hash UK "nullable; authenticates self-service sign-ups from one browser"
        text locale
        text_array race_ethnicity "nullable; SPD 15 codes, null when never asked"
        text race_ethnicity_other "nullable; the guest's own words for some other race or ethnicity"
        timestamptz race_ethnicity_answered_at "nullable; latest answer wins across records"
        timestamptz created_at
    }

    visits {
        uuid id PK
        uuid market_event_id FK
        uuid guest_id FK
        text status "see session-lifecycle.md"
        text track "lottery | premarket: a volunteer shopping first, with no number | postmarket: standby"
        integer queue_position "the guest's number; never changes once given"
        integer priority_number "P1, P2, ... for a guest a worker put at the front"
        integer standby_number "S1, S2, ... for a standby guest, in the order they joined"
        boolean queue_front "put at the front: called before everyone else"
        integer queue_order "call order within queue_front; never shown"
        integer lottery_weight "relative odds the draw used; 1 unless a steward raised them"
        integer suggested_lottery_weight "nullable; what the automatic rule would give; a preview only"
        text age_range "nullable; 0-17 | 18-29 | ... | 75+, entered at this visit"
        integer household_size "entered at this visit"
        integer children_count "shopping for, entered at this visit"
        integer seniors_count "55+, shopping for, entered at this visit"
		text normalized_phone "nullable snapshot for later reconciliation"
        timestamptz called_at
        timestamptz served_at "null when never served, or recorded after the session ended"
        jsonb answers "registration question answers"
        text source "self | admin"
        text access_token_hash UK
        date visit_date
        boolean is_first_visit "the guest record had no visit to any earlier session"
        timestamptz created_at
    }

    lottery_odds_changes {
        uuid id PK
        uuid guest_id FK "anchor record; read per person"
        integer previous_weight
        integer weight "1 holds the person at Standard on purpose"
        uuid market_event_id FK "nullable; covers this session only"
        timestamptz ends_at "nullable; stops covering draws after this"
        text reason
        text note "nullable"
        text actor_id "the steward's Auth0 subject"
        text actor_name "as their sign-in gave it at the time"
        timestamptz created_at
    }

    guest_notes {
        uuid id PK
        uuid guest_id FK "cascade delete"
        uuid market_event_id FK "nullable; the session open when written; set null if it is deleted"
        uuid category_id FK "nullable"
        text kind "text | screenshot_notice"
        text body "nullable for a structured note; up to 2,000 characters"
        jsonb data "a structured note's particulars, by kind"
        text author_id "nullable; the worker's Auth0 subject"
        text author_name "nullable; as their sign-in gave it at the time"
        timestamptz created_at
        timestamptz updated_at
    }

    guest_note_categories {
        uuid id PK
        text label "unique among categories still offered"
        timestamptz archived_at "nullable; retired, but kept for notes filed under it"
        timestamptz created_at
    }

    visit_events {
        uuid id PK
        uuid visit_id FK "cascade delete"
        text kind "registered | added | premarket_check_in | drawn | not_drawn | repeat_entry | called | served | no_show | returned | cancelled | tag_sent | tag_printed | corrected"
        text to_status "the status the visit moved to; for a name tag, the one it was in"
        text actor_kind "guest | worker | system"
        text actor_id "nullable; the worker's Auth0 subject"
        text actor_name "nullable; the worker's name as their sign-in gave it then"
        jsonb details "placement, the number given or printed, or why it was cancelled"
        timestamptz created_at
    }

    household_service_entries {
        uuid id PK "client operation id; retry-safe"
        uuid market_event_id FK
        integer household_size "1–30; one completed shopping household"
        integer initial_household_size "original create payload for retry matching"
        text created_by "nullable; worker Auth0 subject"
        text updated_by "nullable; last correcting worker"
        timestamptz created_at "recorded at; not necessarily shopping time"
        timestamptz updated_at
        timestamptz voided_at "nullable; undone entries excluded from totals"
        integer version "optimistic correction guard"
    }

    standby_tickets {
        uuid id PK
        uuid market_event_id FK "cascade delete"
        text token_hash "unique; SHA-256 of the ticket the guest's phone holds"
        integer standby_number "the S number it holds; unique per session"
        timestamptz issued_at "when the guest scanned the code"
        timestamptz used_at "nullable; when their form spent it"
        uuid visit_id FK "nullable; the visit it became"
    }

    push_subscriptions {
        uuid id PK
        uuid visit_id FK "unique; cascade delete"
        text endpoint UK
        text p256dh
        text auth
        timestamptz created_at
        timestamptz updated_at
    }

    notification_deliveries {
        uuid id PK
        uuid visit_id FK "cascade delete"
        text type "called | registration_closed | lottery_selected | ..."
        text dedupe_key "unique per visit and channel"
        text channel "push | sms"
        text title
        text body
        text status "pending | sent | failed | skipped"
        integer attempts
        text last_error
		timestamptz claimed_at "nullable; five-minute worker lease"
		text claimed_by "nullable; workload event holding the lease"
        timestamptz created_at
        timestamptz sent_at
    }

    sms_subscriptions {
        uuid id PK
        uuid guest_id FK "unique; cascade delete"
        timestamptz consented_at
        timestamptz created_at
    }

    sms_opt_outs {
        uuid id PK
        uuid guest_id FK "unique; cascade delete"
        text sender_phone "Twilio number that received STOP"
        timestamptz opted_out_at
        timestamptz created_at
    }

    guest_devices {
        uuid id PK
        uuid guest_id FK "cascade delete; unique with install_id"
        uuid install_id "the browser's own random ID; not a credential"
        text first_source "registration | signup | claim"
        text user_agent "nullable; as of the latest use, up to 512 characters"
        integer uses
        timestamptz first_seen_at
        timestamptz last_seen_at
    }

    guest_acknowledgements {
        uuid id PK
        uuid guest_id FK "cascade delete"
        text statement "AcknowledgementStatement id, e.g. food-need"
        integer version "the statement's version the guest was shown"
        text locale "the language it was read in"
        uuid install_id "nullable; the browser it came from"
        timestamptz acknowledged_at
    }

    guest_claims {
        uuid id PK
        uuid guest_id FK "unique; cascade delete"
        text token_hash UK "single-use code a worker shows as a QR code"
        text replaces_device_token_hash "nullable; the device credential it may replace"
        timestamptz expires_at "fifteen minutes after it was issued"
        timestamptz created_at
    }

    guest_claim_issuances {
        uuid id PK
        uuid guest_id FK "cascade delete"
        text authority "worker | manager"
        boolean replaces_device "a phone held the record when it was issued"
        text actor_id "nullable; the worker's Auth0 subject"
        text actor_name "nullable; the worker's name at the time"
        uuid install_id "nullable; the worker's browser"
        timestamptz created_at
    }
```

A few things the diagram can't show on its own:

- **A `visit` is one guest at one market session.** It's the row that carries everything about that
  appearance — queue position, status, household composition, the answers given at registration —
  while `guests` holds only the long-lived identity reused across sessions: name, phone, and the
  device credential. Household composition (age range, household size, children/seniors counts)
  is entered fresh at each visit rather than carried on the guest, and the browser keeps its own
  last-entered copy in `localStorage` purely to prefill the next visit's form.
- **A volunteer who shops before the line is a guest with a `premarket` visit.** They check in
  from the premarket link or its QR code (or a worker adds them), any time on market day until the
  session ends. The visit is `served` from the start, with no number and no place in line, so the
  draw never sees it and it takes none of the session's capacity. A guest has one visit per session:
  checking in moves any lottery entry they hold to the premarket rather than adding a second visit.
- **`guests` still has `age_range`, `household_size`, `children_count`, and `seniors_count`
  columns in the database that this diagram omits.** Application code stopped reading and writing
  them once household composition moved to `visits` — they're mid backfill-then-drop, waiting on a
  later migration to actually remove them (see
  [`migrations.md`](migrations.md#the-backfill-then-drop-rule)).
- **`called_at` and `served_at` are the timing reporting measures from.** Both are null for a visit
  a worker recorded after its session had already ended — that guest was handed food outside the
  app, and stamping a time would be inventing one.
- **`visit_events` is each visit's history: one row per status change, naming who made it.** Every
  write that changes a visit's status adds its row in the same transaction, so the two never
  disagree. It is append-only. A worker is named by their Auth0 subject and by the name their
  sign-in carried at the time — copied, not looked up, so the history still reads correctly after
  a volunteer leaves. Visits from before the table existed have no rows; nothing was backfilled
  from `called_at` and `served_at`, since those cannot say who acted. Name tags add rows that change
  no status: `tag_sent` when a volunteer sends one to the print station, and `tag_printed` when the
  station removes it after printing, under the station's account. The station's own on-screen list
  is gone on a reload; these rows are the lasting record. The printer test tag belongs to no visit
  and records nothing. A status set after a session ended, to reconcile what was not recorded on the
  day, is a `corrected` row whose `details.fromStatus` keeps the status it replaced.
- **The device token is the self-service guest credential.** The opaque token exists only in the
  browser; the database stores its hash in `device_token_hash`. Existing rows and guests added by
  an admin have no device credential until the guest scans a worker's QR code.
- **`guest_claims` holds at most one outstanding QR code per guest, and only while it is
  outstanding.** A worker can issue one only for a guest whose `device_token_hash` is still null
  and who was added moments ago; a manager can issue one for any guest. Each code records the
  device credential it may replace in `replaces_device_token_hash` — null unless it is a manager's
  override — and redeeming it only succeeds while the guest still holds exactly that. Issuing
  another replaces the first. Redeeming it sets the guest's device credential, gives
  their visit in the current session a fresh `access_token_hash`, and deletes the row, all in one
  transaction. An expired, unredeemed row is harmless — it holds only a hash — and goes when the
  guest does.
- **`guest_claim_issuances` keeps what `guest_claims` cannot: every code a worker issued.** One
  row per code, written in the same transaction as the code, naming the worker, their authority,
  their browser, and whether a manager's override will take the record from a phone that holds it.
  The phone that redeems a code is recorded in `guest_devices` with `first_source = 'claim'`, so
  the two together say who handed a record to which phone. Append-only; it goes when the guest does.
- **`guest_devices` records which browsers have held which guest records.** A row is one guest
  and one install ID — the random ID a browser makes for itself on first launch
  (`src/install-id.ts`), which survives "Forget me" and is replaced only when the browser's site
  data is cleared. It is written in the same transaction as a guest's own registration, sign-up,
  or claim, never for a worker's request, which comes from the worker's device. Since a
  `device_token_hash` belongs to one guest row, it cannot link two rows; this table can. Several
  guests under one install ID are one browser that lost its device token, or a phone several people
  share; several install IDs under one guest are one person's several browsers. Nothing reads it in
  the app yet: it is there to be queried, and later to feed the warehouse's reconciliation.
- **`guest_acknowledgements` records each time a guest accepted a statement before asking for
  food** — today the "Before You Enter the Lottery" statement, asked before a guest's own lottery
  or standby entry, never a worker's or a volunteer's premarket check-in. It is written in the
  entry's own transaction, so an entry that fails records nothing. Which statements exist, their
  current versions, and the one year an acknowledgement stands for live in
  `AcknowledgementStatement` (`src/models/acknowledgement.ts`), not in the table. A guest asked
  again gains a row. Append-only; it goes when the guest does.
- **`guests.fake` records synthetic-data provenance.** The fake-data seed and Dev Mode scenario
  loader set it explicitly; ordinary registrations default to `false`. SMS deliveries for a fake
  guest are recorded as skipped before the Twilio transport is called. Phone-number patterns are
  not used for ongoing delivery decisions.
- **`visits.normalized_phone` preserves the submitted phone number in normalized form.** Renewed
  information can update the long-lived guest profile without erasing the phone signal that was
  present on an earlier visit, so later analysis can reconcile possible duplicate guest records.
- **`sms_opt_outs` retains only active STOP state.** It remembers which Twilio sender received the
  keyword because Twilio blocks both that Messaging Service and the individual sender. A later
  website re-consent clears both through Twilio's Consent Management API before restoring the
  `sms_subscriptions` row; an inbound START removes the opt-out row directly.
- **Only `market_events → registration_questions`, `visits → push_subscriptions`,
  `visits → notification_deliveries`, `visits → visit_events`, `guests → sms_subscriptions`,
  `guests → sms_opt_outs`, `guests → guest_claims`, `guests → guest_claim_issuances`,
  `guests → lottery_odds_changes`,
  `guests → guest_notes`, `guests → guest_devices`, `guests → guest_acknowledgements`, and
  `market_events → lottery_odds_changes`
  cascade on delete.**
  `market_events → guest_notes` sets the note's session to null instead, so deleting a test
  session never takes a kept guest's notes with it.
  `visits` itself has plain references, so a guest or market event with visits can't simply be
  deleted.

## The warehouse schema

The diagram covers the operational tables in the `public` schema. The same database also holds a
`warehouse` schema of frozen, aggregate snapshots (`snapshots`, `session_facts`, `period_reach`,
`period_composition`, `period_lottery`), defined in
[`../db/warehouse-schema.mts`](../db/warehouse-schema.mts). It holds no guest or visit ids and
references none of the tables above. See [`data-warehousing.md`](data-warehousing.md).

## Keeping the diagrams honest

Each diagram document starts with a `diagram-sources` comment listing the files it was drawn from
and a fingerprint of each. `pnpm run check:diagrams` recomputes those fingerprints and fails when one
has changed, so a schema edit can't quietly leave this page describing a database that no longer
exists. After reviewing (and fixing, if needed) the diagram, run
`pnpm run check:diagrams --update` to record that it was checked. `pnpm run checks` runs this
alongside the other pre-merge checks.

## Count-only completed shopping

`household_service_entries` records completed shopping without creating a guest identity or a
visit. Staff enter household size during service or against a closed session. Missing demographic
counts remain uncollected; they are not recorded as zero. Creating a row uses a client operation ID;
retrying that ID returns the original row rather than adding another household. Corrections and
undo use a version check, retain the row, and record the most recent worker and correction time.
These fields are attribution, not a complete history of every correction.

Session and monthly service totals include non-voided count-only households, with separate
count-only subtotals. People served with repeats sums household sizes at every completed shopping.
Monthly unique guests, monthly unique household members, demographics, and service timing remain
identified-only. Anonymous households cannot be deduplicated across sessions. The identified visit
CSV remains an export of visits; report CSV downloads include the count-only totals.

### The `served_households` view

`served_households` puts both kinds of service in one place, one row per household served: visits
with status `served`, and count-only entries that were not undone. It stores nothing itself, so it
is not in the diagram. `kind` is `visit` or `count_only`, and `id` is the row's id in that table.

A count-only row has only a session and a household size. Its `guest_id`, `track`,
`children_count`, `seniors_count`, `age_range`, and `served_at` are null because they were never
collected, so do not read them as zero. Filter by session date through `market_event_id`, as the
reports do. The reports do not read the view yet.

`guest_id` is a guest record, not a person. One person can have several records, so
`count(DISTINCT guest_id)` can be higher than the number of people served.
