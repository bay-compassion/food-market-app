import type { GuestFormCopy } from './locales.ts';
import type { GuestDatabaseOrderKey } from './models/guest-database-order.ts';
import type { NoShowMarker } from './models/no-show-history.ts';
import type { MilestoneKind } from './models/session-milestones.ts';
import type { DeviceKind } from './models/shared-device.ts';
import type { SnapshotKind } from './models/snapshot-schedule.ts';
import type { TicketOrderKey } from './models/ticket-order.ts';
import type { AdminView, AdminViewGroup } from './services/admin-views.ts';
import type { GuestDatabaseFilter } from './services/guest-database-filters.ts';
import type { GuestDeviceSource } from './services/guest-devices.ts';
import type { GuestDiagnostic, PhoneNumberFilter } from './services/guest-diagnostics.ts';
import type { QrCardKind } from './services/print-jobs.ts';
import type { ReportColumnKey, ReportId, ReportValueKey } from './services/reports.ts';
import type { VisitEventKind } from './services/visit-events.ts';

/** The Today screen's own copy. */
type TodayTranslations = {
	nothingToDoYet: string;
	/** `{date}` is the session's day. */
	opensByItself: string;
	closesByItself: string;
	leftToRegister: string;
	drawsByItself: string;
	drawResult: string;
	drawReady: string;
	drawManual: string;
	/** A worker's view of a draw run by hand, which they cannot run themselves. */
	drawWaiting: string;
	drawWaitingHelp: string;
	/** A worker's view of no session, which they cannot schedule themselves. */
	noSessionWorker: string;
	registered: string;
	spots: string;
	/** Names the timeline for a screen reader. */
	timelineLabel: string;
	/** Each step's name: in the past tense once it has happened, otherwise looking ahead. */
	milestones: Record<MilestoneKind, { done: string; next: string }>;
	afterTheDraw: string;
	whenYouRunIt: string;
	whenAdminRunsIt: string;
	now: string;
	beforeTheMarket: string;
	sessionOnSchedule: string;
	setUpRoomDisplay: string;
	setUpCheckIn: string;
	/** The print station's section: its status, and a test tag to check the label printer. */
	printingStation: string;
	printingStationHelp: string;
	/** The premarket's QR code and link, for volunteers to check in with. */
	premarket: string;
	premarketHelp: string;
	showPremarketCode: string;
	premarketCode: string;
	premarketLink: string;
	copyPremarketLink: string;
	premarketLinkCopied: string;
	premarketLinkNotCopied: string;
	/** The premarket's printable poster, opened from the section above. */
	printPremarketCode: string;
	premarketPosterTitle: string;
	premarketPosterDescription: string;
	backToToday: string;
	print: string;
	changeThePlan: string;
	postponeRegistration: string;
	extendRegistration: string;
	minutes: string;
	custom: string;
	customPostponeCurrent: string;
	customExtendCurrent: string;
	customPostponeMinutes: string;
	customExtendMinutes: string;
	customPostponeResult: string;
	customExtendResult: string;
	customPostponeAction: string;
	customExtendAction: string;
	extended: string;
	postponed: string;
	needMoreTime: string;
	everyoneIn: string;
	runNowHelp: string;
	sendBroadcast: string;
	endOfMarket: string;
	endOfMarketHelp: string;
	somethingWrong: string;
	keepServing: string;
	closeAndMarkNoShow: string;
	closeAndCancelWaiting: string;
	closeEndsService: string;
};

/** The dialog that permanently deletes a finished session run as a test. */
/** An ended session's guests, and correcting a status that was not recorded right on the day. */
export interface SessionParticipantsTranslation {
	/** Back from a session's participants to the list of sessions. */
	back: string;
	/** A session row's accessible name; `{date}` is the session's date and time. */
	openSession: string;
	intro: string;
	loading: string;
	empty: string;
	/** `{count}` is how many guests took part. */
	count: string;
	/** The desk's ticket pane while no guest is open. */
	noTicketOpen: string;
	correctTitle: string;
	correctHelp: string;
	/** A correction button; `{status}` is the status it sets. */
	changeTo: string;
	/** `{name}`, `{from}`, and `{to}` are the guest's name and the two statuses. */
	confirmQuestion: string;
	confirmDetail: string;
	confirm: string;
	corrected: string;
	correctionFailed: string;
	loadFailed: string;
	retry: string;
	openSearch: string;
	/** Starts picking out several guests to correct at once. */
	select: string;
	doneSelecting: string;
	/** A section's heading action; `{status}` names the section, for its accessible name. */
	selectAll: string;
	selectAllLabel: string;
	clearAll: string;
	clearAllLabel: string;
	/** A ticket's checkbox while selecting; `{number}` and `{name}` say whose it is. */
	checkTicket: string;
	/** The bulk bar's region name. */
	bulkTitle: string;
	selectHint: string;
	/** `{count}` is how many guests are selected. */
	selected: string;
	/** `{count}` guests, as the bulk confirmation counts them. */
	guestCount: Record<'one' | 'other', string>;
	/** `{guests}` is a `guestCount`; `{to}` is the status they are set to. */
	bulkConfirmQuestion: string;
	/** `{guests}` already have the status `{to}`. */
	bulkUnchanged: string;
	/** `{guests}` were corrected. */
	bulkCorrected: string;
	/** `{done}` and `{total}` count corrections; `{reason}` is why the first one failed. */
	bulkPartlyCorrected: string;
	correcting: string;
}

export interface SessionDeletionTranslation {
	menuItem: string;
	title: string;
	close: string;
	intro: string;
	removes: string;
	visits: string;
	households: string;
	guestsDeleted: string;
	guestsKept: string;
	irreversible: string;
	confirmLabel: string;
	confirmHint: string;
	confirm: string;
	notEnded: string;
	warehoused: string;
	snapshotKinds: Record<SnapshotKind, string>;
	snapshotRevision: string;
	warehouseRetake: string;
	forceLabel: string;
	deleted: string;
	failed: string;
}

/** One guest's profile, opened from the guest database. */
export interface GuestProfileTranslation {
	back: string;
	/** The guest's name said aloud, as "Says it “mah-REE-ah”"; `{pronunciation}` is the guest's. */
	saysIt: string;
	/** `{date}` is when the guest was first put on record, as "Mar 2025". */
	onRecordSince: string;
	visits: string;
	served: string;
	noShows: string;
	household: string;
	loading: string;
	loadFailed: string;
	retry: string;
	todayTitle: string;
	householdTitle: string;
	/** `{date}` is the visit that recorded the household. */
	householdAsOf: string;
	people: string;
	children: string;
	seniors: string;
	ageRange: string;
	/** `{size}` people before it changed, through `{date}`. */
	householdWas: string;
	noHousehold: string;
	recentTitle: string;
	noPastVisits: string;
	/** A visit's number, as "#41"; `{number}` is the label `QueueNumber` gives. */
	visitNumber: string;
	premarket: string;
	addedByStaff: string;
	/** Hands over from the Overview's few earlier visits to the Visits tab. */
	seeAllVisits: string;
	/** Names the tabs of a guest's profile. */
	tabsLabel: string;
	overviewTab: string;
	visitsTab: string;
	notesTab: string;
	recordsTab: string;
	/** Names the desk's side panel, which shows the guest picked in the grid. */
	panelLabel: string;
	closePanel: string;
	openFullProfile: string;
	sameTitle: string;
	/** Under the title: how records are linked. */
	sameHelp: string;
	samePerson: string;
	sameHousehold: string;
	noRelated: string;
	relatedLoading: string;
	relatedFailed: string;
	/** A linked record's line; `{created}` is when it was made, `{visits}` its visit count. */
	relatedDetail: string;
	openRecord: string;
	accessTitle: string;
	onPhone: string;
	notOnPhone: string;
	textAlertsOn: string;
	textAlertsOff: string;
	acknowledgementsTitle: string;
	/** Under the title: what the statement is and when a guest is asked it again. */
	acknowledgementsHelp: string;
	/** `{date}` is when the latest acknowledgement runs out. */
	acknowledgementCurrent: string;
	/** `{date}` is when the latest acknowledgement ran out. */
	acknowledgementExpired: string;
	acknowledgementOutdated: string;
	acknowledgementNever: string;
	/** One acknowledgement: `{statement}`, `{version}`, and the `{language}` it was read in. */
	acknowledgementDetail: string;
	/** What each statement is called, by `AcknowledgementStatement.id`. */
	acknowledgementStatements: Record<string, string>;
	moveToPhone: string;
	putOnPhone: string;
	/** Under the button: what showing a claim code does to a phone that already holds the record. */
	moveToPhoneHelp: string;
	oddsTitle: string;
	stewardsOnly: string;
	oddsHelp: string;
	openStewardArea: string;
	/** Hands over from the Overview's newest note to the Notes tab; `{count}` is every note. */
	seeAllNotes: string;
	/** The same, for a guest with one note or none, where adding one is the likelier next step. */
	openNotes: string;
	noVisitsYet: string;
	historyLoading: string;
}

/** The Guest Diagnostics screen: checks across every guest's registrations. */
type GuestDiagnosticsTranslation = {
	title: string;
	/** Names the chips that switch between checks. */
	checkLabel: string;
	checks: Record<GuestDiagnostic, string>;
	/** Under the chips: what the check lists, and how to read it. */
	help: Record<GuestDiagnostic, string>;
	loading: string;
	loadFailed: string;
	retry: string;
	openGuest: string;
	/** `{name}` is the guest whose profile a row opens. */
	openGuestNamed: string;
	searchPhones: string;
	phoneFilterLabel: string;
	phoneFilters: Record<PhoneNumberFilter, string>;
	/** `{count}` is always two or more. */
	registrations: string;
	names: string;
	sharedSessionOne: string;
	sharedSessions: string;
	/** Beside a session the number entered several guest records in. */
	sharedInSession: string;
	selfRegistered: string;
	addedByStaff: string;
	noPhones: string;
	noMatchingPhones: string;
	/** `{missed}` of the `{expected}` sessions they had a place in. */
	missedOf: string;
	markedAtCloseOne: string;
	markedAtCloseCount: string;
	/** Under each missed session: who marked the no-show. */
	markedBy: Record<NoShowMarker, string>;
	noNoShows: string;
	/** Flags a phone whose guests gave `{count}` different numbers, two or more. */
	differentPhoneNumbers: string;
	deviceKinds: Record<DeviceKind, string>;
	lastUsed: string;
	/** How a phone first came to hold a guest's record. */
	heldBy: Record<GuestDeviceSource, string>;
	/** `{id}` is the install ID, which Sentry reports carry too. */
	deviceId: string;
	noSharedDevices: string;
};

export interface AdminTranslation {
	guestDiagnostics: GuestDiagnosticsTranslation;
	guestProfile: GuestProfileTranslation;
	sessionDeletion: SessionDeletionTranslation;
	participants: SessionParticipantsTranslation;
	householdService: {
		queueRecord: string;
		queueSaved: string;
		sectionTitle: string;
		queueHelp: string;
		entryActions: string;
		title: string;
		help: string;
		size: string;
		record: string;
		retrySave: string;
		saved: string;
		refresh: string;
		total: string;
		households: string;
		people: string;
		entries: string;
		correct: string;
		saveCorrection: string;
		cancel: string;
		undo: string;
		restore: string;
		voided: string;
		close: string;
		errors: Record<'load' | 'save' | 'correct', string>;
	};
	registrationOpenUntil: string;
	decreaseNumber: string;
	increaseNumber: string;
	transitionDue: string;
	pauseLottery: string;

	addGuest: string;
	addQuestion: string;
	admissionLabel: string;
	/** Heads the admin-only part of the manual guest form: how the guest enters the session. */
	admissionLegend: string;
	admitAsServed: string;
	admitAsServedHelp: string;
	admitProfileOnly: string;
	admitProfileOnlyHelp: string;
	admitToLottery: string;
	admitToLotteryHelp: string;
	admitToPremarket: string;
	admitToPremarketHelp: string;
	admitToStandby: string;
	admitToStandbyHelp: string;
	admitToQueue: string;
	admitToQueueHelp: string;
	/** One line under each screen's title saying what the screen is for. */
	/** Today has none: its status card already says what the screen is for. */
	viewDescriptions: Record<Exclude<AdminView, 'current-session'>, string>;
	/** The Today screen, the admin's view of the current session. */
	today: TodayTranslations;
	/** The navigation's headings. */
	viewGroups: Record<AdminViewGroup, string>;
	/** The note categories screen's title and body. */
	noteCategoriesTitle: string;
	noteCategories: NoteCategoriesTranslation;
	/** The app bar menu's way out of the dashboard. */
	backToGuestView: string;
	/** The tab, and the sheet it opens, holding the screens with no tab of their own on a phone. */
	moreViews: string;
	/** The guest database's tab, where its full name does not fit. */
	guestsTab: string;
	/** A past session's status in the history list. */
	sessionClosed: string;
	/** A past session's one menu item: recording a guest served outside the app. */
	recordServedGuest: string;
	/** The guest-registration copy, reworded for a worker entering someone else's details. */
	manualGuestForm: GuestFormCopy;
	adminTitle: string;
	allGuests: string;
	/** Names the guest database's search field, which shows `searchGuestsPlaceholder` inside it. */
	searchGuests: string;
	searchGuestsPlaceholder: string;
	/** Names the row of quick filters over the guest database. */
	guestFilterLabel: string;
	guestFilters: Record<GuestDatabaseFilter, string>;
	/** Names the phone list's sort button; `{order}` is the order chosen now. */
	guestSortLabel: string;
	guestOrders: Record<GuestDatabaseOrderKey, string>;
	broadcastConfirm: string;
	broadcastHelp: string;
	broadcastMessageLabel: string;
	broadcastNoRecipients: string;
	broadcastQueued: string;
	broadcastSend: string;
	broadcastTitle: string;
	broadcastTitleLabel: string;
	broadcastUnavailable: string;
	cancel: string;
	capacity: string;
	cancelled: string;
	/** A worker taking a premarket volunteer's visit back, and the question that confirms it. */
	removeFromPremarket: string;
	/** `{name}` is the volunteer's name. */
	removeFromPremarketQuestion: string;
	removeFromPremarketDetails: string;
	keepInPremarket: string;
	admitFromStandby: string;
	takeOffStandby: string;
	takeOffStandbyQuestion: string;
	takeOffStandbyDetails: string;
	keepOnStandby: string;
	backOnStandby: string;
	/** The overview's count of volunteers who shopped before the line. */
	premarketVolunteers: string;
	/** Heads Today's list of them, and says when it is empty. */
	premarketHeading: string;
	noPremarketVolunteers: string;
	callGuest: string;
	closeSession: string;
	closeRegistration: string;
	closed: string;
	confirmCloseRegistration: string;
	confirmCloseSession: string;
	/** The confirming button on a prompt whose question already says what will happen. */
	confirmContinue: string;
	confirmOpenRegistration: string;
	confirmPostponeRegistration: string;
	confirmReopenRegistration: string;
	confirmResetSession: string;
	/** What resetting leaves behind, spelled out under the question. */
	confirmResetSessionDetails: string;
	confirmRunLottery: string;
	currentSession: string;
	drawComplete: string;
	drawn: string;
	editSettings: string;
	error: string;
	extendRegistration: string;
	guestList: string;
	guestDatabase: string;
	/** Feedback after a manual add; `{name}` is the guest's full name. */
	guestAdded: string;
	guestClaimClose: string;
	/** Asked before a manager shows a code from a guest's Actions menu. `{name}` is their name. */
	guestClaimConfirm: string;
	/**
	 * The check that question exists for, shown under it: `{name}` is the guest's full name and
	 * `{phone}` the number on file, for confirming who is actually at the desk.
	 */
	guestClaimConfirmIdentity: string;
	/** Also under it: what showing the code costs a guest already using another phone. */
	guestClaimConfirmReplacesPhone: string;
	guestClaimDone: string;
	guestClaimImageAlt: string;
	/** `{name}` is the guest's full name and `{time}` the moment the code stops working. */
	guestClaimInstructions: string;
	/** Why a worker was refused a code: the guest was not just added, or is already on a phone. */
	guestClaimRefused: string;
	/** Shown with a code that will take the record away from the guest's current phone. */
	guestClaimReplacesDevice: string;
	guestClaimShow: string;
	guestClaimTitle: string;
	/** The guest's actions-menu item that opens the permanent-deletion dialog. */
	guestDeleteShow: string;
	guestDeleteTitle: string;
	guestDeleteClose: string;
	/** `{date}` is when the guest signed up, `{digits}` the last four digits of their phone. */
	guestDeleteIdentity: string;
	guestDeleteRemoves: string;
	/** `{count}` is how many visits the guest has on record. */
	guestDeleteVisits: string;
	guestDeleteVisitHistory: string;
	guestDeleteTextConsent: string;
	guestDeleteIrreversible: string;
	guestDeleteOutsideApp: string;
	guestDeleteInOpenSession: string;
	guestDeletePhoneLabel: string;
	guestDeletePhoneHint: string;
	guestDeleteConfirm: string;
	/** `{name}` is the guest who was deleted. */
	guestDeleted: string;
	historySessions: string;
	householdCount: string;
	lotteryActions: string;
	/** The folded timeline's summary, for one completed step and for several (`{count}`). */
	lotteryPending: string;
	lotteryPendingHelp: string;
	lotteryWeightHelp: string;
	lotteryWeightLabel: string;
	weightHigher: string;
	weightHighest: string;
	weightStandard: string;
	manualGuestTitle: string;
	markServed: string;
	markNoShow: string;
	returnToQueue: string;
	noActiveSession: string;
	noGuests: string;
	noRegisteredGuests: string;
	noCancelledGuests: string;
	noHistory: string;
	schedule: string;
	scheduleIntro: string;
	scheduleCalendarLabel: string;
	scheduleGridLabel: string;
	scheduleDateColumn: string;
	scheduleRegistrationColumn: string;
	scheduleLotteryColumn: string;
	scheduleNoRows: string;
	scheduleNothingOnDate: string;
	scheduleShowingDate: string;
	scheduleClearDate: string;
	scheduleAddPattern: string;
	scheduleAddOneOff: string;
	scheduleOneOffBlockedActive: string;
	scheduleOneOffBlockedPending: string;
	scheduleEdit: string;
	scheduleDelete: string;
	scheduleStartNow: string;
	scheduleCreateNext: string;
	scheduleGoToSession: string;
	schedulePatternDialogTitle: string;
	scheduleSessionDialogTitle: string;
	scheduleOneOffDialogTitle: string;
	scheduleStartsOn: string;
	scheduleDate: string;
	scheduleOpensAt: string;
	scheduleDuration: string;
	scheduleLotteryDelay: string;
	scheduleLotteryDelayHelp: string;
	scheduleAutoClose: string;
	scheduleAutoCloseHelp: string;
	scheduleShoppingStarts: string;
	scheduleShoppingStartsHelp: string;
	scheduleShoppingStartsTooEarly: string;
	scheduleLotteryManual: string;
	scheduleAutoCloseNever: string;
	scheduleClearLotteryDelay: string;
	scheduleClearAutoClose: string;
	scheduleDecrease: string;
	scheduleIncrease: string;
	scheduleSave: string;
	scheduleLoadError: string;
	scheduleConfirmDeletePattern: string;
	scheduleConfirmDeletePatternDetails: string;
	scheduleConfirmReplacePending: string;
	scheduleConfirmReplacePendingDetails: string;
	scheduleConfirmReplaceWithOneOff: string;
	scheduleConfirmReplaceWithOneOffDetails: string;
	scheduleConfirmDeleteSession: string;
	scheduleConfirmStartNow: string;
	scheduleConfirmStartNowDetails: string;
	scheduleConfirmCreateNext: string;
	scheduleOpenSchedule: string;
	scheduleCloseDate: string;
	scheduleReopenDate: string;
	scheduleCloseDateDialogTitle: string;
	scheduleCloseDateReason: string;
	scheduleCloseDateReasonHelp: string;
	scheduleCloseDateDetails: string;
	scheduleCloseDateNoDates: string;
	scheduleConfirmReopenDate: string;
	scheduleConfirmReopenDateDetails: string;
	lotteryDrawsAt: string;
	postponeLotteryBy: string;
	runLotteryNow: string;
	questionBankNeedsPattern: string;
	noSession: string;
	noSessionHelp: string;
	noShow: string;
	/** The guest database status of a guest who has never had a visit. */
	noVisit: string;
	notPlaced: string;
	/** Names the total the progress bar measures against, as "of 120 guests placed today". */
	placedToday: string;
	open: string;
	openRegistrationNow: string;
	overview: string;
	overridesHelp: string;
	questionPlaceholder: string;
	queuePosition: string;
	queue: string;
	callNext: string;
	sessionActions: string;
	/** Short labels for the one-tap action on a queue row; the full verb lives in the menu. */
	callShort: string;
	serveShort: string;
	moreActions: string;
	phoneGuest: string;
	noWaitingGuests: string;
	queueNotStarted: string;
	goToQueue: string;
	goToCurrentSession: string;
	queuePlacement: string;
	placeNext: string;
	placeEnd: string;
	/**
	 * Added under `confirmCloseSession` when guests have been called but not served; `{count}` is
	 * how many closing would mark as a no show.
	 */
	confirmCloseSessionCalled: string;
	/**
	 * Added under `confirmCloseSession` when guests are still waiting to be called; `{count}` is how
	 * many visits closing would cancel.
	 */
	confirmCloseSessionWaiting: string;
	questionBank: string;
	questions: string;
	registered: string;
	registeredGuests: string;
	registrationClosedHelp: string;
	registrationOverrides: string;
	reopenRegistration: string;
	noAccess: string;
	forbidden: string;
	reports: string;
	reportsDescription: string;
	reportRangeFrom: string;
	reportRangeTo: string;
	reportRangeInvalid: string;
	reportDownloadCsv: string;
	reportExportVisits: string;
	reportExportVisitsHelp: string;
	reportPrivacyNote: string;
	reportEmpty: string;
	/** Keyed by the shared catalogue in `services/reports.ts` so a new report cannot ship untranslated. */
	reportNames: Record<ReportId, string>;
	reportDescriptions: Record<ReportId, string>;
	reportColumnLabels: Record<ReportColumnKey, string>;
	reportValueLabels: Record<ReportValueKey, string>;
	resetSession: string;
	resetSessionHelp: string;
	postponeByMinutes: string;
	postponeRegistration: string;
	remove: string;
	required: string;
	runLottery: string;
	saveGuest: string;
	saveSettings: string;
	saved: string;
	scheduled: string;
	serviceStarted: string;
	sessionUpdated: string;
	scaleAnswer: string;
	guestColumn: string;
	phoneColumn: string;
	householdColumn: string;
	languageColumn: string;
	statusColumn: string;
	lastVisitColumn: string;
	visitsColumn: string;
	notesColumn: string;
	/** A guest's visit count in the phone list, as "7 visits"; `{count}` is the number. */
	visitCount: string;
	/** The same for exactly one visit. */
	visitCountOne: string;
	/** The flag on a guest whose newest note has no category, as "2 notes". */
	noteCount: string;
	noteCountOne: string;
	actionsColumn: string;
	served: string;
	settingsHelp: string;
	sessionGuests: string;
	textAnswer: string;
	updateCapacity: string;
	waiting: string;
	/** The dev-mode data loader: stages the current session at a chosen point on its lifecycle. */
	devMode: string;
	devModeIntro: string;
	devModeDisabled: string;
	devModeConfirm: string;
	/** What loading demo data costs, spelled out under the question. */
	devModeConfirmDetails: string;
	devModeLoad: string;
	devModeLoaded: string;
	/** Writing a link to an NFC tag, on the Dev Mode screen. */
	nfcTag: {
		title: string;
		intro: string;
		link: string;
		invalidLink: string;
		write: string;
		waiting: string;
		written: string;
		unsupported: string;
		notAllowed: string;
		turnedOff: string;
		notSupported: string;
		failed: string;
	};
	devStageScheduledTitle: string;
	devStageScheduledDescription: string;
	devStageRegistrationOpenTitle: string;
	devStageRegistrationOpenDescription: string;
	devStageRegistrationClosedTitle: string;
	devStageRegistrationClosedDescription: string;
	devStageLotteryPendingTitle: string;
	devStageLotteryPendingDescription: string;
	devStageServiceStartedTitle: string;
	devStageServiceStartedDescription: string;
	devStageEndedTitle: string;
	devStageEndedDescription: string;
	devProgressJustStarted: string;
	devProgressHalfway: string;
	devProgressNearlyDone: string;
	queueDesk: QueueDeskTranslation;
	kioskUnlock: KioskUnlockTranslation;
	qrPosters: QrPostersTranslation;
	printStationCard: PrintStationCardTranslation;
	qrCards: QrCardPrintingTranslation;
	checklist: ChecklistTranslation;
	help: HelpTranslation;
}

/** One backup plan: when to switch to it, and what to do instead. */
export interface BackupPlanCopy {
	when: string;
	instead: string;
}

/** The Help screen: the backup plans, then fixes and first-time setup (`checklist.reference`). */
export interface HelpTranslation {
	title: string;
	intro: string;
	backupPlans: {
		title: string;
		intro: string;
		/** In order: each is the fallback when the one before it can't be used either. */
		plans: BackupPlanCopy[];
	};
}

/** One step on the Checklist: a short instruction, and a line on how or where. */
export interface ChecklistStepCopy {
	/** Stable across rewording, since a device's ticks are stored against it. */
	id: string;
	title: string;
	detail?: string;
}

/** The Checklist screen: what has to be done by hand, outside the app, before a session. */
export interface ChecklistTranslation {
	title: string;
	/** Under the title: what the screen is for and how to work through it. */
	intro: string;
	/** On a station's card: `{done}` of `{total}` steps ticked. */
	progress: string;
	/** On a station's card once every step is ticked, in place of the count. */
	complete: string;
	/** Leads each station's "what finished looks like" line. */
	doneWhen: string;
	showSteps: string;
	hideSteps: string;
	/** Next to a step the app ticks for itself. */
	automatic: string;
	/** While there is no session, ticks have nothing to belong to. */
	ticksNeedSession: string;
	/** Below the stations: where the fixes and backup plans are, on the Help screen. */
	helpPrompt: string;
	openHelp: string;
	/** The plan of the market's part of the building, shown before the stations. */
	floorPlan: {
		title: string;
		alt: string;
		zoomIn: string;
		zoomOut: string;
		reset: string;
	};
	roomDisplay: {
		title: string;
		/** Where at the market this station is set up. */
		place: string;
		/** The plan cropped to this station's mark. */
		closeUpAlt: string;
		/** Each step, in order. */
		steps: ChecklistStepCopy[];
		/** Where the TV's and the Mac mini's power buttons and the keyboard's switch are. */
		hardware: {
			alt: string;
			tv: string;
			macMini: string;
			keyboard: string;
		};
		addressLabel: string;
		unlockHint: string;
		getCode: string;
		/** In place of the button, for a worker who can't ask for a code. */
		askForCode: string;
		/** Under the address: a link to the troubleshooting fix for the old Mac mini's certificate warning. */
		certificateHelp: string;
		/** The kiosk view's own full-screen button, drawn beside the step. */
		fullScreenButtonAlt: string;
		doneWhen: string;
	};
	checkIn: {
		title: string;
		place: string;
		closeUpAlt: string;
		placeTitle: string;
		/** Putting the cabinet in place, before anything on it is turned on. */
		placeSteps: ChecklistStepCopy[];
		doneWhen: string;
	};
	session: {
		/** `{opens}` is when registration opens, `{capacity}` how many guests it admits. */
		scheduledTitle: string;
		scheduled: string;
		/** The session has already started its day: registration is open or past it. */
		underway: string;
		missingTitle: string;
		missing: string;
		openSchedule: string;
	};
	/** Below the stations: what is needed only when something goes wrong, or on a new computer. */
	reference: {
		title: string;
		troubleshootingTitle: string;
		/** Starting the printing station in Chrome, from Terminal, when the desktop app won't start. */
		byHandTitle: string;
		byHandIntro: string;
		/** After the command: the queue desk, which the app would have held, in a Chrome window. */
		byHandQueueDesk: string;
		byHandQueueDeskLabel: string;
		setupTitle: string;
		setupIntro: string;
		/** The room display's Mac mini, which needs one setting of its own. */
		macMiniTitle: string;
		macMiniIntro: string;
		macMiniSteps: string[];
	};
}

/** The Checklist's printing station steps, on the check-in computer at the market. */
/** Printing QR code cards on the label printer, from the Today screen's printing station. */
export interface QrCardPrintingTranslation {
	title: string;
	help: string;
	card: string;
	/** Each card's name, in the picker and in the station's "printed recently" list. */
	kinds: Record<QrCardKind, string>;
	language: string;
	/** Under the language picker while the premarket card is chosen. */
	premarketInEnglish: string;
	copies: string;
	print: string;
	/** Under the button while the station is offline: why it can't be pressed. */
	offline: string;
	sent: string;
	stationOffline: string;
	noSession: string;
	failed: string;
}

export interface PrintStationCardTranslation {
	title: string;
	online: string;
	offline: string;
	/** A button that prints a sample tag at the station, to check the label printer. */
	printTest: string;
	/** Under the button while the station is offline: why it can't be pressed. */
	printTestOffline: string;
	testSent: string;
	testOffline: string;
	testFailed: string;
	/** Which account signs in on the station, and why it isn't your own. */
	account: string;
	/** What to do on every market day, in order. */
	steps: ChecklistStepCopy[];
	commandLabel: string;
	/** For someone who has never opened Terminal; under each command. */
	runCommandTitle: string;
	runCommandSteps: string[];
	copy: string;
	copied: string;
	copyFailed: string;
	/** Under the market-day command: opening the station without it. */
	openInstead: string;
	open: string;
	/**
	 * `id` names a problem a step links to, so the link can open it; `{host}` in a fix is the app's
	 * own address.
	 */
	troubleshooting: { id?: string; problem: string; fix: string }[];
	/** Done once per computer, grouped by what each part sets up. */
	setupTitle: string;
	setupGroups: { title: string; steps: string[] }[];
	setupCommandLabel: string;
	guide: string;
}

/** The QR code posters admins print, and the app bar's submenu that opens them. */
export interface QrPostersTranslation {
	/** The app bar item holding the posters, shown to workers in place of the single QR code item. */
	menu: string;
	market: string;
	premarket: string;
	standby: string;
	loading: string;
	notPermitted: string;
	/** On the standby poster when no session is running, so there is no code to show. */
	noSession: string;
	failed: string;
	backToDashboard: string;
	/** The way back for a poster opened from the queue's menu. */
	backToQueue: string;
}

/** The code a worker reads off their phone to unlock a room display at `/kiosk`. */
export interface KioskUnlockTranslation {
	/** The menu item that asks for a code. */
	open: string;
	title: string;
	/** Above the room display's web address. */
	goTo: string;
	/** Above the code, after the address. */
	typeCode: string;
	/** Under the code. `{time}` is when it stops working. */
	instructions: string;
	/** Replaces the instructions once the code has lapsed with the dialog still open. */
	expired: string;
	newCode: string;
	done: string;
	failed: string;
	/** The room display's own button, for whoever sets it up, that adds the standby QR code. */
	standbyToggle: string;
	/** The locked room display itself: a gate in front of the board, so English only. */
	display: {
		locked: string;
		/** Labels the field the six-digit code from a worker's phone goes into. */
		codeLabel: string;
		unlock: string;
		wrongCode: string;
		/** The code could not be checked: the network or the server. */
		unlockFailed: string;
	};
}

/** The `/queue` screen a volunteer runs the line from on their own phone. */
export interface QueueDeskTranslation {
	title: string;
	/** The line under the title while service is running. */
	serving: string;
	loading: string;
	notPermitted: string;
	ended: string;
	openDashboard: string;
	/** Links the dashboard's queue tab to the volunteer screen. */
	openQueueDesk: string;
	actions: string;
	called: string;
	waiting: string;
	noShows: string;
	notPlaced: string;
	done: string;
	/** Volunteers who shopped before the line opened, outside it. */
	premarket: string;
	standby: string;
	noneCalled: string;
	noneWaiting: string;
	noneDone: string;
	callNext: string;
	/** Names the call button for a screen reader; `{number}` is the number it will call. */
	callNextNumber: string;
	/** On the call button while a call is on its way. */
	calling: string;
	/** Names the search dialog and the field in it. */
	search: string;
	/** The header button that opens the search. */
	openSearch: string;
	closeSearch: string;
	/** Inside the search field, saying what it can find. */
	searchPlaceholder: string;
	/** The sort menu's button; `{order}` is the order the lists are in now. */
	sortLabel: string;
	orders: Record<TicketOrderKey, string>;
	/** Under the field until something is typed. */
	searchHint: string;
	clearSearch: string;
	/**
	 * In place of results when nothing matches. It doesn't repeat the query: a search can be part of
	 * a guest's phone number, and on-screen text is recorded unmasked in a session replay.
	 */
	noMatches: string;
	/** Serves the open ticket's guest and calls the next one, in one tap. */
	serveAndCallNext: string;
	/** The same, after printing the guest's name tag. */
	printServeAndCallNext: string;
	/** Prints the guest's name tag and marks them served, calling nobody. */
	printAndServe: string;
	/** Names the arrow beside either of those that opens the other ways to serve. */
	serveOptions: string;
	/** The default way back into the line: behind everyone waiting. */
	returnToBack: string;
	returnToFront: string;
	/** Names the arrow beside "return to back" that opens the other places. */
	returnOptions: string;
	addGuest: string;
	/** Names the menu beside the call button on a phone. */
	lineActions: string;
	/** `{number}` is the queue position, `{name}` the guest's full name. */
	openTicket: string;
	ticket: string;
	/** In the desk layout's ticket pane, while no ticket is open. */
	noTicketOpen: string;
	unplaced: string;
	closeTicket: string;
	nameTag: string;
	/** Names the pronunciation line on a name tag. */
	pronunciation: string;
	/** Before the name tag's reference code, the tail of the visit id that ties it to the visit. */
	reference: string;
	/** Names the reference code for a screen reader and on hover. */
	referenceHelp: string;
	printNameTag: string;
	/** Under the print button: where the tag will come out. */
	printsAtStation: string;
	printStationIsOffline: string;
	printSent: string;
	printStationOffline: string;
	printFailed: string;
	printStation: PrintStationTranslation;
	language: string;
	/** `{count}` is the number of people in the household. */
	household: string;
	/** How long ago a guest was called, short enough for a chip. `{minutes}` is a whole number. */
	elapsedMinutes: string;
	elapsedJustNow: string;
	history: VisitHistoryTranslation;
	guestDetails: GuestDetailsTranslation;
	guestNotes: GuestNotesTranslation;
}

/** The open ticket's editor for how to say a guest's name. */
export interface GuestDetailsTranslation {
	title: string;
	pronunciation: string;
	pronunciationHelp: string;
	save: string;
	saving: string;
	saved: string;
	saveFailed: string;
}

/** A guest's staff notes on an open ticket: the list, adding one, and changing one. */
export interface GuestNotesTranslation {
	/** Names the row of category filters on a guest's profile. */
	filterLabel: string;
	/** The filter that shows every note; `{count}` is how many there are. */
	allNotes: string;
	/** A category's filter; `{label}` is the category, `{count}` its notes. */
	categoryFilter: string;
	title: string;
	/** Under the title: who can read them. */
	help: string;
	empty: string;
	loadFailed: string;
	note: string;
	/** The add-a-note dialog's title. */
	addTitle: string;
	editTitle: string;
	/** Names a note's action menu for a screen reader. */
	actions: string;
	/** The split button's arrow, which opens the quick notes. */
	moreAddOptions: string;
	category: string;
	noCategory: string;
	add: string;
	adding: string;
	added: string;
	addFailed: string;
	edit: string;
	save: string;
	saving: string;
	saved: string;
	saveFailed: string;
	cancel: string;
	delete: string;
	deleteConfirm: string;
	deleteConfirmDetails: string;
	deleted: string;
	deleteFailed: string;
	/** A note carried over from the single notes field, which recorded no author. */
	unknownAuthor: string;
	/** After the time when a note was changed after it was written. */
	edited: string;
	/** Why a note shows no edit controls. */
	lockedHelp: string;
	screenshotNotice: {
		/** The split button's menu item recording that the guest was told. */
		record: string;
		recorded: string;
		/** How a recorded notice reads in the list. */
		entry: string;
		/** The running count. `{count}` is a whole number. */
		count: string;
		countOne: string;
	};
}

/** The dashboard screen where admins add and retire note categories. */
export interface NoteCategoriesTranslation {
	offered: string;
	retired: string;
	empty: string;
	newCategory: string;
	add: string;
	added: string;
	rename: string;
	save: string;
	cancel: string;
	retire: string;
	retireHelp: string;
	restore: string;
	saved: string;
	loadFailed: string;
	saveFailed: string;
}

/** The `/printing-station` page an unattended desktop runs to print tags sent from phones. */
export interface PrintStationTranslation {
	title: string;
	loading: string;
	ready: string;
	/** `{time}` is when the station last reached the server. */
	checkedAt: string;
	reconnecting: string;
	signInRequired: string;
	signIn: string;
	notPermitted: string;
	recent: string;
	noneYet: string;
	keepOpen: string;
	setupTitle: string;
	setup: string;
}

/** The History panel on an open ticket: what happened to the visit, by whom, and when. */
export interface VisitHistoryTranslation {
	title: string;
	empty: string;
	kinds: Record<VisitEventKind, string>;
	/** Appended to `returned`, saying where in line the guest went. */
	returnedToBack: string;
	returnedToFront: string;
	/** `{name}` is the worker's name. */
	byWorker: string;
	/** A worker whose sign-in did not carry a name. */
	byUnnamedWorker: string;
	byGuest: string;
	byLottery: string;
	bySessionEnding: string;
	bySystem: string;
}

/**
 * The admin dashboard's text. English only by product decision — see the localization section of
 * `CLAUDE.md`; only the guest-facing app is translated. Read it as `adminTranslations.en` rather
 * than by the app's current locale, which admin screens still receive for real work: formatting
 * dates and report cells, and naming a guest's own language out of `translations`.
 */
export const adminTranslations = {
	en: {
		registrationOpenUntil: 'Registration open until',
		decreaseNumber: 'Decrease value',
		increaseNumber: 'Increase value',
		transitionDue: 'Waiting for the server to transition…',
		pauseLottery: 'Pause Automatic Draw',
		addGuest: 'Add Guest',
		addQuestion: 'Add question',
		admissionLabel: 'How should they join?',
		admissionLegend: 'Admission',
		admitAsServed: 'Record as already served',
		admitAsServedHelp:
			'For someone who was handed food outside the app. They join this session’s record without entering any line.',
		admitProfileOnly: 'Just save their details',
		admitProfileOnlyHelp:
			'Adds the guest without entering them in any session. They can register themselves next time — show them the QR code so their phone remembers them.',
		admitToLottery: 'Enter the draw',
		admitToLotteryHelp:
			'The guest takes their chances in the lottery, the same as anyone who signed up on their own phone.',
		admitToPremarket: 'Premarket volunteer',
		admitToPremarketHelp:
			'A volunteer shopping before the line opens. They skip the lottery, get no number, and take none of the session’s spots. Recorded as served now.',
		admitToStandby: 'Put them on standby',
		admitToStandbyHelp:
			'Adds them to the standby list with the next S number. Standby guests are admitted after the main line, in order, while food lasts — nothing is guaranteed. It takes none of the session’s spots.',
		admitToQueue: 'Give them a spot',
		admitToQueueHelp:
			'The guest skips the lottery and goes straight into the line. This uses one of the session’s spots.',
		today: {
			nothingToDoYet: 'Nothing to do yet',
			opensByItself: 'Registration opens by itself on {date}.',
			closesByItself: 'Closes by itself at {time}',
			leftToRegister: 'Left to register. The draw follows on its own.',
			drawsByItself: 'Draws by itself at {time}',
			drawResult:
				'{registered} registered for {capacity} spots. Guests hear the result as soon as it runs.',
			drawReady: 'Ready to Run',
			drawWaiting: 'Not Run Yet',
			drawWaitingHelp: '{registered} registered for {capacity} spots. An admin runs the draw.',
			noSessionWorker: 'There is no session right now.',
			drawManual:
				'{registered} registered for {capacity} spots. Nothing happens until you run the draw.',
			registered: 'Registered',
			spots: 'Spots in This Session',
			timelineLabel: 'Today’s timeline',
			milestones: {
				registration_opens: { done: 'Registration Opened', next: 'Registration Opens' },
				registration_closes: { done: 'Registration Closed', next: 'Registration Closes' },
				lottery_draw: { done: 'Lottery Drawn', next: 'Lottery Draw' },
				service_starts: { done: 'Shopping Started', next: 'Shopping Starts' },
			},
			afterTheDraw: 'After the Draw',
			whenYouRunIt: 'When You Run It',
			whenAdminRunsIt: 'When an Admin Runs It',
			now: 'Now',
			beforeTheMarket: 'Before the Market',
			sessionOnSchedule: 'Session Is on the Schedule',
			setUpRoomDisplay: 'Set Up the Room Display',
			setUpCheckIn: 'Set Up the Check-In Computer',
			printingStation: 'Printing Station',
			printingStationHelp:
				'Print a test tag to check the label printer before the first guest, or after loading new labels.',
			premarket: 'Premarket',
			premarketHelp:
				'Volunteers check in for the premarket by scanning this code or opening its link, any time on market day until the session ends. They get no number and take none of the line’s spots.',
			showPremarketCode: 'Show QR Code',
			premarketCode: 'Premarket QR code',
			premarketLink: 'Premarket link',
			copyPremarketLink: 'Copy Link',
			premarketLinkCopied: 'The premarket link is copied.',
			premarketLinkNotCopied: 'The link couldn’t be copied. Select it and copy it instead.',
			printPremarketCode: 'Print QR Code',
			premarketPosterTitle: 'Premarket Check-In',
			premarketPosterDescription:
				'Volunteers: scan this code with your phone camera to check in for the premarket, any time on market day.',
			backToToday: 'Back to Today',
			print: 'Print',
			changeThePlan: 'Change the Plan',
			postponeRegistration: 'Postpone Registration',
			extendRegistration: 'Extend Registration',
			minutes: '{minutes} Min',
			custom: 'Custom',
			customPostponeCurrent: 'Registration opens at {time}.',
			customExtendCurrent: 'Registration closes at {time}.',
			customPostponeMinutes: 'Minutes to Postpone',
			customExtendMinutes: 'Minutes to Add',
			customPostponeResult: 'New opening time: {time}',
			customExtendResult: 'New closing time: {time}',
			customPostponeAction: 'Postpone to {time}',
			customExtendAction: 'Extend to {time}',
			extended: 'Registration now closes at {time}.',
			postponed: 'Registration now opens at {time}.',
			needMoreTime: 'Need More Time?',
			everyoneIn: 'Everyone Is In?',
			runNowHelp: 'Run it now instead of waiting. This can’t be undone.',
			sendBroadcast: 'Send Broadcast',
			endOfMarket: 'End of the Market',
			endOfMarketHelp: 'Ends service and sets up the next session from the schedule.',
			somethingWrong: 'Something Went Wrong?',
			keepServing: 'Keep Serving',
			closeAndMarkNoShow: 'Close Session and Mark {count} No Show',
			closeAndCancelWaiting: 'Close Session and Cancel {count} Waiting',
			closeEndsService:
				'Service ends and the queue closes. The next session is set up from the schedule.',
		},
		viewDescriptions: {
			checklist: 'What to set up at the market by hand before a session begins.',
			queue: 'Call guests forward and record who has been served.',
			broadcast: 'Send one message to every guest who turned on notifications.',
			schedule: 'Set when the market runs and add one-off sessions.',
			'question-bank': 'The questions a session can ask guests when they register.',
			'note-categories': 'The categories staff can file a note about a guest under.',
			'guest-database': 'Everyone who has registered or been added by staff.',
			'guest-diagnostics': 'Patterns across sessions that are worth a closer look.',
			'session-history': 'Past sessions, and guests served outside the app.',
			workers: 'Add staff and manage worker and admin access.',
			reports: 'Basic figures for a date range. Export a CSV for anything more.',
			help: 'Backup plans, fixes for common problems, and first-time setup.',
			'dev-mode': 'Load demo guests and visits, and write the NFC tags in signs.',
		},
		viewGroups: {
			today: 'Today',
			plan: 'Plan',
			records: 'Records',
		},
		noteCategoriesTitle: 'Note Categories',
		noteCategories: {
			offered: 'Offered',
			retired: 'Retired',
			empty: 'No categories yet.',
			newCategory: 'New category',
			add: 'Add Category',
			added: 'Category added.',
			rename: 'Rename',
			save: 'Save',
			cancel: 'Cancel',
			retire: 'Retire',
			retireHelp:
				'A retired category is no longer offered. Notes already filed under it keep its name.',
			restore: 'Restore',
			saved: 'Category saved.',
			loadFailed: 'The categories couldn’t be loaded.',
			saveFailed: 'The category couldn’t be saved. Try again.',
		},
		backToGuestView: 'Back to Guest View',
		moreViews: 'More',
		guestsTab: 'Guests',
		sessionClosed: 'Closed',
		recordServedGuest: 'Record a Served Guest',
		manualGuestForm: {
			informationLegend: 'Guest Details',
			pronunciationOffer: 'Add how to say their name',
			pronunciationHelp: 'Write it the way it sounds, so whoever calls it says it correctly.',
			pronunciationCollapse: 'Hide how to say their name',
			lotteryLegend: 'Household',
			agePlaceholder: 'Select their age range',
			household: 'Number of people in their household',
			householdHint: 'Including the guest',
			childrenCount: 'Number of children they’re shopping for',
			seniorsCount: 'Number of seniors (55+) they’re shopping for',
			seniorsHint: 'Including the guest, if they’re 55 or older',
			exceedsHousehold:
				'Children and seniors together can’t be more than the people in their household.',
			noAdult: 'Their household must include at least one adult.',
			initialsOnly: 'Write out the whole name, not just the first letter.',
		},
		adminTitle: 'Market Dashboard',
		allGuests: 'All guests',
		searchGuests: 'Search guests',
		searchGuestsPlaceholder: 'Name or phone number',
		guestFilterLabel: 'Show',
		guestFilters: {
			all: 'All',
			'in-session': 'In Today’s Session',
			'not-placed': 'Not Placed',
			'has-notes': 'Has Notes',
		},
		guestSortLabel: 'Sort Guests, by {order} Now',
		guestOrders: {
			name: 'Name',
			lastVisit: 'Last Visit',
			visitCount: 'Most Visits',
			noteCount: 'Most Notes',
		},
		broadcastConfirm: 'Send this announcement to every subscribed guest in the current session?',
		broadcastHelp: 'The message will be sent exactly as written to all subscribed guests.',
		broadcastMessageLabel: 'Message',
		broadcastNoRecipients: 'No subscribed guests are available for this broadcast.',
		broadcastQueued: 'Broadcast queued for subscribed guests:',
		broadcastSend: 'Send Broadcast',
		broadcastTitle: 'Broadcast Notification',
		broadcastTitleLabel: 'Notification title',
		broadcastUnavailable:
			'Broadcast notifications are available once registration opens and until the session ends.',
		cancel: 'Cancel',
		capacity: 'Queue capacity',
		cancelled: 'Cancelled',
		removeFromPremarket: 'Remove from Premarket',
		removeFromPremarketQuestion: 'Remove {name} from the premarket?',
		removeFromPremarketDetails:
			'Their visit is cancelled and no longer counts as served. They can still register for the lottery.',
		keepInPremarket: 'Keep Them',
		admitFromStandby: 'Admit',
		takeOffStandby: 'Take Off Standby',
		takeOffStandbyQuestion: 'Take {name} off standby?',
		takeOffStandbyDetails:
			'Their visit is cancelled and they lose their place on the list. Standby guests are never marked as no-shows.',
		keepOnStandby: 'Keep Them',
		backOnStandby: 'Back on Standby',
		premarketVolunteers: 'Premarket',
		premarketHeading: 'Premarket',
		noPremarketVolunteers: 'No volunteers have checked in for the premarket.',
		callGuest: 'Call guest',
		closeSession: 'Close Session',
		closeRegistration: 'Close Early',
		closed: 'Registration closed',
		confirmCloseRegistration: 'Close registration now?',
		confirmContinue: 'Continue',
		confirmCloseSession: 'Close this session and end service?',
		confirmOpenRegistration: 'Open registration for this session?',
		confirmPostponeRegistration: 'Postpone this scheduled registration?',
		confirmReopenRegistration: 'Reopen registration for this session?',
		confirmResetSession: 'Reset this session?',
		confirmResetSessionDetails:
			'It stays in session history, but unlike closing, this does not set up the next session.',
		confirmRunLottery: 'Run the lottery and start service?',
		currentSession: 'Today',
		drawComplete: 'Lottery draw complete.',
		drawn: 'Lottery drawn',
		editSettings: 'Lottery setup',
		error: 'Something went wrong. Please try again.',
		extendRegistration: 'Extend',
		guestList: 'Guest list',
		guestDatabase: 'Guest Database',
		guestAdded: '{name} was added.',
		guestClaimClose: 'Close QR code',
		guestClaimConfirm: "Show a QR code that puts {name}'s record on a phone?",
		guestClaimConfirmIdentity:
			"First check you're speaking to {name}: ask them to confirm the phone number on file, {phone}.",
		guestClaimConfirmReplacesPhone:
			'If they already use the app on another phone, that phone is signed out once this code is scanned.',
		guestClaimDone: 'Done',
		guestClaimImageAlt: 'QR code that sets up this guest on their phone',
		guestClaimInstructions:
			"Ask {name} to scan this with their phone's camera so their phone can show their status and updates. The code works once, until {time}.",
		guestClaimRefused: 'Only a manager can set up a phone for this guest now.',
		guestClaimReplacesDevice:
			'{name} already uses the app on another phone. Once this is scanned, that phone is signed out and this one takes over their record.',
		guestClaimShow: 'Show QR Code for Their Phone',
		guestClaimTitle: 'Set up their phone',
		guestDeleteShow: 'Delete Guest Permanently',
		guestDeleteTitle: 'Delete Guest Permanently',
		guestDeleteClose: 'Close without deleting',
		guestDeleteIdentity: 'Signed up {date} · phone ending in {digits}',
		guestDeleteRemoves: 'This removes everything the app stores about them:',
		guestDeleteVisits: '{count} visits, with their household details and question answers',
		guestDeleteVisitHistory: 'Each visit’s history, and the text and push messages sent about it',
		guestDeleteTextConsent: 'Their text-message consent and opt-outs',
		guestDeleteIrreversible:
			'This cannot be undone. Past reports will count fewer guests and visits for every period they attended.',
		guestDeleteOutsideApp:
			'Copies outside the app — exported spreadsheets, paper sign-in sheets — need deleting separately.',
		guestDeleteInOpenSession:
			'This guest is in a session that has not ended. Delete them once the session ends.',
		guestDeletePhoneLabel: 'Type their phone number to confirm',
		guestDeletePhoneHint: 'The number on file, which you confirmed with the guest.',
		guestDeleteConfirm: 'Delete Permanently',
		guestDeleted: '{name} was deleted permanently.',
		historySessions: 'Session History',
		householdCount: 'Household',
		lotteryActions: 'Lottery Draw',
		lotteryPending: 'Lottery pending',
		lotteryPendingHelp: 'The registration pool is frozen. The lottery is ready to run.',
		lotteryWeightHelp:
			'Higher odds do not guarantee a spot — the guest can still miss out. Leave this at standard unless there is a reason to favour them.',
		lotteryWeightLabel: 'Chance in the draw',
		weightHigher: 'Higher priority',
		weightHighest: 'Highest priority',
		weightStandard: 'Standard',
		manualGuestTitle: 'Manually add a guest',
		markServed: 'Mark served',
		markNoShow: 'Mark no show',
		returnToQueue: 'Return to queue',
		noActiveSession: 'Registration inactive',
		noGuests: 'No guests found.',
		noCancelledGuests: 'Nobody has cancelled their registration.',
		noRegisteredGuests: 'No guests have registered for this session yet.',
		noHistory: 'No past sessions yet.',
		schedule: 'Schedule',
		scheduleIntro:
			'Sessions repeat from the recurring pattern. When a session ends, the next one is created automatically.',
		scheduleCalendarLabel: 'Schedule calendar',
		scheduleGridLabel: 'Upcoming sessions',
		scheduleDateColumn: 'Date',
		scheduleRegistrationColumn: 'Registration',
		scheduleLotteryColumn: 'Lottery',
		scheduleNoRows: 'Nothing is scheduled. Add a recurring pattern or a one-off session.',
		scheduleNothingOnDate: 'Nothing is scheduled on this date.',
		scheduleShowingDate: 'Showing {date}',
		scheduleClearDate: 'Show all',
		scheduleAddPattern: 'Add Recurring',
		scheduleAddOneOff: 'Add One-Off',
		scheduleOneOffBlockedActive: 'A session is running. Add a one-off session once it ends.',
		scheduleOneOffBlockedPending:
			'A one-off session is already pending, or someone has joined the next session.',
		scheduleEdit: 'Edit',
		scheduleDelete: 'Delete',
		scheduleStartNow: 'Start Now',
		scheduleCreateNext: 'Create next session',
		scheduleGoToSession: 'Go to session',
		schedulePatternDialogTitle: 'Recurring pattern',
		scheduleSessionDialogTitle: 'Edit session',
		scheduleOneOffDialogTitle: 'One-off session',
		scheduleStartsOn: 'First date (repeats weekly on this day)',
		scheduleDate: 'Date',
		scheduleOpensAt: 'Registration opens',
		scheduleDuration: 'Registration open for (minutes)',
		scheduleLotteryDelay: 'Draw the lottery automatically (minutes after registration closes)',
		scheduleLotteryDelayHelp: 'Clear it to draw the lottery by hand.',
		scheduleAutoClose: 'Close the session automatically (hours after registration opens)',
		scheduleAutoCloseHelp: 'Clear it to never close the session automatically.',
		scheduleShoppingStarts: 'Shopping starts',
		scheduleShoppingStartsHelp:
			'The time guests are told shopping begins. It doesn’t start anything; calling the first number does.',
		scheduleShoppingStartsTooEarly: 'Shopping has to start after registration closes.',
		scheduleLotteryManual: 'By hand',
		scheduleAutoCloseNever: 'Never',
		scheduleClearLotteryDelay: 'Clear the automatic lottery draw',
		scheduleClearAutoClose: 'Clear the automatic close',
		scheduleDecrease: 'Decrease',
		scheduleIncrease: 'Increase',
		scheduleSave: 'Save',
		scheduleLoadError: 'The schedule could not be loaded.',
		scheduleConfirmDeletePattern: 'Delete the recurring pattern?',
		scheduleConfirmDeletePatternDetails:
			'Its next session is removed too, unless someone has joined it. Past sessions are kept.',
		scheduleConfirmReplacePending: 'Save the pattern and recreate the next session?',
		scheduleConfirmReplacePendingDetails: 'Any changes made to the next session are discarded.',
		scheduleConfirmReplaceWithOneOff:
			'Add this one-off session in place of the next scheduled session?',
		scheduleConfirmReplaceWithOneOffDetails:
			'The recurring pattern creates its next session again when the one-off session ends.',
		scheduleConfirmDeleteSession: 'Delete this one-off session?',
		scheduleConfirmStartNow: 'Open registration for this session now?',
		scheduleConfirmStartNowDetails:
			'Guests can register immediately, and the session closes automatically on its usual schedule from now.',
		scheduleConfirmCreateNext: 'Create the next session from the recurring pattern?',
		scheduleOpenSchedule: 'Go to Schedule',
		scheduleCloseDate: 'Close This Date',
		scheduleReopenDate: 'Reopen This Date',
		scheduleCloseDateDialogTitle: 'Close a Date',
		scheduleCloseDateReason: 'Notice guests see',
		scheduleCloseDateReasonHelp:
			'Guests opening the app see this notice, in their language, until the market reopens.',
		scheduleCloseDateDetails:
			'Registration won’t open that day. If its session is already scheduled and nobody has joined, it moves to the next open date.',
		scheduleCloseDateNoDates: 'There are no upcoming dates left to close.',
		scheduleConfirmReopenDate: 'Reopen this date?',
		scheduleConfirmReopenDateDetails:
			'If the next scheduled session is later and nobody has joined it, it moves back to this date.',
		lotteryDrawsAt: 'The lottery draws automatically at {time}.',
		postponeLotteryBy: 'Postpone {minutes} Min',
		runLotteryNow: 'Run Immediately',
		questionBankNeedsPattern:
			'Add a recurring pattern on the Schedule tab to set the questions its sessions ask.',
		noSession: 'No session',
		noSessionHelp: 'There is no session right now. Sessions are created on the Schedule tab.',
		noShow: 'No show',
		noVisit: 'No visit',
		notPlaced: 'Not placed',
		placedToday: 'of {count} guests placed today',
		open: 'Registration open',
		openRegistrationNow: 'Open Early',
		overview: 'Today’s overview',
		overridesHelp: 'Extend the registration window or change queue capacity.',
		questionPlaceholder: 'Enter a question for guests',
		queuePosition: 'Queue position',
		queue: 'Queue',
		callNext: 'Call Next',
		sessionActions: 'Session actions',
		callShort: 'Call',
		serveShort: 'Served',
		moreActions: 'More actions',
		phoneGuest: 'Phone',
		noWaitingGuests: 'Nobody is waiting to be called.',
		queueNotStarted: 'The queue opens once you run the lottery and service starts.',
		goToQueue: 'Go to the Queue',
		goToCurrentSession: 'Go to Today',
		queuePlacement: 'Place in the queue',
		placeNext: 'Next up',
		placeEnd: 'End of the queue',
		confirmCloseSessionCalled:
			'{count} called guests have not been served yet. Closing marks them as a no show.',
		confirmCloseSessionWaiting:
			'{count} guests are still waiting to be called. Closing cancels their visits.',
		questionBank: 'Question Bank',
		questions: 'Registration questions',
		registered: 'Registered',
		registeredGuests: 'Registered guests',
		registrationClosedHelp:
			'This step will advance automatically to Lottery pending in a few seconds.',
		registrationOverrides: 'Registration overrides',
		reopenRegistration: 'Reopen Registration',
		noAccess:
			'Your account does not have access to the admin area yet. Ask an administrator to give you a role.',
		forbidden: 'Your account does not have access to that.',
		reports: 'Reports',
		reportsDescription: 'See how sessions went, and pull the numbers a grant report asks for.',
		reportRangeFrom: 'From',
		reportRangeTo: 'To',
		reportRangeInvalid: 'Choose an end date on or after the start date.',
		reportDownloadCsv: 'Download CSV',
		reportExportVisits: 'Export every visit',
		reportExportVisitsHelp:
			'One row per guest per session, names and phone numbers included, for questions these reports do not answer. Open it in a spreadsheet.',
		reportPrivacyNote:
			'Reports count people without naming them. Only the full export identifies guests, so share that file carefully.',
		reportEmpty: 'No sessions in this date range.',
		guestDiagnostics: {
			title: 'Guest Diagnostics',
			checkLabel: 'Check',
			checks: {
				'phone-numbers': 'Phone Numbers',
				'shared-phones': 'Shared Phones',
				'no-shows': 'Frequent No-Shows',
			},
			help: {
				'phone-numbers':
					'Phone numbers with more than one registration. Families often share a phone, and volunteers sometimes sign guests up on theirs.',
				'shared-phones':
					'Phones that have held records for guests with different names. It may be a family, or a volunteer who signed guests up on their own phone. Recorded since December 2026.',
				'no-shows':
					'Guests who missed two or more sessions they had a place in. Records that look like the same person are counted together.',
			},
			loading: 'Loading…',
			loadFailed: 'This list could not be loaded.',
			retry: 'Try Again',
			openGuest: 'Open',
			openGuestNamed: 'Open {name}',
			searchPhones: 'Search by phone number or name',
			phoneFilterLabel: 'Show',
			phoneFilters: {
				'same-session': 'Several in One Session',
				'several-names': 'Several Names',
				all: 'All',
			},
			registrations: '{count} registrations',
			names: '{count} names',
			sharedSessionOne: 'Several in 1 session',
			sharedSessions: 'Several in {count} sessions',
			sharedInSession: '{count} registrations',
			selfRegistered: 'Registered on a phone',
			addedByStaff: 'Added by staff',
			noPhones: 'No phone numbers to show here.',
			noMatchingPhones: 'No number with more than one registration matches.',
			missedOf: 'Missed {missed} of {expected}',
			markedAtCloseOne: '1 marked when the session closed',
			markedAtCloseCount: '{count} marked when the session closed',
			markedBy: {
				staff: 'Marked by staff',
				close: 'Marked when the session closed. They were called, but may have been served.',
				unknown: 'No record of who marked it',
			},
			noNoShows: 'Nobody has missed more than one session.',
			differentPhoneNumbers: '{count} different phone numbers',
			deviceKinds: {
				iphone: 'iPhone',
				ipad: 'iPad',
				android: 'Android',
				computer: 'Computer',
				unknown: 'Unknown device',
			},
			lastUsed: 'Last used {date}',
			heldBy: {
				registration: 'Registered',
				signup: 'Signed up',
				claim: 'Scanned a QR code',
			},
			deviceId: 'Device ID {id}',
			noSharedDevices: 'No phone has held records for more than one guest.',
		},
		guestProfile: {
			back: 'All Guests',
			saysIt: 'Says it “{pronunciation}”',
			onRecordSince: 'On record since {date}',
			visits: 'Visits',
			served: 'Served',
			noShows: 'No-shows',
			household: 'Household',
			loading: 'Loading the guest…',
			loadFailed: 'Couldn’t load this guest.',
			retry: 'Try Again',
			todayTitle: 'Today’s Visit',
			householdTitle: 'Household',
			householdAsOf: 'As of {date}',
			people: 'People',
			children: 'Children',
			seniors: 'Seniors',
			ageRange: 'Age range {range}',
			householdWas: 'Was {size} people through {date}.',
			noHousehold: 'No visit has recorded a household yet.',
			recentTitle: 'Earlier Visits',
			noPastVisits: 'No earlier visits.',
			visitNumber: '#{number}',
			premarket: 'Premarket volunteer',
			addedByStaff: 'Added by staff',
			seeAllVisits: 'See All Visits',
			tabsLabel: 'Guest profile',
			overviewTab: 'Overview',
			visitsTab: 'Visits',
			notesTab: 'Notes',
			recordsTab: 'Records',
			panelLabel: 'Selected guest',
			closePanel: 'Close',
			openFullProfile: 'Open Full Profile',
			sameTitle: 'Other Records',
			sameHelp:
				'Linked by a phone number this record or one of its visits used. The same name in the same household is likely the same person.',
			samePerson: 'Likely the same person',
			sameHousehold: 'Same household',
			noRelated: 'No other records share a phone number with this one.',
			relatedLoading: 'Looking for linked records…',
			relatedFailed: 'The linked records couldn’t be loaded.',
			relatedDetail: 'On record since {created} · {visits}',
			openRecord: 'Open',
			accessTitle: 'App Access',
			onPhone: 'On their phone',
			notOnPhone: 'Not on a phone',
			textAlertsOn: 'Text alerts on',
			textAlertsOff: 'Text alerts off',
			acknowledgementsTitle: 'Acknowledgements',
			acknowledgementsHelp:
				'The statement a guest accepts on their phone before entering the lottery or joining standby. They are asked again after a year, or when the statement changes.',
			acknowledgementCurrent: 'Current until {date}',
			acknowledgementExpired: 'Expired on {date}',
			acknowledgementOutdated: 'Needs to accept the new version',
			acknowledgementNever: 'Never acknowledged',
			acknowledgementDetail: '{statement}, version {version} · Read in {language}',
			acknowledgementStatements: { 'food-need': 'Before You Enter the Lottery' },
			moveToPhone: 'Move to a New Phone',
			putOnPhone: 'Put on a Phone',
			moveToPhoneHelp:
				'Shows a one-time QR code. A phone that already holds the record loses it once the code is scanned.',
			oddsTitle: 'Lottery Odds',
			stewardsOnly: 'Stewards only',
			oddsHelp: 'This guest’s odds, draw history, and any changes to them are in the steward area.',
			openStewardArea: 'Open the Steward Area',
			seeAllNotes: 'All {count} Notes',
			openNotes: 'Open Notes',
			noVisitsYet: 'No visits yet.',
			historyLoading: 'Loading what happened…',
		},
		participants: {
			back: 'All Sessions',
			openSession: 'Participants, {date}',
			intro:
				'Open a guest to correct a status that was not recorded right on the day. Every change is kept in the guest’s visit history with your name.',
			loading: 'Loading participants…',
			empty: 'Nobody took part in this session.',
			count: '{count} guests',
			noTicketOpen: 'Choose a guest to see their visit.',
			correctTitle: 'Correct Status',
			correctHelp: 'If this was recorded wrong on the day, set the status it should have been.',
			changeTo: 'Mark {status}',
			confirmQuestion: 'Change {name} from {from} to {to}?',
			confirmDetail:
				'Reports for this session will count them as {to}. Snapshots already taken for the data warehouse are not changed.',
			confirm: 'Change Status',
			corrected: 'Status corrected.',
			correctionFailed: 'That status could not be corrected. Try again.',
			loadFailed: 'This session’s participants could not be loaded.',
			retry: 'Try Again',
			openSearch: 'Search Participants',
			select: 'Select',
			doneSelecting: 'Done',
			selectAll: 'Select All',
			selectAllLabel: 'Select all {status}',
			clearAll: 'Clear',
			clearAllLabel: 'Clear the selection in {status}',
			checkTicket: 'Select {number}, {name}',
			bulkTitle: 'Change Selected Guests',
			selectHint: 'Tap guests to select them, then choose the status they should have had.',
			selected: '{count} selected',
			guestCount: { one: '{count} guest', other: '{count} guests' },
			bulkConfirmQuestion: 'Change {guests} to {to}?',
			bulkUnchanged: '{guests} already {to} will be left as they are.',
			bulkCorrected: '{guests} corrected.',
			bulkPartlyCorrected:
				'{done} of {total} corrected. The rest are still selected to try again. {reason}',
			correcting: 'Changing…',
		},

		sessionDeletion: {
			menuItem: 'Delete Test Session',
			title: 'Delete Test Session Permanently',
			close: 'Close without deleting',
			intro:
				'Use this only for a session run as a test. It removes the session and everything recorded in it, so it never reaches the reports.',
			removes: 'This removes:',
			visits: '{count} visits, with their history and the messages sent about them',
			households: '{count} count-only households',
			guestsDeleted:
				'{count} guests who came only to this session, with everything stored about them:',
			guestsKept:
				'{count} guests who also came to other sessions keep their records and lose only this visit.',
			irreversible: 'This cannot be undone except by restoring the whole database from a backup.',
			confirmLabel: 'Type the session’s date and start time to confirm',
			confirmHint: 'Type {confirmation}, exactly as shown.',
			confirm: 'Delete Permanently',
			notEnded: 'This session has not ended. End it before deleting it.',
			warehoused:
				'The warehouse has already frozen numbers that include this session. Deleting it also removes these snapshots:',
			snapshotKinds: {
				session: 'Session summary',
				month: 'Month of {period}',
				quarter: '{period}',
				year: 'Year {period}',
			},
			snapshotRevision: '{label} (revision {revision})',
			warehouseRetake:
				'The next daily warehouse run takes each of these periods again from the data as it then stands, if another session still falls in it. A report that cited one of these snapshots will no longer match the warehouse.',
			forceLabel: 'Also remove these warehouse snapshots',
			deleted: 'The test session was deleted permanently.',
			failed: 'The session could not be deleted. Try again.',
		},
		householdService: {
			queueRecord: 'Record',
			queueSaved: 'Household recorded.',
			sectionTitle: 'Count-only',
			queueHelp:
				'Record completed shopping outside the queue. Do not count guests already marked Done.',
			entryActions: 'Household actions',
			title: 'Record household served',
			help: 'Record completed shopping only. Do not add a household already marked served in the queue. No name or phone number is collected.',
			size: 'Household size',
			record: 'Record household',
			retrySave: 'Retry this save',
			saved: 'Household recorded. Ready for the next household.',
			refresh: 'Refresh entries',
			total: 'Count-only total',
			households: 'households',
			people: 'people',
			entries: 'Recorded households, newest first',
			correct: 'Correct size',
			saveCorrection: 'Save correction',
			cancel: 'Cancel',
			undo: 'Undo entry',
			restore: 'Restore entry',
			voided: 'Undone',
			close: 'Close',
			errors: {
				load: 'Entries could not be loaded. Refresh to try again.',
				save: 'The save could not be confirmed. Retry this save before recording another household; it will not be counted twice.',
				correct: 'The correction could not be confirmed. Refresh entries before trying again.',
			},
		},
		reportNames: {
			'session-summary': 'Session Summary',
			'people-served': 'People Served by Month',
			'guest-demographics': 'Who Was Served',
			'lottery-outcomes': 'Lottery Outcomes by Odds',
			'service-timing': 'Service Timing',
		},
		reportDescriptions: {
			'session-summary':
				'One row per session: how many signed up, how many were served, and how full it ran. Premarket volunteers are counted as served, with their own subtotal, but not toward how full the line ran.',
			'people-served':
				'Service totals include count-only households and premarket volunteers, each with its own subtotal. People served sums household sizes at every shopping visit, including repeats. Unique guests and monthly unique household members cover identified visits only; count-only households cannot be deduplicated.',
			'guest-demographics':
				'Age, household size, language, and race and ethnicity of identified guests served in the period, each guest counted once. Race and ethnicity counts each identity alone or in combination, so its rows add up to more than the guests served. Excludes count-only households.',
			'lottery-outcomes':
				'How often guests at each weighting were placed in the line. Covers guests who signed up themselves and were entered in a draw.',
			'service-timing':
				'How long identified guests waited between being called and being served. Excludes count-only households and premarket volunteers.',
		},
		reportColumnLabels: {
			countOnlyHouseholds: 'Count-only households',
			countOnlyMembers: 'Count-only people served (with repeats)',
			peopleServings: 'People served (with repeats)',
			capacity: 'Capacity',
			category: 'Category',
			entries: 'Entries',
			fillRate: 'Filled',
			firstTime: 'First visit',
			guests: 'Guests',
			householdMembers: 'Identified household members (monthly unique)',
			longestWait: 'Longest wait',
			medianWait: 'Median wait',
			month: 'Month',
			noShows: 'No shows',
			notPlaced: 'Not placed',
			placed: 'Placed',
			placementRate: 'Placed rate',
			premarketHouseholds: 'Premarket households',
			premarketMembers: 'Premarket people served (with repeats)',
			standbyHouseholds: 'Standby households',
			standbyMembers: 'Standby people served (with repeats)',
			served: 'Households served',
			sessionDate: 'Session',
			sessions: 'Sessions',
			share: 'Share',
			signUps: 'Sign-ups',
			uniqueGuests: 'Unique guests',
			unrecorded: 'No timing',
			value: 'Group',
			walkIns: 'Added by a worker',
			weight: 'Odds',
		},
		reportValueLabels: {
			age: 'Age',
			household: 'Household size',
			language: 'Language',
		},
		resetSession: 'Reset Session',
		resetSessionHelp:
			'Ends this session without setting up the next one. It and its guest records stay in history.',
		postponeByMinutes: 'Postpone by (minutes)',
		postponeRegistration: 'Postpone',
		remove: 'Remove',
		required: 'Required',
		runLottery: 'Run Lottery Draw',
		saveGuest: 'Save Guest',
		saveSettings: 'Save Settings',
		saved: 'Settings saved.',
		scheduled: 'Registration scheduled',
		serviceStarted: 'Service started',
		sessionUpdated: 'Session updated.',
		scaleAnswer: '1–10 scale',
		guestColumn: 'Guest',
		phoneColumn: 'Phone',
		householdColumn: 'Household',
		languageColumn: 'Language',
		statusColumn: 'Status',
		lastVisitColumn: 'Last Visit',
		visitsColumn: 'Visits',
		notesColumn: 'Notes',
		visitCount: '{count} visits',
		visitCountOne: '1 visit',
		noteCount: '{count} notes',
		noteCountOne: '1 note',
		actionsColumn: 'Actions',
		served: 'Served',
		settingsHelp: 'Set the window and maximum number of guests who receive a queue spot.',
		sessionGuests: 'Guests',
		textAnswer: 'Written answer',
		updateCapacity: 'Update',
		waiting: 'Waiting',
		devMode: 'Dev Mode',
		devModeIntro:
			'Load fake guests and visits so the app looks like a real session at a chosen moment — for demos and screenshots. This replaces whatever session is currently live.',
		devModeDisabled: 'Demo data tools are not turned on for this deploy.',
		devModeConfirm: 'Load demo data?',
		devModeConfirmDetails: 'This replaces the current session with fake demo data.',
		devModeLoad: 'Load',
		devModeLoaded: 'Demo data loaded.',
		nfcTag: {
			title: 'Write an NFC Tag',
			intro:
				'Put a link on the NFC sticker in a “Tap Here” sign. This replaces whatever the tag holds, and the tag stays unlocked so it can be written again.',
			link: 'Link',
			invalidLink: 'Enter a full link that starts with https://.',
			write: 'Write Tag',
			waiting: 'Hold the back of this phone against the tag until it’s written.',
			written: 'Tag written. Tap it with another phone to test it.',
			unsupported:
				'This browser can’t write NFC tags. Open this screen in Chrome on an Android phone, or use an app such as NFC Tools.',
			notAllowed: 'NFC is blocked for this site. Allow it in Chrome’s site settings and try again.',
			turnedOff: 'NFC is turned off. Turn it on in this phone’s settings and try again.',
			notSupported: 'This phone has no NFC, or it can’t write this kind of tag.',
			failed:
				'The tag wasn’t written. Hold the phone still against it and try again. A locked tag can’t be rewritten.',
		},
		devStageScheduledTitle: 'Scheduled',
		devStageScheduledDescription: 'A registration window is set to open on its own.',
		devStageRegistrationOpenTitle: 'Registration open',
		devStageRegistrationOpenDescription: 'Guests are signing up right now.',
		devStageRegistrationClosedTitle: 'Registration closed',
		devStageRegistrationClosedDescription: 'Sign-ups are over, and the lottery has not run yet.',
		devStageLotteryPendingTitle: 'Lottery pending',
		devStageLotteryPendingDescription:
			'The grace period has ended and the registration pool is frozen for the draw.',
		devStageServiceStartedTitle: 'Service in progress',
		devStageServiceStartedDescription: 'The lottery has run and the queue is live.',
		devStageEndedTitle: 'Ended',
		devStageEndedDescription: 'The session is finished and moved to history.',
		devProgressJustStarted: 'Just started',
		devProgressHalfway: 'Halfway',
		devProgressNearlyDone: 'Nearly done',
		queueDesk: {
			lineActions: 'More Line Actions',
			title: 'Queue',
			serving: 'Serving guests',
			loading: 'Loading the queue…',
			notPermitted: 'This account can’t run the queue. Ask an admin to give it the worker role.',
			ended: 'Today’s session has ended.',
			openDashboard: 'Open the admin dashboard',
			openQueueDesk: 'Open the queue screen',
			actions: 'Queue actions',
			called: 'Called',
			waiting: 'Waiting',
			noShows: 'No-shows',
			notPlaced: 'Not placed',
			done: 'Done',
			premarket: 'Premarket',
			standby: 'Standby',
			noneCalled: 'Nobody has been called yet.',
			noneWaiting: 'Nobody is left in line.',
			noneDone: 'Nobody has finished yet.',
			callNext: 'Call next',
			callNextNumber: 'Call next, number {number}',
			calling: 'Calling…',
			search: 'Search',
			openSearch: 'Search the Line',
			closeSearch: 'Close Search',
			searchPlaceholder: 'Name, number, phone, or code',
			sortLabel: 'Sort Tickets, by {order} Now',
			orders: { queue: 'Queue Order', firstName: 'First Name', lastName: 'Last Name' },
			searchHint:
				'Find a ticket by name, queue number, phone number (the last four digits will do), or name tag code.',
			clearSearch: 'Clear Search',
			noMatches: 'No tickets match.',
			serveAndCallNext: 'Serve and call next',
			printServeAndCallNext: 'Print, serve, and call next',
			printAndServe: 'Print and mark served',
			serveOptions: 'Other ways to serve',
			returnToBack: 'Return to back of line',
			returnToFront: 'Return to front of line',
			returnOptions: 'Other places in line',
			addGuest: 'Add Guest',
			openTicket: 'Open ticket {number}, {name}',
			ticket: 'Ticket',
			noTicketOpen: 'Choose a ticket, or call the next guest.',
			unplaced: 'Not placed',
			closeTicket: 'Close ticket',
			nameTag: 'Name tag',
			pronunciation: 'Pronunciation',
			reference: 'Ref',
			referenceHelp: 'Reference code: the end of the visit ID',
			printNameTag: 'Print name tag',
			printsAtStation: 'Prints at the print station',
			printStationIsOffline: 'The print station is offline',
			printSent: 'Name tag sent to the printer.',
			printStationOffline:
				'The print station went offline, so the tag wasn’t printed. Check the market’s computer.',
			printFailed: 'The name tag couldn’t be sent. Try again.',
			printStation: {
				title: 'Print station',
				loading: 'Starting the print station…',
				ready: 'Ready. Name tags sent from volunteers’ phones print here.',
				checkedAt: 'Last checked {time}',
				reconnecting: 'Can’t reach the server. Retrying…',
				signInRequired: 'This print station needs to sign in again.',
				signIn: 'Sign in',
				notPermitted:
					'This account can’t run the print station. Sign in with the shared check-in account.',
				recent: 'Printed recently',
				noneYet: 'Nothing printed yet.',
				keepOpen:
					'Keep this window open and visible. Volunteers can only send tags here while it is.',
				setupTitle: 'Printing without a dialog',
				setup:
					'Each tag prints without a dialog only when this browser was started for it. Quit the browser completely, then start it with:',
			},
			language: 'Language',
			household: 'Household of {count}',
			elapsedMinutes: '{minutes}m',
			elapsedJustNow: 'now',
			guestDetails: {
				title: 'Guest details',
				pronunciation: 'Pronunciation',
				pronunciationHelp: 'How to say their name, the way it sounds.',
				save: 'Save details',
				saving: 'Saving…',
				saved: 'Guest details saved.',
				saveFailed: 'The guest details couldn’t be saved. Try again.',
			},
			guestNotes: {
				filterLabel: 'Show notes',
				allNotes: 'All · {count}',
				categoryFilter: '{label} · {count}',
				title: 'Staff Notes',
				help: 'Only staff see these. The guest never does.',
				empty: 'No notes about this guest yet.',
				loadFailed: 'The notes couldn’t be loaded.',
				note: 'Note',
				addTitle: 'Add a Note',
				editTitle: 'Edit Note',
				actions: 'Note actions',
				moreAddOptions: 'More ways to add a note',
				category: 'Category',
				noCategory: 'None',
				add: 'Add Note',
				adding: 'Adding…',
				added: 'Note added.',
				addFailed: 'The note couldn’t be added. Try again.',
				edit: 'Edit',
				save: 'Save',
				saving: 'Saving…',
				saved: 'Note saved.',
				saveFailed: 'The note couldn’t be saved. Try again.',
				cancel: 'Cancel',
				delete: 'Delete',
				deleteConfirm: 'Delete this note?',
				deleteConfirmDetails: 'It is removed for everyone, and can’t be brought back.',
				deleted: 'Note deleted.',
				deleteFailed: 'The note couldn’t be deleted. Try again.',
				unknownAuthor: 'Earlier notes',
				edited: 'edited',
				lockedHelp:
					'Only a team leader can change notes from another worker or an earlier session.',
				screenshotNotice: {
					record: 'Warn About Screenshots',
					recorded: 'Recorded that they were told.',
					entry: 'Told screenshots aren’t accepted',
					count: 'Told {count} times that screenshots aren’t accepted',
					countOne: 'Told once that screenshots aren’t accepted',
				},
			},
			history: {
				title: 'History',
				empty: 'No history recorded for this visit.',
				kinds: {
					registered: 'Registered',
					added: 'Added by hand',
					premarket_check_in: 'Checked in for the premarket',
					standby_joined: 'Joined standby',
					drawn: 'Drawn in the lottery',
					not_drawn: 'Not drawn',
					repeat_entry: 'Left out of the draw: phone number already entered',
					called: 'Called',
					served: 'Served',
					no_show: 'Marked no-show',
					returned: 'Returned to queue',
					cancelled: 'Cancelled',
					tag_sent: 'Name tag sent to printer',
					tag_printed: 'Name tag printed',
					corrected: 'Status corrected',
				},
				returnedToBack: 'to the back',
				returnedToFront: 'to the front',
				byWorker: 'By {name}',
				byUnnamedWorker: 'By a volunteer',
				byGuest: 'By the guest',
				byLottery: 'Lottery draw',
				bySessionEnding: 'Session ended',
				bySystem: 'Automatically',
			},
		},
		qrPosters: {
			menu: 'QR Codes',
			market: 'Market QR Code',
			premarket: 'Premarket QR Code',
			standby: 'Standby QR Code',
			loading: 'Loading…',
			notPermitted:
				'This account can’t open the market’s QR codes. Ask an admin to give it the worker role.',
			noSession:
				'There’s no session right now, so there’s no standby code to show. Each session has its own.',
			failed: 'The standby code couldn’t be loaded. Try again.',
			backToDashboard: 'Back to the Dashboard',
			backToQueue: 'Back to the Queue',
		},
		kioskUnlock: {
			open: 'Unlock a room display',
			title: 'Unlock a Room Display',
			goTo: 'On the display, go to',
			typeCode: 'Then type this code',
			instructions: 'It works on any number of displays until {time}.',
			expired: 'This code has expired.',
			newCode: 'Get a new code',
			done: 'Done',
			failed: 'Couldn’t get a code for the room display. Try again.',
			standbyToggle: 'Show Standby QR Code',
			display: {
				locked: 'This display is locked. A staff member needs to unlock it.',
				codeLabel: 'Unlock code',
				unlock: 'Unlock',
				wrongCode: 'That code didn’t work. Get a new one from the queue screen.',
				unlockFailed: 'Can’t reach the server. Try again.',
			},
		},
		qrCards: {
			title: 'QR Code Cards',
			help: 'Print a QR code on a name tag label, standing upright: a market flyer for guests when the paper ones run out, or the premarket or standby code. Guest cards print in the language you choose.',
			card: 'Card',
			kinds: {
				market_flyer: 'Market Flyer',
				premarket_code: 'Premarket Code',
				standby_code: 'Standby Code',
			},
			language: 'Language',
			premarketInEnglish: 'Volunteers read it in English.',
			copies: 'Copies',
			print: 'Print Cards',
			offline: 'Start the printing station to print cards.',
			sent: 'Cards sent to the printer.',
			stationOffline: 'The printing station is offline, so the cards weren’t sent.',
			noSession: 'There’s no session running, so there’s no standby code to print.',
			failed: 'The cards couldn’t be sent. Try again.',
		},
		printStationCard: {
			title: 'Start the Printing Station',
			online: 'Online',
			offline: 'Offline',
			printTest: 'Print a Test Tag',
			printTestOffline: 'Start the printing station to print a test tag.',
			testSent: 'Test tag sent to the printer.',
			testOffline: 'The printing station is offline, so the test tag wasn’t sent.',
			testFailed: 'The test tag couldn’t be sent. Try again.',
			account:
				'The app signs in with the shared check-in account and fills in its password, so you never need to know it. If it can’t, a team leader types it in from the team’s shared Apple Passwords, or, only if that fails, from the sealed password envelope. Apart from that envelope, the password is never written down, said out loud, or sent.',
			steps: [
				{
					id: 'printing-power',
					title: 'Turn on the iMac and the label printer',
					detail: 'Check the printer has labels in it.',
				},
				{
					id: 'printing-open-app',
					title: 'Open Compassion Food Market from the Dock',
					detail:
						'One window holds both: the queue desk, and the printing station in a panel down its right side. If it doesn’t start, see Start Printing by Hand below.',
				},
				{
					id: 'printing-sign-in',
					title: 'Sign in if it asks',
					detail:
						'With the shared check-in account. The app fills it in when it can. If the password is missing, a team leader types it in from the team’s shared Apple Passwords and saves it when the app offers. Only if that fails, they open the sealed password envelope and tell the team the seal is broken. Not Continue with Google: Google won’t sign in inside the app.',
				},
				{
					id: 'printing-wait-online',
					title: 'Wait for Online',
					detail:
						'The printing station’s panel says so. Leave the app open for the whole market: closing its window only hides it, but quitting it stops printing.',
				},
			],
			commandLabel: 'Market-Day Command',
			runCommandTitle: 'How to Run It in Terminal',
			runCommandSteps: [
				'Press Command-Space, type Terminal, and press Return.',
				'Click inside the Terminal window, paste with Command-V, and press Return.',
				'Close Terminal once Chrome opens.',
			],
			copy: 'Copy',
			copied: 'Copied',
			copyFailed: 'Couldn’t copy the command. Select it and copy it instead.',
			openInstead:
				'Can’t run the command? Open the station from here, on the iMac only. Every tag then asks before it prints.',
			open: 'Open Printing Station',
			troubleshooting: [
				{
					problem: 'The printing station says Offline',
					fix: 'Compassion Food Market was quit, or the iMac went to sleep. Wake the iMac, and open the app from the Dock if it isn’t running.',
				},
				{
					problem: 'The printing station’s panel is missing',
					fix: 'It stays folded away until someone signs in at the queue desk. Sign in, or choose Window → Show Printing Station (Shift-Command-P).',
				},
				{
					problem: 'Every tag prints twice',
					fix: 'The printing station is also running in Chrome. Quit Chrome (Command-Q) and leave the app running.',
				},
				{
					problem: 'A print window pops up for every tag',
					fix: 'The printing station was opened in Chrome the usual way. Quit Chrome (Command-Q) and open Compassion Food Market instead.',
				},
				{
					problem: 'It says Online, but nothing prints',
					fix: 'Check the printer is switched on, its USB cable is plugged in, it has labels, and it is the iMac’s default printer. Then print the tag again.',
				},
				{
					problem: 'Tags come out small, or with a white border',
					fix: 'Check the labels are Dymo 30857. If the printing station was started by hand in Chrome, do Chrome Backup under First-Time Setup again, making sure Scale is 100%.',
				},
				{
					problem: 'It asks for a password it doesn’t fill in',
					fix: 'The saved password is out of date, usually because it was changed. A team leader types it in from the team’s shared Apple Passwords, or, only if that fails, from the sealed password envelope, and saves it when the app offers. A broken seal means the password gets changed and a new envelope sealed.',
				},
				{
					problem: 'It says this account can’t run the print station',
					fix: 'It’s signed in with an account that can’t print. Ask a team leader to sign out and sign in with the shared check-in account.',
				},
				{
					id: 'certificate-warning',
					problem: 'Chrome says “Your connection is not private”',
					fix: 'The room display’s Mac mini is too old for updates, so its Chrome no longer recognizes the app’s security certificate. Go past the warning only on that Mac mini, and only when the address bar shows {host}: click Advanced, then “Proceed to {host} (unsafe)”. If there’s no Proceed link, click on the warning page and type thisisunsafe; nothing shows as you type, and the page loads. On any other computer or phone, don’t go past this warning: tell a team leader.',
				},
				{
					problem: 'The room display asks for a code',
					fix: 'Get an unlock code from the Checklist’s Room Display steps, or on your phone at app.thebaycompassion.org/admin/queue, from Unlock a Room Display.',
				},
			],
			setupTitle: 'Check-In iMac',
			setupGroups: [
				{
					title: 'Printer',
					steps: [
						'Download Dymo’s software for the LabelWriter 450 from Dymo’s website and install it. Then plug the printer into the iMac with its USB cable.',
						'Load Dymo 30857 name badge labels.',
						'Make the LabelWriter the default printer: in System Settings, choose Printers & Scanners and pick it next to “Default printer”.',
					],
				},
				{
					title: 'Compassion Food Market',
					steps: [
						'On the iMac, download the zip from the latest release at github.com/bay-compassion/food-market-app/releases/latest. Double-click it to unzip, and move Compassion Food Market to Applications.',
						'Open it. The first time, macOS won’t: go to System Settings → Privacy & Security and choose Open Anyway. After that it opens normally and updates itself.',
						'Sign in with the shared check-in account, typing the password in from the team’s shared Apple Passwords, not Continue with Google. When the app offers to save the password, save it, so nobody needs to type it again.',
						'Right-click its icon in the Dock and choose Options, then Keep in Dock.',
						'On your phone, open the queue desk, pick any guest, and tap Print name tag. The tag prints with no print window and shows in the app’s printing station panel.',
					],
				},
				{
					title: 'Keep It Awake',
					steps: [
						'In System Settings, choose Lock Screen and set the screen saver and “Turn display off” options to Never.',
					],
				},
				{
					title: 'Chrome Backup',
					steps: [
						'Only so Start Printing by Hand works if the app ever won’t start. Quit Compassion Food Market and Chrome (Command-Q for each).',
						'Run the first-time command below in Terminal and sign in with the shared check-in account. When Chrome offers to save the password, click Save.',
						'On your phone, open the queue desk, pick any guest, and tap Print name tag.',
						'A print window appears on the iMac. Choose the LabelWriter, 30857 as the paper size, Margins: None, and Scale: 100%. Click Print; Chrome remembers these choices.',
						'Quit Chrome. Open it again from the Dock, go to the queue desk, sign in with the same account, and save the password there too: the printing station keeps its own copy.',
						'Quit Chrome and open Compassion Food Market again. From now on, the market-day steps are all you need.',
					],
				},
			],
			setupCommandLabel: 'First-Time Command',
			guide: 'Full setup guide',
		},
		checklist: {
			title: 'Checklist',
			intro: 'Set up both stations before doors open. Tick each step off as you go.',
			progress: '{done} of {total} done',
			complete: 'All done',
			doneWhen: 'Done when',
			showSteps: 'Show steps',
			hideSteps: 'Hide steps',
			automatic: 'Ticked by the app',
			ticksNeedSession: 'Steps can be ticked off once a session is scheduled.',
			helpPrompt:
				'Something not working? Help has the backup plans, fixes for common problems, and first-time setup.',
			openHelp: 'Open Help',
			floorPlan: {
				title: 'Where Things Go',
				alt: 'Floor plan of the lobby and the back of the auditorium. The auditorium’s seats are in five sections facing the stage, with a sound booth at the back of the middle one. The waiting area is the back half of the two sections on the far left. 1, the check-in desk, stands at the left edge of the lobby by the restrooms, below a wall outlet. 2, the room display, stands against the auditorium’s back wall behind the stairway to the lower level, just left of two large pillars by the center exit, facing the waiting area.',
				zoomIn: 'Zoom In',
				zoomOut: 'Zoom Out',
				reset: 'Reset',
			},
			roomDisplay: {
				title: 'Room Display',
				place: 'Auditorium, back wall',
				closeUpAlt:
					'Close-up of 2 on the floor plan: the room display against the auditorium’s back wall, just left of the pillar, with the waiting area to its upper left and its outlet behind it.',
				steps: [
					{
						id: 'room-place',
						title: 'Roll the TV stand to 2',
						detail:
							'Against the back wall, just right of the pillar as you face the wall. Angle the screen toward the waiting area.',
					},
					{
						id: 'room-power',
						title: 'Plug in its one cord',
						detail:
							'Everything on the stand runs from one long black cord, on the back of the stand near its base. Plug it into the outlet on the wall behind the stand.',
					},
					{
						id: 'room-keyboard',
						title: 'Bring the keyboard and turn it on',
						detail:
							'The Logitech K400 is in the bin in the rolling cabinet at check-in. Its trackpad is the mouse pointer.',
					},
					{
						id: 'room-turn-on',
						title: 'Turn on the TV and the Mac mini, and log in',
						detail:
							'The Mac mini only if it hasn’t started by itself. Log in using the keyboard. Team leaders know the password.',
					},
					{
						id: 'room-open',
						title: 'Wait for the kiosk view',
						detail:
							'It opens by itself a minute or two after you log in. If it doesn’t, open the web browser, type this address into the bar at the top, and press Enter.',
					},
					{
						id: 'room-full-screen',
						title: 'Fill the screen',
						detail:
							'With the K400’s trackpad, click the full-screen button in the bottom-right corner of the kiosk view. It disappears once the view fills the TV.',
					},
				],
				hardware: {
					alt: 'The TV on its rolling stand between two upright posts, with the Mac mini wedged on top of the bracket behind it, sticking up above the TV. The stand’s long black power cord runs from the back of the stand near its base. Its power button is on its back, at the corner beside the power cord. Beside the TV, the column of seven buttons on the TV’s back, along its right edge as you face the screen, with power the bottom one. Below, the Logitech K400 keyboard with its on/off switch on the right of its top edge.',
					tv: 'TV: the bottom of the seven buttons on its back, along its right edge as you face the screen.',
					macMini:
						'Mac mini: the round button on its back, at the corner beside where the power cord goes in. Reach over the top of the TV to press it.',
					keyboard:
						'Logitech K400 keyboard, from the bin in the rolling cabinet: slide the switch on the right of its top edge to On. Its trackpad is the mouse pointer.',
				},
				addressLabel: 'Address',
				unlockHint:
					'Type the code into the kiosk view and click Unlock. It then stays unlocked for about six months.',
				getCode: 'Get an Unlock Code',
				askForCode: 'If it asks for an unlock code, ask a team leader to get one for you.',
				certificateHelp: 'Chrome says “Your connection is not private”?',
				fullScreenButtonAlt: 'The full-screen button: four corners pointing outward.',
				doneWhen: 'the kiosk view fills the TV and faces the waiting area.',
			},
			checkIn: {
				title: 'Check-In',
				place: 'Lobby, by the restrooms',
				closeUpAlt:
					'Close-up of 1 on the floor plan: the check-in cabinet at the left edge of the lobby by the restrooms, below its wall outlet.',
				placeTitle: 'Place the Cabinet',
				placeSteps: [
					{
						id: 'check-in-place',
						title: 'Roll the cabinet to 1',
						detail: 'Where the coffee usually is, at the left edge of the lobby.',
					},
					{
						id: 'check-in-printer',
						title: 'Plug in the label printer',
						detail:
							'It has two cords: its power cord goes into the large white splitter in the cabinet, and its USB cable into the back of the iMac.',
					},
					{
						id: 'check-in-power',
						title: 'Plug the white splitter into the wall',
						detail:
							'The iMac plugs into the splitter too. Plug the splitter into the outlet above the cabinet. If it doesn’t reach, use the long orange extension cord.',
					},
				],
				doneWhen:
					'Compassion Food Market shows the queue desk, and its printing station panel says Online.',
			},
			session: {
				scheduledTitle: 'Session Scheduled',
				scheduled: 'Registration opens {opens}, for {capacity} guests.',
				underway: 'Today’s session is underway.',
				missingTitle: 'No Session Scheduled',
				missing:
					'One is usually added on its own when the last one ends. If not, add it from the schedule, or ask a team leader to.',
				openSchedule: 'Open Schedule',
			},
			reference: {
				title: 'When You Need It',
				troubleshootingTitle: 'If Something Goes Wrong',
				byHandTitle: 'Start Printing by Hand',
				byHandIntro:
					'Only if Compassion Food Market won’t start. This runs the printing station in Chrome instead. Quit the app first, or every tag prints twice, and quit Chrome too (Command-Q for each).',
				byHandQueueDesk:
					'Once the printing station says Online, open Chrome again from the Dock, go to the queue desk, and sign in with the same account.',
				byHandQueueDeskLabel: 'Queue Desk Address',
				setupTitle: 'First-Time Setup',
				setupIntro:
					'Once per computer, by a team leader: it needs the check-in password, which only team leaders type in. Skip this on a normal market day.',
				macMiniTitle: 'Room Display Mac Mini',
				macMiniIntro:
					'So that plugging in the stand is all it takes to bring the kiosk view back. Names are as in System Preferences on older macOS; System Settings on newer Macs has the same options.',
				macMiniSteps: [
					'Start up when the stand is plugged in: in Energy Saver, turn on “Start up automatically after a power failure”. Then nobody needs to reach its power button.',
					'Log in by itself: in Users & Groups, click the lock, then Login Options, and set “Automatic login” to the display’s account. If that is greyed out, FileVault is on; turn it off under Security & Privacy first.',
					'Open Chrome at login: right-click Chrome in the Dock and choose Options, then Open at Login. In Chrome’s settings, under On Startup, choose “Continue where you left off”, so it comes back to the kiosk view.',
					'Stop it from sleeping: in Energy Saver, set “Turn display off after” to Never and turn on “Prevent computer from sleeping automatically when the display is off”. In Desktop & Screen Saver, set the screen saver to start Never.',
				],
			},
		},
		help: {
			title: 'Help',
			intro:
				'What to do when something at the market goes wrong, and how to set up a computer for the first time.',
			backupPlans: {
				title: 'Backup Plans',
				intro:
					'If a station can’t be set up, or stops working partway through, switch to its backup plan and carry on. Each plan below is the fallback for the one above it.',
				plans: [
					{
						when: 'Printing doesn’t work',
						instead: 'Write name tags by hand: the guest’s first name, last initial, and number.',
					},
					{
						when: 'The room display doesn’t work',
						instead: 'Call numbers out loud. Guests can also see their place in line in the app.',
					},
					{
						when: 'Neither works',
						instead:
							'Run the market from the app alone. It still draws the lottery on its own; call guests from the queue desk on your phone, and guests follow their place in line on theirs.',
					},
					{
						when: 'The app doesn’t work',
						instead:
							'Use the deli counter tickets: hand them out, and call guests by ticket number.',
					},
				],
			},
		},
	},
} satisfies Record<'en', AdminTranslation>;
