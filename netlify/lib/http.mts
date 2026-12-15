import { Hono, type Env } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';

import { INSTALL_ID_HEADER, isInstallId } from '../../src/services/install-id.js';
import { invocationLogger, withLogger, type InvocationContext } from './logging.mjs';
import { flushSentry, tracedRequest } from './sentry.mjs';

export const maxRequestBodyBytes = 32 * 1024;

/** A refusal: a sentence for a person and, when a form can point at a field, a code per field. */
export function jsonError(
	message: string,
	status = 400,
	fields?: Record<string, string>,
): Response {
	return Response.json(fields ? { error: message, fields } : { error: message }, { status });
}

export async function jsonBody(request: Request): Promise<unknown> {
	const contentType = request.headers.get('Content-Type')?.split(';', 1)[0]?.trim().toLowerCase();

	if (contentType !== 'application/json') {
		throw new HTTPException(415, {
			res: jsonError('Request body must use application/json.', 415),
		});
	}

	try {
		return await request.json();
	} catch {
		throw new HTTPException(400, {
			res: jsonError('Request body must be valid JSON.'),
		});
	}
}

export function createRouter<E extends Env = Env>() {
	const app = new Hono<E>();

	app.onError((error) => {
		if (error instanceof HTTPException) {
			return error.getResponse();
		}

		// Preserve Netlify's invocation failure reporting for unexpected service errors.
		throw error;
	});
	app.notFound(() => jsonError('Not found.', 404));

	return app;
}

export function methodNotAllowed(): Response {
	return jsonError('Method not allowed', 405);
}

/** The browser's install ID from the app's header. Anyone can send the header, so only a
 *  well-formed one is kept; see `isInstallId`. */
export function requestInstallId(request: Request): string | null {
	const sent = request.headers.get(INSTALL_ID_HEADER);

	return isInstallId(sent) ? sent : null;
}

export function routeHandler<E extends Env>(app: Hono<E>, functionName = 'api') {
	// Apply transport policy once, outside the nested feature routers. Netlify supplies HSTS.
	const boundary = createRouter();

	boundary.use('*', secureHeaders({ strictTransportSecurity: false, xFrameOptions: 'DENY' }));
	boundary.use('*', async (context, next) => {
		await next();
		// Includes credentials, personal data, exports, and authentication/validation failures.
		context.header('Cache-Control', 'no-store');
	});
	boundary.use(
		'*',
		bodyLimit({
			maxSize: maxRequestBodyBytes,
			onError: () => jsonError('Request body is too large.', 413),
		}),
	);
	boundary.all('*', (context) =>
		// Hono otherwise dispatches HEAD to GET, which can query or update market state.
		context.req.method === 'HEAD' ? methodNotAllowed() : app.fetch(context.req.raw),
	);

	// Only registered paths are logged; arbitrary URLs can contain personal data or tokens.
	const paths = new Set(app.routes.map((route) => route.path));

	return async (request: Request, invocation?: InvocationContext) => {
		const installId = requestInstallId(request);
		const { log, requestId } = invocationLogger(functionName, invocation, installId);
		const started = performance.now();
		const path = new URL(request.url).pathname;
		const fields = { method: request.method, path: paths.has(path) ? path : '[unmatched]' };

		return withLogger(log, async () => {
			log.info({ message: 'http.received', ...fields });

			try {
				return await tracedRequest(
					request,
					`${fields.method} ${fields.path}`,
					installId,
					async () => {
						const response = await boundary.fetch(request);

						response.headers.set('X-Request-Id', requestId);
						const level =
							response.status >= 500 ? 'error' : response.status >= 400 ? 'warn' : 'info';

						log[level]({
							message: 'http.completed',
							...fields,
							status: response.status,
							durationMs: performance.now() - started,
						});

						return response;
					},
				);
			} catch (err) {
				log.error({
					message: 'http.failed',
					...fields,
					status: 500,
					durationMs: performance.now() - started,
					err,
				});

				throw err;
			} finally {
				// The runtime freezes as soon as this response is written, so anything Sentry has
				// queued during the invocation has to leave now or not at all.
				await flushSentry();
			}
		});
	};
}
