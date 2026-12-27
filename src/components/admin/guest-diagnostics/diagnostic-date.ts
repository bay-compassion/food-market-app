/** The day a session ran, read in the browser's time zone as the session history does. */
export function formatSessionDay(opensAt: string, today: Date = new Date()): string {
	const day = new Date(opensAt);

	return day.toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: day.getFullYear() === today.getFullYear() ? undefined : 'numeric',
	});
}
