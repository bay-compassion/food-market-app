/**
 * What a signed-in worker is allowed to do.
 *
 * These are Auth0 API permissions, defined in the Auth0 dashboard and bundled into roles there —
 * see [`docs/roles.md`](../../docs/roles.md). Auth0 puts the ones a user holds into the
 * `permissions` claim of their access token, which the server reads on every admin request.
 *
 * Shared between the browser and the Netlify functions so both name them identically. The browser
 * uses them to hide what a worker cannot use; the server uses them to enforce it. Only the server
 * side is security — a hidden button is a courtesy, not a lock.
 */

export const permissions = [
	/** Admin-only staff account management. Owners stay managed in Auth0. */
	'manage:workers',
	/** Run the queue: call guests, change a visit's status, add a guest, close the day's session. */
	'run:queue',
	/** Set a session up and steer it: settings, questions, registration lifecycle, broadcasts. */
	'manage:sessions',
	/** Read the reports. Counts and rates only — these never name a guest. */
	'read:reports',
	/** Download the visit export, which carries guest names and phone numbers. */
	'export:guest-data',
	/**
	 * Open the guest database and a guest's profile: everyone on record, their visits across
	 * sessions, and the notes staff keep about them. Held by `admin`, `owner` and `team-leader` —
	 * a team leader looks guests up but does not take the whole list off the screen, so the grid's
	 * export and print stay on `export:guest-data`.
	 */
	'read:guest-profiles',
	/**
	 * Permanently delete a guest and every record about them, for a guest who asks — after typing
	 * the guest's phone number to confirm. Held by its own role, granted to the named person who
	 * answers data requests rather than to every admin; see `docs/roles.md`. It extends
	 * `read:guest-profiles`, since the guest database it is offered from only loads with that.
	 */
	'delete:guest-data',
	/**
	 * Put any guest's record on a phone with a QR code — including one already on another phone,
	 * which that phone loses once the code is scanned. A manager's override, for a guest with a new
	 * or wiped phone; a worker can only do this for a guest they have just added. It extends
	 * `run:queue` rather than standing alone — without that, the endpoint refuses at its first gate.
	 */
	'manage:guest-access',
	/**
	 * Replace the current session with fake data staged at a chosen lifecycle point, for demos and
	 * screenshots. Meant for its own role, granted to nobody by default — see `docs/roles.md`. Even
	 * granted, it loads nothing unless the deploy also sets `ENABLE_DEMO_DATA_TOOLS`. It also opens the
	 * Dev Mode screen's NFC tag writer, which works on every deploy: it only touches a tag held
	 * against the phone, so no endpoint is behind it.
	 */
	'manage:demo-data',
	/**
	 * Run the `/printing-station` page: take the name tags volunteers send from their phones and print
	 * them on the label printer. Held by staff roles, and alone by the account an unattended print
	 * desktop signs in as, so that machine carries nothing that can change the queue. The tags it
	 * receives carry a first name and last initial, nothing more.
	 */
	'print:name-tags',
	/**
	 * Open `/steward`: draw odds, temperature, draw history, and the record of odds changes. Held by
	 * its own role, granted to named stewards rather than to every admin; see `docs/roles.md`.
	 */
	'read:stewardship',
	/**
	 * Give a guest better odds in the draw than everyone else, from `/steward` or when adding them
	 * by hand. It extends `read:stewardship` there, and `run:queue` on the add-a-guest form.
	 */
	'manage:stewardship',
	/**
	 * Change or delete any staff note about a guest, including those from a session that has ended,
	 * and add or retire the categories notes are filed under. Without it a worker can change only
	 * the notes they wrote during the session still open — see `GuestNotePolicy`. Held by
	 * `team-leader`, `admin` and `owner`. It extends `run:queue`, which every notes endpoint needs.
	 */
	'manage:guest-notes',
] as const;

export type Permission = (typeof permissions)[number];

export function isPermission(value: unknown): value is Permission {
	return permissions.some((permission) => permission === value);
}

/**
 * The permissions in a token's `permissions` claim, ignoring anything unrecognised.
 *
 * A token with no claim at all yields none. That is the correct reading — a user Auth0 has not
 * given a role holds no permissions — but it is also what a misconfigured tenant looks like, so
 * see the rollout order in `docs/roles.md` before turning enforcement on.
 */
export function grantedPermissions(claim: unknown): Permission[] {
	return Array.isArray(claim) ? claim.filter(isPermission) : [];
}

export function hasPermission(granted: Permission[], permission: Permission) {
	return granted.includes(permission);
}
