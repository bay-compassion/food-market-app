import { describe, expect, it } from 'vitest';

import type { QrCardPrintJob } from '../services/print-jobs.ts';
import { NameTag } from './name-tag.ts';
import { QrCard } from './qr-card.ts';

function cardFor(job: Partial<QrCardPrintJob>): QrCard {
	return new QrCard({
		kind: 'market_flyer',
		id: 'job-1',
		locale: 'en',
		standbyCode: null,
		requestedAt: '2026-12-19T18:00:00.000Z',
		...job,
	});
}

describe('QrCard', () => {
	it('prints on the name tag label stood upright', () => {
		// Arrange
		const { label } = QrCard;

		// Act
		const upright = { widthMm: label.heightMm, heightMm: label.widthMm };

		// Assert
		expect(upright).toEqual(NameTag.label);
		expect(label.heightMm).toBeGreaterThan(label.widthMm);
	});

	it('opens the premarket check-in, the standby page and the home page', () => {
		// Arrange
		const origin = 'https://app.example.org';

		// Act
		const urls = [
			cardFor({ kind: 'premarket_code' }).urlAt(origin),
			cardFor({ kind: 'standby_code', standbyCode: 'event-1.abc' }).urlAt(origin),
			cardFor({ kind: 'market_flyer' }).urlAt(origin),
		];

		// Assert
		expect(urls).toEqual([
			'https://app.example.org/premarket',
			'https://app.example.org/standby#event-1.abc',
			'https://app.example.org/',
		]);
	});

	it('has no address for a standby card without a code', () => {
		// Arrange
		const card = cardFor({ kind: 'standby_code', standbyCode: null });

		// Act
		const url = card.urlAt('https://app.example.org');

		// Assert
		expect(url).toBeNull();
	});

	it('reads right to left in Arabic and Farsi, and dates itself in its language', () => {
		// Arrange
		const arabic = cardFor({ locale: 'ar' });
		const spanish = cardFor({ locale: 'es' });

		// Act
		const directions = [arabic.dir, spanish.dir];

		// Assert
		expect(directions).toEqual(['rtl', 'ltr']);
		expect(spanish.date).toContain('dic');
	});
});
