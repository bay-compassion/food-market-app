/**
 * The vocabulary of `guest_devices`, shared by the schema and the server code that writes it.
 * A row there links a browser's install ID (`src/install-id.ts`) to a guest record it signed up,
 * registered, or claimed, so records that belong to one browser — or one person on several
 * browsers — can be told apart later. See "Guest devices" in `docs/data-model.md`.
 */

/** How a browser first came to hold a guest record. */
export const guestDeviceSources = ['registration', 'signup', 'claim'] as const;

export type GuestDeviceSource = (typeof guestDeviceSources)[number];

/** Longest user-agent string kept. Real ones run to a few hundred characters; anything longer is cut. */
export const userAgentMaxLength = 512;
