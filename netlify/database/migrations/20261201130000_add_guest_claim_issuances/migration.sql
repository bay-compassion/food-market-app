-- Every claim code a worker issues: who issued it, under which authority, from which browser, and
-- whether it was a manager's override that takes the record from a phone already holding it.
-- `guest_claims` cannot keep this: a code's row is replaced by the next and deleted once redeemed.
-- The phone that redeems a code is already recorded in `guest_devices`.
--
-- New table only; nothing existing is changed. Deleting a guest deletes their rows.
CREATE TABLE "guest_claim_issuances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"guest_id" uuid NOT NULL REFERENCES "guests"("id") ON DELETE CASCADE,
	"authority" text NOT NULL CONSTRAINT "guest_claim_issuances_authority_check" CHECK ("authority" IN ('worker', 'manager')),
	"replaces_device" boolean NOT NULL,
	"actor_id" text,
	"actor_name" text,
	"install_id" uuid,
	"created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX "guest_claim_issuances_guest_idx" ON "guest_claim_issuances" ("guest_id", "created_at");
