-- Every time a guest accepted a statement before asking for food: today, the "Before You Enter the
-- Lottery" statement a guest's own phone shows before a lottery or standby entry. One row per
-- acknowledgement, so a guest asked again a year on, or for a new version, gains a row. Purely
-- additive: nothing existing is read or changed, and the table starts empty. Deleting the guest
-- deletes their rows.
CREATE TABLE "guest_acknowledgements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"guest_id" uuid NOT NULL REFERENCES "guests"("id") ON DELETE CASCADE,
	"statement" text NOT NULL,
	"version" integer NOT NULL,
	"locale" text NOT NULL,
	"install_id" uuid,
	"acknowledged_at" timestamptz NOT NULL DEFAULT now()
);

-- Finds a guest's latest acknowledgement of one statement.
CREATE INDEX "guest_acknowledgements_guest_idx" ON "guest_acknowledgements" ("guest_id", "statement", "acknowledged_at");
