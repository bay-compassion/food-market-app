-- A date the recurrence pattern skips: the market is closed that day, so the pattern passes over it
-- and never creates a session for it. `reason` names the localized notice guests see, such as
-- 'general'; see `ClosureReason` in src/models/market-closure.ts.
--
-- New table only; nothing existing is changed. Deleting a pattern deletes its closures.
CREATE TABLE "recurrence_pattern_closures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"recurrence_pattern_id" uuid NOT NULL REFERENCES "recurrence_patterns"("id") ON DELETE CASCADE,
	"date" date NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "recurrence_pattern_closures_date_idx"
	ON "recurrence_pattern_closures" ("recurrence_pattern_id", "date");
