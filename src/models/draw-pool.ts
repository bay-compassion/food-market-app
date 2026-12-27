/** What the pool needs to know about one registered visit. */
export type PoolEntry = {
	id: string;
	/** `self` for a guest's own registration, `admin` for one a worker added by hand. */
	source: string;
	normalizedPhone: string | null;
	createdAt: Date;
};

/**
 * Which registered visits the lottery draws from: one per phone number.
 *
 * A guest's identity is their browser, so anyone can register again from a second one. Of the
 * visits guests registered themselves with the same number, the earliest is drawn from and the rest
 * are repeats. The number is all that is compared: names vary too much between entries to match on.
 *
 * A visit a worker added is never a repeat, and never makes another visit one. That is how staff
 * give a chance to a second household sharing a phone.
 */
export class DrawPool<Entry extends PoolEntry> {
	private readonly counted: ReadonlyMap<string, Entry>;

	constructor(private readonly entries: readonly Entry[]) {
		const counted = new Map<string, Entry>();

		for (const entry of entries) {
			const phone = DrawPool.limitedPhone(entry);
			const earliest = phone && counted.get(phone);

			if (phone && (!earliest || DrawPool.isEarlier(entry, earliest))) {
				counted.set(phone, entry);
			}
		}

		this.counted = counted;
	}

	/** The visits that get a chance. */
	get entrants(): Entry[] {
		return this.entries.filter((entry) => !this.isRepeat(entry));
	}

	/** The visits left out because an earlier one used their number. */
	get repeats(): Entry[] {
		return this.entries.filter((entry) => this.isRepeat(entry));
	}

	private isRepeat(entry: Entry): boolean {
		const phone = DrawPool.limitedPhone(entry);

		return phone !== null && this.counted.get(phone) !== entry;
	}

	/** The number this visit is limited by, or `null` when the limit doesn't apply to it. */
	private static limitedPhone({ source, normalizedPhone }: PoolEntry): string | null {
		return source === 'self' && normalizedPhone ? normalizedPhone : null;
	}

	/** Two visits saved at the same instant fall back to their ids, so the choice never varies. */
	private static isEarlier(a: PoolEntry, b: PoolEntry): boolean {
		const difference = a.createdAt.getTime() - b.createdAt.getTime();

		return difference === 0 ? a.id < b.id : difference < 0;
	}
}
