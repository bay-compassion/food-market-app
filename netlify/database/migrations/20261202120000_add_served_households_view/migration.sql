-- Every household served, one row each: served visits together with the count-only entries that
-- have not been undone. `kind` says which table a row came from, and `id` is its id there.
--
-- A count-only entry names no guest and records only a household size, so everything else is null,
-- never zero. Its `served_at` is null too: `created_at` there is when it was typed in, which may be
-- days after the shopping.
--
-- New view only; no table or row is changed. While it exists, Postgres refuses to drop or retype a
-- column it reads; see docs/migrations.md.
CREATE VIEW "served_households" AS
SELECT
	"id",
	'visit'::text AS "kind",
	"market_event_id",
	"guest_id",
	"track",
	"household_size",
	"children_count",
	"seniors_count",
	"age_range",
	"served_at"
FROM "visits"
WHERE "status" = 'served'
UNION ALL
SELECT
	"id",
	'count_only'::text,
	"market_event_id",
	NULL::uuid,
	NULL::text,
	"household_size",
	NULL::integer,
	NULL::integer,
	NULL::text,
	NULL::timestamptz
FROM "household_service_entries"
WHERE "voided_at" IS NULL;
