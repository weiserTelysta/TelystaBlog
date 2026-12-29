/// <reference path="../worker-configuration.d.ts" />
import { WorkerEntrypoint } from 'cloudflare:workers';
import { authenticatedSession, cleanupAuth, handleAuth, nowSeconds, refreshToken, sessionView } from './auth';
import { ownerEntry } from './ownerSetup';
import { handleAvatarPublic, handleProfileAvatar } from './avatars';
import { can } from './permissions';
import { handleManagement } from './content';
import { syncGitPostBatch } from './postGitSync';
import { publicationEnabled, TURNSTILE_ORIGIN } from './publicationVerification';
import { HttpError, json } from './http';
import { handleUploads } from './uploads';
import { handleSessions } from './sessions';
import { handleHistory } from './history';
import { handleUsers } from './userAccess';
import { handleReactions } from './reactions';
import { handlePassageReactions } from './passageReactions';
import { handleComments } from './comments';
import { handleLinkExchangeInbox, submitLinkExchange } from './linkExchange';
import { LINK_EXCHANGE_RESOURCE } from '../../../shared/contracts/linkExchange';
import { DISCUSSION_AUTH_PARAM } from '../../../shared/contracts/discussionAuth';

export class AuthService extends WorkerEntrypoint<ConsoleEnv> {
	async session(cookies: string) {
		const session = await authenticatedSession(this.env, cookies, 'library');
		return {
			user: session ? { id: session.user.id } : null,
			library: can(session?.user ?? null, 'library:read'),
			restricted: can(session?.user ?? null, 'restricted:read'),
			accessExpiresAt: session?.accessExpiresAt ?? null,
		};
	}
}

const safeMethods = new Set(['GET', 'HEAD']);
const userSessions = /^\/api\/users\/[a-f0-9-]+\/sessions$/;
const documentHistory = /^\/api\/documents\/[^/]+\/revisions(?:\/|$)/;

const linkExchangePath = `/api/${LINK_EXCHANGE_RESOURCE}`;

import { readBuildImage } from './articleImages';

async function dispatchApi(request: Request, env: ConsoleEnv, ctx: ExecutionContext, url: URL) {
	const { pathname } = url;
	if (!safeMethods.has(request.method) && !request.headers.get('Origin')) {
		throw new HttpError(403, '请求缺少来源。');
	}
	if (pathname.startsWith('/api/build-images/')) {
		return readBuildImage(request, env, pathname.slice('/api/build-images/'.length));
	}
	if (pathname.startsWith('/api/avatars/')) {
		return handleAvatarPublic(request, env, url);
	}
	if (pathname.startsWith('/api/auth/')) {
		const response = await handleAuth(request, env, pathname);
		if (pathname === '/api/auth/code' && response.ok) ctx.waitUntil(cleanupAuth(env));
		return response;
	}
	if (pathname === '/api/reactions') return handleReactions(request, env, url);
	if (pathname === '/api/passage-reactions') return handlePassageReactions(request, env, url);
	if (pathname === linkExchangePath && request.method === 'POST') return submitLinkExchange(request, env);
	const session = await authenticatedSession(env, request.headers.get('Cookie'));
	const user = session?.user ?? null;
	if (pathname === '/api/comments' || pathname.startsWith('/api/comments/')) {
		return handleComments(request, env, user, url);
	}

	if (!session) throw new HttpError(401, '请先登录。', 'SESSION_REQUIRED');
	if (pathname === linkExchangePath || pathname.startsWith(linkExchangePath + '/')) {
		return handleLinkExchangeInbox(request, env, session.user, url, pathname.slice(linkExchangePath.length + 1) || undefined);
	}
	if (pathname === '/api/profile/avatar') return handleProfileAvatar(request, env, session.user);
	if (pathname.startsWith('/api/sessions') || userSessions.test(pathname)) return handleSessions(request, env, session.user, url, session.id);
	if (pathname === '/api/profile' || pathname.startsWith('/api/users')) return handleUsers(request, env, session.user, url);
	if (pathname.startsWith('/api/uploads')) return handleUploads(request, env, session.user, url);
	if (documentHistory.test(pathname)) return handleHistory(request, env, session.user, url);
	return handleManagement(request, env, session.user, url);
}

function serializeBootstrap(value: unknown): string {
	return JSON.stringify(value)
		.replaceAll('<', '\\u003c')
		.replaceAll('>', '\\u003e')
		.replaceAll('&', '\\u0026')
		.replaceAll('\u2028', '\\u2028')
		.replaceAll('\u2029', '\\u2029');
}

function errorResponse(error: unknown) {
	if (error instanceof HttpError) {
		const body = { error: error.message, code: error.code || `HTTP_${error.status}` };
		return json(error.field ? { ...body, field: error.field } : body, error.status);
	}
	console.error(JSON.stringify({ event: 'console_request_failed' }));
	return json({ error: '服务暂时不可用。' }, 503);
}

function withConsoleHeaders(response: Response, api: boolean, origin: string | null, embeddedAuth: boolean, publicAvatar: boolean, publicationDocument: boolean) {
	const headers = new Headers(response.headers);
	headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('Referrer-Policy', 'no-referrer');
	if (!publicAvatar) {
		const frameAncestors = embeddedAuth ? "'self'" : "'none'";
		const turnstileScript = publicationDocument ? ' ' + TURNSTILE_ORIGIN : '';
		const turnstileFrame = publicationDocument ? `frame-src ${TURNSTILE_ORIGIN}; ` : '';
		headers.set('Content-Security-Policy', `default-src 'self'; script-src 'self'${turnstileScript}; ${turnstileFrame}style-src 'self'; img-src 'self' data: blob: https://assets.telysta.com https://library-files.telysta.com; connect-src 'self'; frame-ancestors ${frameAncestors}; base-uri 'none'; form-action 'self'`);
		headers.set('X-Frame-Options', embeddedAuth ? 'SAMEORIGIN' : 'DENY');
		headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
		headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
		if (api || embeddedAuth) headers.set('Cache-Control', 'no-store');
	}
	if (origin) {
		headers.set('Access-Control-Allow-Origin', origin);
		headers.set('Access-Control-Allow-Credentials', 'true');
		headers.set('Vary', 'Origin, Cookie');
		headers.set('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
		headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Telysta-Reaction');
	}
	return new Response(response.body, { status: response.status, headers });
}

export default {
	async scheduled(_event, env) {
		if (String(env.PUBLISH_ENABLED) === 'true') await syncGitPostBatch(env);
	},
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);
		if (
			url.protocol !== 'https:'
			&& env.CONSOLE_ORIGIN.startsWith('https://')
			&& url.hostname !== 'localhost'
			&& url.hostname !== '127.0.0.1'
		) {
			url.protocol = 'https:';
			return new Response(null, {
				status: 308,
				headers: {
					Location: url.href,
					'Cache-Control': 'no-store',
				},
			});
		}
		const origin = request.headers.get('Origin');
		const legacyAdmin = url.pathname === env.ADMIN_PATH || url.pathname.startsWith(env.ADMIN_PATH + '/');
		if (legacyAdmin) {
			const suffix = url.pathname.slice(env.ADMIN_PATH.length) || '/';
			if (!suffix.startsWith('/api/')) {
				const target = new URL(url.href);
				target.pathname = env.BASE_PATH + (suffix.startsWith('/') ? suffix : '/' + suffix);
				return new Response(null, {
					status: 308,
					headers: {
						Location: target.href,
						'Cache-Control': 'no-store',
					},
				});
			}
		}
		const base = legacyAdmin ? env.ADMIN_PATH : env.BASE_PATH;
		if (url.pathname === base) {
			url.pathname += '/';
			return Response.redirect(url.href, 308);
		}
		if (!url.pathname.startsWith(base + '/')) return new Response('Not found', { status: 404 });

		url.pathname = url.pathname.slice(base.length);
		const api = url.pathname.startsWith('/api/');
		const isDocument = !api && (url.pathname === '/' || url.pathname === '/index.html') && safeMethods.has(request.method);
		const embeddedAuth = isDocument && url.pathname === '/'
			&& url.origin === env.SITE_ORIGIN && url.searchParams.get(DISCUSSION_AUTH_PARAM) === '1';
		const allowed: readonly string[] = [env.CONSOLE_ORIGIN, env.SITE_ORIGIN];
		const trustedOrigin = origin && allowed.includes(origin) ? origin : null;
		let response: Response;
		let publicationDocument = false;
		try {
			if (origin && !trustedOrigin) throw new HttpError(403, '请求来源无效。');
			if (request.method === 'OPTIONS') response = new Response(null, { status: origin ? 204 : 403 });
			else if (api) response = await dispatchApi(request, env, ctx, url);
			else {
				if (!safeMethods.has(request.method)) throw new HttpError(405, '方法不支持。');
				response = await env.ASSETS.fetch(new Request(url, request));
				if (isDocument && response.ok && (response.headers.get('Content-Type') || '').includes('text/html')) {
					const cookies = request.headers.get('Cookie');
					const [session, entry] = await Promise.all([
						authenticatedSession(env, cookies),
						ownerEntry(env),
					]);
					const refreshAvailable = Boolean(refreshToken(cookies)) && (!session || session.accessExpiresAt <= nowSeconds() + 60);
					const pubEnabled = publicationEnabled(env);
					publicationDocument = Boolean(session?.user?.role === 'admin' && pubEnabled);
					const bootstrap = {
						...sessionView(session?.user ?? null),
						refreshAvailable,
						entry,
						adminCsp: publicationDocument,
						needsAdminCsp: !publicationDocument && pubEnabled,
					};
					let html = await response.text();
					if (!embeddedAuth && ((bootstrap.user && !bootstrap.user.needsSetup) || (!bootstrap.user && refreshAvailable))) {
						html = html.replace('<body>', '<body data-boot="checking">');
					}
					const scriptTag = `<script id="console-bootstrap" type="application/json">${serializeBootstrap(bootstrap)}</script>`;
					html = html.includes('</body>') ? html.replace('</body>', `${scriptTag}</body>`) : `${html}${scriptTag}`;
					const headers = new Headers(response.headers);
					headers.set('Cache-Control', 'private, no-store');
					headers.set('Vary', 'Cookie');
					headers.delete('Content-Length');
					response = new Response(html, { status: response.status, headers });
				}
			}
		} catch (error) {
			response = errorResponse(error);
		}
		const publicAvatar = url.pathname.startsWith('/api/avatars/');
		return withConsoleHeaders(response, api, trustedOrigin, embeddedAuth && response.ok, publicAvatar && response.ok, publicationDocument);
	},
} satisfies ExportedHandler<ConsoleEnv>;
