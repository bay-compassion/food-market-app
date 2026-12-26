import { z } from 'zod';

import { isLocale, type Locale } from '../../../src/locales.js';
import {
	isQrCardKind,
	maxQrCardCopies,
	type PrintJobSubmission,
	type QrCardKind,
} from '../../../src/services/print-jobs.js';
import type { NameTagEventKind, VisitEventActor } from '../../../src/services/visit-events.js';
import { type AdminEnv, withPermission, workerActor } from '../../lib/http-auth.mjs';
import {
	createRouter,
	jsonBody,
	jsonError,
	methodNotAllowed,
	routeHandler,
} from '../../lib/http.mjs';
import { getLogger } from '../../lib/logging.mjs';
import { nameTagFor, PrintQueue, printQueue } from '../../services/print-queue.mjs';
import { currentStandbyCode } from '../../services/standby.mjs';
import { recordNameTagEvent } from '../../services/visit-events.mjs';

const submissionSchema = z.object({ visitId: z.uuid() });
const cardRequestSchema = z.object({
	kind: z.custom<QrCardKind>(isQrCardKind),
	locale: z.custom<Locale>(isLocale),
	copies: z.number().int().min(1).max(maxQrCardCopies),
});
const jobIdSchema = z.string().regex(/^\d{15}-[0-9a-f-]{36}$/);

export const printJobRoutes = createRouter<AdminEnv>();

/**
 * Adds a tag to its visit's history. The tag has already been queued or removed by then, so a
 * failure here is logged rather than answered: a phone that saw an error would send the tag again,
 * and a station would retry a removal that finds nothing — a duplicate sticker for no record.
 */
async function recordTag(
	kind: NameTagEventKind,
	tag: Parameters<typeof recordNameTagEvent>[1],
	actor: VisitEventActor,
) {
	try {
		await recordNameTagEvent(kind, tag, actor);
	} catch (err) {
		getLogger().warn({ message: 'print_job.history_failed', kind, visitId: tag.visitId, err });
	}
}

/**
 * A volunteer sends the open ticket's name tag to the print station. The tag is built from the
 * visit on the server, never from what the phone sends. With no station online the tag is not
 * queued at all — it would print minutes later for a guest long gone — and the phone says so.
 */
printJobRoutes.post('/print-jobs', withPermission('run:queue'), async (context) => {
	const submission = submissionSchema.safeParse(await jsonBody(context.req.raw));

	if (!submission.success) {
		return jsonError('Please name the visit to print a name tag for.');
	}

	const queue = printQueue();

	if (!(await queue.isStationOnline())) {
		return Response.json({
			queued: false,
			reason: 'station_offline',
		} satisfies PrintJobSubmission);
	}

	const tag = await nameTagFor(submission.data.visitId);

	if (!tag) {
		return jsonError('Visit not found.', 404);
	}

	await queue.enqueue(tag);
	await recordTag('tag_sent', tag, workerActor(context));

	return Response.json({ queued: true } satisfies PrintJobSubmission, { status: 202 });
});

/** The print station collects the tags waiting for it, which also marks it as online. */
printJobRoutes.get('/print-jobs', withPermission('print:name-tags'), async () => {
	const queue = printQueue();

	await queue.heartbeat();

	return Response.json({ jobs: await queue.pending() });
});
printJobRoutes.all('/print-jobs', methodNotAllowed);

/**
 * A worker prints a sample tag to check the label printer, from the Checklist screen. Like a real
 * tag, it is not queued while no station is online to print it.
 */
printJobRoutes.post('/print-jobs/test', withPermission('run:queue'), async () => {
	const queue = printQueue();

	if (!(await queue.isStationOnline())) {
		return Response.json({
			queued: false,
			reason: 'station_offline',
		} satisfies PrintJobSubmission);
	}

	await queue.enqueue(PrintQueue.testTag);

	return Response.json({ queued: true } satisfies PrintJobSubmission, { status: 202 });
});
printJobRoutes.all('/print-jobs/test', methodNotAllowed);

/**
 * An admin prints QR code cards on the label printer: the premarket's code, the session's standby
 * code, or the guests' market flyer, in one language, as many as they ask for. For admins and team
 * leaders; anyone running the queue can open the codes on a screen instead. The standby code is read
 * here and put on the job, because the station's own account may not read it.
 */
printJobRoutes.post('/print-jobs/cards', withPermission('manage:sessions'), async (context) => {
	const request = cardRequestSchema.safeParse(await jsonBody(context.req.raw));

	if (!request.success) {
		return jsonError('Please choose a card, a language, and how many to print.');
	}

	const queue = printQueue();

	if (!(await queue.isStationOnline())) {
		return Response.json({
			queued: false,
			reason: 'station_offline',
		} satisfies PrintJobSubmission);
	}

	const { kind, locale, copies } = request.data;
	const standbyCode = kind === 'standby_code' ? await currentStandbyCode() : null;

	if (kind === 'standby_code' && !standbyCode) {
		return Response.json({ queued: false, reason: 'no_session' } satisfies PrintJobSubmission);
	}

	await queue.enqueueCards(
		{ kind, locale: kind === 'premarket_code' ? 'en' : locale, standbyCode },
		copies,
	);

	return Response.json({ queued: true } satisfies PrintJobSubmission, { status: 202 });
});
printJobRoutes.all('/print-jobs/cards', methodNotAllowed);

/**
 * The print station removes a tag once it has printed it, which is when the visit's history
 * records the print. A retried removal finds the tag gone and records nothing more.
 */
printJobRoutes.delete('/print-jobs/:id', withPermission('print:name-tags'), async (context) => {
	const id = jobIdSchema.safeParse(context.req.param('id'));

	if (!id.success) {
		return jsonError('Please name a print job.');
	}

	const job = await printQueue().complete(id.data);

	if (job && PrintQueue.isGuestTag(job)) {
		await recordTag('tag_printed', job, workerActor(context));
	}

	return new Response(null, { status: 204 });
});
printJobRoutes.all('/print-jobs/:id', methodNotAllowed);

/** Whether a print station is online, so a phone can choose between it and its own dialog. */
printJobRoutes.get('/print-station', withPermission('run:queue'), async () =>
	Response.json({ online: await printQueue().isStationOnline() }),
);
printJobRoutes.all('/print-station', methodNotAllowed);

export default routeHandler(createRouter<AdminEnv>().route('/api/admin', printJobRoutes));
