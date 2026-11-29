import { describe, expect, it } from 'vitest';

import { ClosureNotice } from './closure-notice';

const december = new ClosureNotice([
	{ date: '2026-12-12', reason: 'general' },
	{ date: '2026-12-05', reason: 'general' },
]);

describe('ClosureNotice', () => {
	it('is empty with nothing closed', () => {
		// Act
		const notice = new ClosureNotice([]);

		// Assert
		expect(notice.isEmpty).toBe(true);
		expect(notice.reason).toBeNull();
	});

	it('tells the closed days earliest first, as calendar dates', () => {
		// Act
		const days = december.days('en');
		const phrase = december.daysPhrase('en');

		// Assert
		expect(days).toEqual(['Saturday, December 5', 'Saturday, December 12']);
		expect(phrase).toBe('Saturday, December 5 and Saturday, December 12');
	});

	it('tells Farsi dates in Persian digits on the Gregorian calendar', () => {
		// Act
		const [first] = december.days('fa');

		// Assert
		expect(first).toContain('۵');
		expect(first).toContain('دسامبر');
	});

	it('gives the earliest closure’s reason, and each reason once', () => {
		// Assert
		expect(december.reason).toBe('general');
		expect(december.reasons).toEqual(['general']);
	});
});
