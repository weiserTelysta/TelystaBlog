import { ADMIN_EMAIL, can, publicDisplayName, type User } from './permissions';
import { json } from './http';
import { avatarUrlFor } from './avatars';

export const SESSION_COOKIE = '__Secure-telysta-session';
export const SESSION_SECONDS = 90 * 24 * 60 * 60;
export const EPHEMERAL_SESSION_SECONDS = 12 * 60 * 60;
export const SESSION_ROTATE_SECONDS = 7 * 24 * 60 * 60;
export const MAX_USER_SESSIONS = 10;

export const nowSeconds = () => Math.floor(Date.now() / 1000);
export const hex = (data: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(data), byte => byte.toString(16).padStart(2, '0')).join('');
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export async function tokenHash(token: string) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))); }

export function cookie(env: ConsoleEnv, token: string, age: number | null = SESSION_SECONDS) {
	const parts = [
		`${SESSION_COOKIE}=${token}`,
		'Path=/',
		`Domain=${env.COOKIE_DOMAIN}`,
		'Secure',
		'HttpOnly',
		'SameSite=Lax',
	];
	if (age !== null) parts.push(`Max-Age=${age}`);
	return parts.join('; ');
}

export function sessionToken(headers: string | null) {
	const token = headers?.split(';').map(value => value.trim()).find(value => value.startsWith(SESSION_COOKIE + '='))?.slice(SESSION_COOKIE.length + 1);
	return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export const USER_FIELDS = 'id,email,role,status,restricted_access,display_name,username,email_verified_at,credential_version,avatar_key';

type SessionLookupRow = User & {
	session_id: string;
	session_created_at: number;
	session_last_rotated_at: number | null;
	session_persistent: number;
};

function normalizeAuthenticatedUser(row: SessionLookupRow | null): User | null {
	if (!row || row.status !== 'active' || row.email_verified_at == null) return null;
	const { session_id: _sid, session_created_at: _sc, session_last_rotated_at: _sr, session_persistent: _sp, ...user } = row;
	if (user.email === ADMIN_EMAIL) return { ...user, role: 'admin' };
	return ['viewer', 'member', 'superuser'].includes(user.role) ? user : null;
}

export async function resolveSession(env: ConsoleEnv, cookies: string | null): Promise<{ user: User | null; refreshedCookie: string | null }> {
	const token = sessionToken(cookies);
	if (!token) return { user: null, refreshedCookie: null };
	const now = nowSeconds();
	const currentHash = await tokenHash(token);
	const fields = USER_FIELDS.split(',').map(field => 'u.' + field).join(',');
	const row = await env.DB.prepare(
		`SELECT ${fields},(u.password_hash IS NOT NULL) AS has_password,
		 s.id AS session_id,s.created_at AS session_created_at,s.last_rotated_at AS session_last_rotated_at,s.persistent AS session_persistent
		 FROM sessions s JOIN users u ON u.id=s.user_id
		 WHERE s.token_hash=?1 AND s.expires_at>?2 AND s.credential_version=u.credential_version`,
	).bind(currentHash, now).first<SessionLookupRow>();
	const user = normalizeAuthenticatedUser(row);
	if (!user || !row) return { user: null, refreshedCookie: null };

	let refreshedCookie: string | null = null;
	const lastRotated = row.session_last_rotated_at ?? row.session_created_at;
	if (row.session_persistent === 1 && (now - lastRotated) >= SESSION_ROTATE_SECONDS) {
		const nextToken = randomToken();
		const nextHash = await tokenHash(nextToken);
		const rotated = await env.DB.prepare(
			'UPDATE sessions SET token_hash=?1,expires_at=?2,last_rotated_at=?3 WHERE id=?4 AND token_hash=?5',
		).bind(nextHash, now + SESSION_SECONDS, now, row.session_id, currentHash).run();
		if (rotated.meta.changes === 1) {
			refreshedCookie = cookie(env, nextToken, SESSION_SECONDS);
		}
	}
	return { user, refreshedCookie };
}

export async function sessionUser(env: ConsoleEnv, cookies: string | null): Promise<User | null> {
	const { user } = await resolveSession(env, cookies);
	return user;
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
			restrictedAccess: can(user, 'restricted:read'),
		} : null,
		restricted: can(user, 'restricted:read'),
	};
}

function ipHint(value: string) {
	return !value ? '' : value.includes(':') ? value.split(':').slice(0, 3).join(':') + '::' : value.split('.').slice(0, 3).join('.') + '.x';
}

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
	const token = randomToken(), now = nowSeconds();
	const ttl = persistent ? SESSION_SECONDS : EPHEMERAL_SESSION_SECONDS;
	const statement = env.DB.prepare(`INSERT INTO sessions(token_hash,user_id,created_at,expires_at,id,user_agent,ip_hint,credential_version,verified_at,last_rotated_at,persistent)
	 SELECT ?1,id,?3,?4,?5,?6,?7,credential_version,?9,?3,?12 FROM users
	 WHERE id=?2 AND credential_version=?8 AND status='active' AND email_verified_at IS NOT NULL AND (?10 IS NULL OR password_hash=?10)
	 AND (?11 IS NULL OR EXISTS(SELECT 1 FROM email_codes WHERE consumed_by=?11 AND email=users.email))`)
		.bind(
			await tokenHash(token),
			userId,
			now,
			now + ttl,
			crypto.randomUUID(),
			(request.headers.get('User-Agent') || '').slice(0, 240),
			ipHint(request.headers.get('CF-Connecting-IP') || '').slice(0, 64),
			version,
			verifiedAt,
			guardHash ?? null,
			proofUse ?? null,
			persistent ? 1 : 0,
		);
	return { token, statement, persistent };
}

export async function pruneUserSessions(env: ConsoleEnv, userId: string) {
	await env.DB.prepare(
		`DELETE FROM sessions WHERE user_id=?1 AND token_hash NOT IN (
		 SELECT token_hash FROM sessions WHERE user_id=?1 ORDER BY created_at DESC LIMIT ?2
		)`,
	).bind(userId, MAX_USER_SESSIONS).run();
}

export function authenticatedResponse(env: ConsoleEnv, user: User, token: string, persistent = true) {
	const response = json(sessionView(user));
	response.headers.set('Set-Cookie', cookie(env, token, persistent ? SESSION_SECONDS : null));
	return response;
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
