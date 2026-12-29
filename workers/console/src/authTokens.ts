import { ADMIN_EMAIL, avatarUrlFor, can, publicDisplayName, type User } from './permissions';
import { HttpError, json } from './http';

import {
	LIBRARY_SESSION_COOKIE, readSessionCookie, REFRESH_COOKIE, SESSION_COOKIE,
} from '../../../shared/contracts/sessionCookies';

export { SESSION_COOKIE };
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const EPHEMERAL_SESSION_SECONDS = 12 * 60 * 60;
const ACCESS_SECONDS = 15 * 60;
const REFRESH_OVERLAP_SECONDS = 10;
export const MAX_USER_SESSIONS = 10;

export const nowSeconds = () => Math.floor(Date.now() / 1000);
export const hex = (data: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(data), byte => byte.toString(16).padStart(2, '0')).join('');
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export async function tokenHash(token: string) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))); }

function cookie(name: string, token: string, age: number | null, sameSite: 'Lax' | 'Strict', domain?: string) {
	const parts = [`${name}=${token}`, 'Path=/', 'Secure', 'HttpOnly', `SameSite=${sameSite}`];
	if (domain) parts.push(`Domain=${domain}`);
	if (age !== null) parts.push(`Max-Age=${age}`);
	return parts.join('; ');
}

export const sessionToken = (headers: string | null) => readSessionCookie(headers, SESSION_COOKIE);
export const refreshToken = (headers: string | null) => readSessionCookie(headers, REFRESH_COOKIE);
const libraryToken = (headers: string | null) => readSessionCookie(headers, LIBRARY_SESSION_COOKIE);
const libraryHash = (token: string) => tokenHash(`library:${token}`);
const refreshHash = (token: string) => tokenHash(`refresh:${token}`);

export const USER_FIELDS = 'id,email,role,status,restricted_access,display_name,username,email_verified_at,credential_version,avatar_key';
const sessionUserFields = USER_FIELDS.split(',').map(field => 'u.' + field).join(',');

function normalizeAuthenticatedUser(user: User): User | null {
	if (user.status !== 'active' || user.email_verified_at == null) return null;
	if (user.email === ADMIN_EMAIL) return { ...user, role: 'admin' };
	return ['viewer', 'member', 'superuser'].includes(user.role) ? user : null;
}

export async function authenticatedSession(env: ConsoleEnv, cookies: string | null, audience: 'site' | 'library' = 'site') {
	const isSite = audience === 'site';
	const token = isSite ? sessionToken(cookies) : libraryToken(cookies);
	if (!token) return null;
	const accessHash = await (isSite ? tokenHash(token) : libraryHash(token));
	const row = await env.DB.prepare(
		`SELECT ${sessionUserFields},(u.password_hash IS NOT NULL) AS has_password,
		  s.id AS session_id,s.expires_at AS access_expires_at,s.absolute_expires_at,s.persistent
		  FROM sessions s JOIN users u ON u.id=s.user_id
		  WHERE s.${isSite ? 'token_hash' : 'library_hash'}=?1 AND s.expires_at>?2 AND s.absolute_expires_at>?2
		  AND s.credential_version=u.credential_version`,
	).bind(accessHash, nowSeconds()).first<User & {
		credential_version: number;
		session_id: string;
		access_expires_at: number;
		absolute_expires_at: number;
		persistent: number;
	}>();
	if (!row) return null;
	const { session_id, access_expires_at, absolute_expires_at, persistent, ...account } = row;
	const user = normalizeAuthenticatedUser(account);
	if (!user) return null;
	return {
		user, id: session_id, accessHash, accessExpiresAt: access_expires_at, expiresAt: absolute_expires_at,
		credentialVersion: account.credential_version, remember: persistent === 1,
	};
}

export async function sessionUser(env: ConsoleEnv, cookies: string | null, audience: 'site' | 'library' = 'site'): Promise<User | null> {
	return (await authenticatedSession(env, cookies, audience))?.user ?? null;
}

export async function cookieSessionRole(env: ConsoleEnv, cookies: string | null) {
	const active = await authenticatedSession(env, cookies);
	if (active) return { role: active.user.role, needsSetup: !active.user.username || !active.user.has_password };
	const refresh = refreshToken(cookies);
	if (!refresh) return null;
	const row = await env.DB.prepare(
		`SELECT u.email,u.role,u.status,u.username,u.email_verified_at,(u.password_hash IS NOT NULL) AS has_password
		  FROM sessions s JOIN users u ON u.id=s.user_id
		  WHERE s.refresh_hash=?1 AND s.absolute_expires_at>?2 AND s.credential_version=u.credential_version`,
	).bind(await refreshHash(refresh), nowSeconds()).first<{
		email: string;
		role: string;
		status: string;
		username: string | null;
		email_verified_at: number | null;
		has_password: number;
	}>();
	if (!row || row.status !== 'active' || row.email_verified_at == null) return null;
	const role = row.email === ADMIN_EMAIL ? 'admin' : ['viewer', 'member', 'superuser'].includes(row.role) ? row.role : null;
	if (!role) return null;
	return { role, needsSetup: !row.username || !row.has_password };
}

export function sessionView(user: User | null) {
	return {
		user: user ? {
			id: user.id,
			email: user.email,
			role: user.role,
			username: user.username || null,
			displayName: publicDisplayName(user),
			avatarUrl: avatarUrlFor(user.avatar_key),
			emailVerified: user.email_verified_at != null,
			needsSetup: !user.username || !user.has_password,
			libraryAccess: can(user, 'library:read'),
			restrictedAccess: can(user, 'restricted:read'),
		} : null,
		library: can(user, 'library:read'),
		restricted: can(user, 'restricted:read'),
	};
}

function ipHint(value: string) {
	return !value ? '' : value.includes(':') ? value.split(':').slice(0, 3).join(':') + '::' : value.split('.').slice(0, 3).join('.') + '.x';
}

type IssuedSession = {
	token: string;
	refresh: string;
	library: string;
	expiresAt: number;
	accessExpiresAt: number;
	remember: boolean;
};
const sessionCredentials = () => ({ token: randomToken(), refresh: randomToken(), library: randomToken() });

/** Build a guarded session insert for the SAME D1 transaction as a credential write. */
export async function sessionInsert(
	env: ConsoleEnv,
	request: Request,
	userId: string,
	version: number,
	verifiedAt: number | null,
	guardHash?: string,
	proofUse?: string,
	persistent = true,
) {
	const now = nowSeconds();
	const session: IssuedSession = {
		...sessionCredentials(),
		accessExpiresAt: now + ACCESS_SECONDS,
		expiresAt: now + (persistent ? SESSION_SECONDS : EPHEMERAL_SESSION_SECONDS),
		remember: persistent,
	};
	const [siteHash, nextRefreshHash, nextLibraryHash] = await Promise.all([
		tokenHash(session.token), refreshHash(session.refresh), libraryHash(session.library),
	]);
	const statement = env.DB.prepare(`INSERT INTO sessions(
		token_hash,user_id,created_at,expires_at,id,user_agent,ip_hint,credential_version,verified_at,last_rotated_at,persistent,
		absolute_expires_at,refresh_hash,library_hash)
	 SELECT ?1,id,?3,?4,?5,?6,?7,credential_version,?9,?3,?12,?13,?14,?15 FROM users
	 WHERE id=?2 AND credential_version=?8 AND status='active' AND email_verified_at IS NOT NULL AND (?10 IS NULL OR password_hash=?10)
	 AND (?11 IS NULL OR EXISTS(SELECT 1 FROM email_codes WHERE consumed_by=?11 AND email=users.email))`)
		.bind(
			siteHash, userId, now, session.accessExpiresAt, crypto.randomUUID(),
			(request.headers.get('User-Agent') || '').slice(0, 240),
			ipHint(request.headers.get('CF-Connecting-IP') || '').slice(0, 64),
			version, verifiedAt, guardHash ?? null, proofUse ?? null, persistent ? 1 : 0,
			session.expiresAt, nextRefreshHash, nextLibraryHash,
		);
	return { ...session, statement };
}

export async function pruneUserSessions(env: ConsoleEnv, userId: string) {
	await env.DB.prepare(
		`DELETE FROM sessions WHERE user_id=?1 AND (absolute_expires_at IS NULL OR absolute_expires_at<=?2 OR id NOT IN (
		 SELECT id FROM sessions WHERE user_id=?1 AND absolute_expires_at>?2 ORDER BY created_at DESC,rowid DESC LIMIT ?3
		))`,
	).bind(userId, nowSeconds(), MAX_USER_SESSIONS).run();
}

function removeLegacyCookie(env: ConsoleEnv, headers: Headers) {
	headers.append('Set-Cookie', cookie('__Secure-telysta-session', '', 0, 'Lax', env.COOKIE_DOMAIN));
}

export function authenticatedResponse(env: ConsoleEnv, user: User, session: IssuedSession) {
	const response = json(sessionView(user));
	const now = nowSeconds();
	const shortAge = session.remember ? Math.max(0, session.accessExpiresAt - now) : null;
	const longAge = session.remember ? Math.max(0, session.expiresAt - now) : null;
	response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, session.token, shortAge, 'Lax'));
	response.headers.append('Set-Cookie', cookie(REFRESH_COOKIE, session.refresh, longAge, 'Strict'));
	response.headers.append('Set-Cookie', cookie(LIBRARY_SESSION_COOKIE, session.library, shortAge, 'Strict', env.COOKIE_DOMAIN));
	removeLegacyCookie(env, response.headers);
	return response;
}

export function clearSessionCookies(env: ConsoleEnv, response: Response) {
	response.headers.append('Set-Cookie', cookie(SESSION_COOKIE, '', 0, 'Lax'));
	response.headers.append('Set-Cookie', cookie(REFRESH_COOKIE, '', 0, 'Strict'));
	response.headers.append('Set-Cookie', cookie(LIBRARY_SESSION_COOKIE, '', 0, 'Strict', env.COOKIE_DOMAIN));
	removeLegacyCookie(env, response.headers);
	return response;
}

export async function revokeCookieSession(env: ConsoleEnv, cookies: string | null) {
	const access = sessionToken(cookies), refresh = refreshToken(cookies);
	if (!access && !refresh) return;
	const [accessHash, currentRefreshHash] = await Promise.all([
		access ? tokenHash(access) : null, refresh ? refreshHash(refresh) : null,
	]);
	await env.DB.prepare(`DELETE FROM sessions WHERE token_hash=?1 OR refresh_hash=?2 OR
		id IN (SELECT session_id FROM used_session_refreshes WHERE refresh_hash=?2)`)
		.bind(accessHash, currentRefreshHash).run();
}

export async function rotateSession(env: ConsoleEnv, cookies: string | null) {
	const token = refreshToken(cookies);
	const expired = () => new HttpError(401, '请重新登录。', 'SESSION_REQUIRED');
	if (!token) throw expired();
	const previousHash = await refreshHash(token);
	const now = nowSeconds();
	const next = sessionCredentials();
	const [accessHash, nextRefreshHash, nextLibraryHash] = await Promise.all([
		tokenHash(next.token), refreshHash(next.refresh), libraryHash(next.library),
	]);

	const [rotation] = await env.DB.batch<{
		id: string;
		expires_at: number;
		absolute_expires_at: number;
		persistent: number;
	}>([
		env.DB.prepare(`UPDATE sessions
			SET token_hash=?1, refresh_hash=?2, library_hash=?3, last_rotated_at=?4, expires_at=min(?5,absolute_expires_at)
			WHERE refresh_hash=?6 AND absolute_expires_at>?4
			AND EXISTS(SELECT 1 FROM users u WHERE u.id=sessions.user_id AND u.status='active'
				AND u.email_verified_at IS NOT NULL AND u.credential_version=sessions.credential_version)
			RETURNING id,expires_at,absolute_expires_at,persistent`)
			.bind(accessHash, nextRefreshHash, nextLibraryHash, now, now + ACCESS_SECONDS, previousHash),
		env.DB.prepare(`INSERT INTO used_session_refreshes(refresh_hash,session_id,used_at)
			SELECT ?1,id,?2 FROM sessions WHERE refresh_hash=?3`)
			.bind(previousHash, now, nextRefreshHash),
	]);
	const rotated = rotation.results[0];
	if (!rotated) {
		const replay = await env.DB.prepare('SELECT used_at FROM used_session_refreshes WHERE refresh_hash=?1')
			.bind(previousHash).first<{ used_at: number }>();
		if (replay && now - replay.used_at < REFRESH_OVERLAP_SECONDS) {
			throw new HttpError(409, '登录正在另一请求续期。', 'SESSION_REFRESH_IN_PROGRESS');
		}
		if (replay) {
			await env.DB.prepare(`DELETE FROM sessions WHERE id IN (
				SELECT session_id FROM used_session_refreshes WHERE refresh_hash=?1 AND used_at<=?2
			)`).bind(previousHash, now - REFRESH_OVERLAP_SECONDS).run();
		}
		throw expired();
	}
	const session = await authenticatedSession(env, `${SESSION_COOKIE}=${next.token}`);
	if (!session || session.id !== rotated.id) throw expired();
	return authenticatedResponse(env, session.user, {
		...next, accessExpiresAt: rotated.expires_at, expiresAt: rotated.absolute_expires_at,
		remember: rotated.persistent === 1,
	});
}

export async function audit(env: ConsoleEnv, actor: string | null, action: string, target: string | null = null) {
	await env.DB.prepare('INSERT INTO audit_events(id,actor_id,action,target_id,created_at) VALUES(?1,?2,?3,?4,?5)').bind(crypto.randomUUID(), actor, action, target, nowSeconds()).run();
}

/** Conditional audit in the same transaction; failure rolls back credentials/proof too. */
export function authAudit(env: ConsoleEnv, actor: string, action: string, guard: { sessionHash?: string; passwordHash?: string }) {
	return env.DB.prepare(`INSERT INTO audit_events(id,actor_id,action,created_at)
	 SELECT ?1,id,?3,?4 FROM users WHERE id=?2
	 AND (?5 IS NULL OR password_hash=?5)
	 AND (?6 IS NULL OR EXISTS(SELECT 1 FROM sessions WHERE user_id=?2 AND token_hash=?6))`)
		.bind(crypto.randomUUID(), actor, action, nowSeconds(), guard.passwordHash ?? null, guard.sessionHash ?? null);
}
