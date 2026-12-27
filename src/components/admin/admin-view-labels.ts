import { adminTranslations } from '../../adminLocales';
import type { AdminView } from './types';

const t = adminTranslations.en;

/** Each screen's name, as the navigation lists it and its title reads. */
export const adminViewLabels: Record<AdminView, string> = {
	checklist: t.checklist.title,
	'current-session': t.currentSession,
	queue: t.queue,
	broadcast: t.broadcastTitle,
	schedule: t.schedule,
	'question-bank': t.questionBank,
	'note-categories': t.noteCategoriesTitle,
	'guest-database': t.guestDatabase,
	'guest-diagnostics': t.guestDiagnostics.title,
	'session-history': t.historySessions,
	reports: t.reports,
	workers: 'Workers',
	help: t.help.title,
	'dev-mode': t.devMode,
};

/** A screen's name on a phone's tab, which has less room than the list does. */
export function adminTabLabel(view: AdminView): string {
	return view === 'guest-database' ? t.guestsTab : adminViewLabels[view];
}
