import { describe, expect, it } from 'vitest';

import { viewsFor } from '../services/admin-views';
import { AdminNavigation } from './admin-navigation';

describe('AdminNavigation', () => {
	it('sorts an administrator’s screens under their headings, with Dev Mode trailing', () => {
		// Arrange
		const navigation = new AdminNavigation(
			viewsFor([
				'manage:sessions',
				'run:queue',
				'read:reports',
				'read:guest-profiles',
				'manage:demo-data',
			]),
		);

		// Act
		const sections = navigation.sections;

		// Assert
		expect(sections).toEqual([
			{ group: 'today', views: ['current-session', 'checklist', 'queue', 'broadcast'] },
			{ group: 'plan', views: ['schedule', 'question-bank'] },
			{
				group: 'records',
				views: ['guest-database', 'guest-diagnostics', 'session-history', 'reports'],
			},
			{ group: null, views: ['help', 'dev-mode'] },
		]);
		expect(navigation.showsHeadings).toBe(true);
	});

	it('lists three screens without headings', () => {
		// Arrange
		const navigation = new AdminNavigation(['queue', 'guest-database', 'session-history']);

		// Act
		const showsHeadings = navigation.showsHeadings;

		// Assert
		expect(navigation.sections.flatMap((section) => section.views)).toEqual([
			'queue',
			'guest-database',
			'session-history',
		]);
		expect(showsHeadings).toBe(false);
	});

	it('leaves out headings when every screen falls under one', () => {
		// Arrange
		const navigation = new AdminNavigation(['current-session', 'queue', 'broadcast', 'dev-mode']);

		// Act
		const showsHeadings = navigation.showsHeadings;

		// Assert
		expect(showsHeadings).toBe(false);
	});

	it('marks only the screens the worker can open as current', () => {
		// Arrange
		const navigation = new AdminNavigation(viewsFor(['run:queue']));

		// Act
		const canMarkReports = navigation.includes('reports');

		// Assert
		expect(navigation.includes('queue')).toBe(true);
		expect(canMarkReports).toBe(false);
	});

	it('is empty for a role that opens nothing', () => {
		// Arrange
		const navigation = new AdminNavigation([]);

		// Act
		const sections = navigation.sections;

		// Assert
		expect(navigation.isEmpty).toBe(true);
		expect(sections).toEqual([]);
	});

	it('gives an administrator three tabs and keeps the rest behind More', () => {
		// Arrange
		const navigation = new AdminNavigation(
			viewsFor([
				'manage:sessions',
				'run:queue',
				'read:reports',
				'read:guest-profiles',
				'manage:demo-data',
			]),
		);

		// Act
		const { tabs, overflow } = navigation;

		// Assert
		expect(tabs).toEqual(['current-session', 'queue', 'guest-database']);
		expect(overflow.sections).toEqual([
			{ group: 'today', views: ['checklist', 'broadcast'] },
			{ group: 'plan', views: ['schedule', 'question-bank'] },
			{ group: 'records', views: ['guest-diagnostics', 'session-history', 'reports'] },
			{ group: null, views: ['help', 'dev-mode'] },
		]);
	});

	it('keeps the guest database from a team leader, who cannot load it', () => {
		// Arrange
		const permissions = viewsFor([
			'manage:sessions',
			'manage:guest-access',
			'print:name-tags',
			'read:reports',
			'run:queue',
		]);

		// Act
		const navigation = new AdminNavigation(permissions);

		// Assert
		expect(navigation.includes('guest-database')).toBe(false);
		expect(navigation.includes('workers')).toBe(false);
		expect(navigation.includes('schedule')).toBe(true);
		expect(navigation.includes('reports')).toBe(true);
	});

	it('gives a queue worker’s one leftover screen a tab instead of a More', () => {
		// Arrange
		const navigation = new AdminNavigation(viewsFor(['run:queue']));

		// Act
		const { tabs, overflow } = navigation;

		// Assert
		expect(tabs).toEqual(['current-session', 'queue', 'session-history']);
		expect(overflow.isEmpty).toBe(true);
	});
});
