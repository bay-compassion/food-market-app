-- A record of every claim code a worker issues and every one a phone redeems, so staff can tell
-- which phone took a guest's record, when, and from whose code. `guest_claims` cannot answer that:
-- a code's row is deleted when it is redeemed. `kind` is 'issued' or 'redeemed'; see
-- `GuestClaimEventKind` in db/schema.mts.
--
-- New table only; nothing existing is changed. Deleting a guest deletes their events.
CREATE TABLE "guest_claim_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"guest_id" uuid NOT NULL REFERENCES "guests"("id") ON DELETE CASCADE,
	"kind" text NOT NULL,
	"replaced_device" boolean NOT NULL,
	"authority" text,
	"actor_id" text,
	"actor_name" text,
	"install_id" text,
	"created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "guest_claim_events_guest_idx" ON "guest_claim_events" ("guest_id", "created_at");
CREATE INDEX "guest_claim_events_install_idx" ON "guest_claim_events" ("install_id");
