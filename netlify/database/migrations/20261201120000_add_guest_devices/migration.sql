-- Which browsers have held which guest records, so the records one browser left behind after losing
-- its data, or one guest's several browsers, can be told apart. One row per guest and install ID —
-- the random ID a browser makes for itself on first launch — written when a guest's own phone
-- registers, signs up, or claims a record. Purely additive: nothing existing is read or changed, and
-- the table starts empty. Deleting the guest deletes their rows.
CREATE TABLE "guest_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"guest_id" uuid NOT NULL REFERENCES "guests"("id") ON DELETE CASCADE,
	"install_id" uuid NOT NULL,
	"first_source" text NOT NULL CONSTRAINT "guest_devices_first_source_check" CHECK ("first_source" IN ('registration', 'signup', 'claim')),
	"user_agent" text CONSTRAINT "guest_devices_user_agent_check" CHECK (char_length("user_agent") <= 512),
	"uses" integer NOT NULL DEFAULT 1,
	"first_seen_at" timestamptz NOT NULL DEFAULT now(),
	"last_seen_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX "guest_devices_guest_install_idx" ON "guest_devices" ("guest_id", "install_id");

-- Finds every record one browser has held.
CREATE INDEX "guest_devices_install_idx" ON "guest_devices" ("install_id");
