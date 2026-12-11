import { authenticatedSession, nowSeconds } from './auth';
import { ADMIN_EMAIL, type User } from './permissions';
import { body, HttpError, json } from './http';
import { challengeError, emailRateBuckets, generateEmailCode, signEmailCode, verifyEmailCode } from './emailChallenges';
import { sendCode } from './smtp';

export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
const TURNSTILE_ACTION = 'publication';
const CODE_SECONDS = 300;
const GRANT_SECONDS = 15 * 60;

type PublicationSession = NonNullable<Awaited<ReturnType<typeof authenticatedSession>>>;

const currentOwner = `EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id
	WHERE s.id=?1 AND s.token_hash=?2 AND s.user_id=?3 AND s.credential_version=?4
	AND s.expires_at>?5 AND s.absolute_expires_at>?5 AND u.credential_version=?4
	AND u.status='active' AND u.role='admin' AND u.email=?6 AND u.email_verified_at IS NOT NULL)`;

export function requirePublicationOrigin(request: Request, env: ConsoleEnv) {
	if (request.headers.get('Origin') !== env.CONSOLE_ORIGIN) {
		throw new HttpError(403, '请求来源无效。', 'PUBLICATION_ORIGIN');
	}
}

export async function publicationOwner(request: Request, env: ConsoleEnv, user: User) {
	const session = await authenticatedSession(env, request.headers.get('Cookie'));
	if (user.email !== ADMIN_EMAIL || user.role !== 'admin' || !session || session.user.id !== user.id) {
		throw new HttpError(403, '需要有效的站主会话。', 'PUBLICATION_OWNER');
	}
	return session;
}

export function publicationEnabled(env: ConsoleEnv) {
	return String(env.PUBLISH_ENABLED) === 'true' && !!env.TURNSTILE_PUBLICATION_SITE_KEY && !!env.TURNSTILE_PUBLICATION_SECRET;
}

export function publicationSessionArgs(session: PublicationSession, now = nowSeconds()) {
	return [session.id, session.accessHash, session.user.id, session.credentialVersion, now, ADMIN_EMAIL] as const;
}

export const livePublicationGrant = `${currentOwner} AND EXISTS(
	SELECT 1 FROM publication_verifications v
	WHERE v.session_id=?1 AND v.credential_version=?4 AND v.verified_until>?5)`;

export async function publicationGrant(env: ConsoleEnv, session: PublicationSession) {
	const proof = await env.DB.prepare(`SELECT verified_until FROM publication_verifications
		WHERE session_id=?1 AND credential_version=?4 AND verified_until>?5 AND ${currentOwner}`)
		.bind(...publicationSessionArgs(session)).first<number>('verified_until');
	return proof ?? null;
}

export const verificationRequired = () => new HttpError(403, '请先完成发稿验证。', 'PUBLICATION_VERIFICATION_REQUIRED');

async function verifyTurnstile(env: ConsoleEnv, token: unknown) {
	const rejected = () => new HttpError(403, '请重新完成人机验证。', 'PUBLICATION_TURNSTILE');
	if (typeof token !== 'string' || !token || token.length > 2048) throw rejected();
	let response: Response;
	let result: { success?: boolean; hostname?: string; action?: string };
	try {
		response = await fetch(TURNSTILE_ORIGIN + '/turnstile/v0/siteverify', {
			method: 'POST',
			body: new URLSearchParams({ secret: env.TURNSTILE_PUBLICATION_SECRET, response: token }),
			signal: AbortSignal.timeout(5000),
		});
		if (!response.ok) throw new Error('Turnstile unavailable');
		result = await response.json();
	} catch {
		throw new HttpError(503, '人机验证暂时不可用，请重试。', 'PUBLICATION_TURNSTILE_UNAVAILABLE');
	}
	if (result?.success !== true || result.hostname !== new URL(env.CONSOLE_ORIGIN).hostname
		|| result.action !== TURNSTILE_ACTION) throw rejected();
}

function codeMaterial(session: PublicationSession, challenge: string, code: string) {
	return `publication:${session.id}:${challenge}:${code}`;
}

async function sendVerification(env: ConsoleEnv, session: PublicationSession, token: unknown) {
	const verifiedUntil = await publicationGrant(env, session);
	if (verifiedUntil) return json({ verifiedUntil });
	await verifyTurnstile(env, token);
	if (!env.SMTP_PASSWORD) throw new HttpError(503, '邮件服务暂未就绪。', 'PUBLICATION_EMAIL_UNAVAILABLE');
	const now = nowSeconds(), code = generateEmailCode(), challenge = crypto.randomUUID();
	const digest = await signEmailCode(env, codeMaterial(session, challenge, code));
	const buckets = emailRateBuckets(ADMIN_EMAIL, now);
	const [email, global] = buckets;
	const [reserved] = await env.DB.batch([
		env.DB.prepare(`INSERT INTO publication_verifications(session_id,credential_version,challenge_id,digest,sent_at,code_expires_at)
			SELECT ?1,?4,?7,?8,?5,?9 WHERE ${currentOwner}
			AND coalesce((SELECT count FROM auth_limits WHERE key=?10),0)<5
			AND coalesce((SELECT count FROM auth_limits WHERE key=?11),0)<200
			ON CONFLICT(session_id) DO UPDATE SET credential_version=excluded.credential_version,
				challenge_id=excluded.challenge_id,digest=excluded.digest,sent_at=excluded.sent_at,
				code_expires_at=excluded.code_expires_at,attempts=0,verified_until=0
			WHERE publication_verifications.sent_at<=?12 AND publication_verifications.verified_until<=?5`)
			.bind(...publicationSessionArgs(session, now), challenge, digest, now + CODE_SECONDS, email.key, global.key, now - 60),
		...buckets.map(({ key, expires }) => env.DB.prepare(`INSERT INTO auth_limits(key,count,expires_at)
			SELECT ?1,1,?2 WHERE EXISTS(SELECT 1 FROM publication_verifications WHERE session_id=?3 AND challenge_id=?4)
			ON CONFLICT(key) DO UPDATE SET count=count+1`).bind(key, expires, session.id, challenge)),
	]);
	if (!reserved.meta.changes) throw new HttpError(429, '发送较频繁，请稍后再试。', 'PUBLICATION_EMAIL_RATE');
	try {
		await sendCode(env, ADMIN_EMAIL, code, 'publish');
	} catch {
		await env.DB.batch([
			env.DB.prepare('DELETE FROM publication_verifications WHERE session_id=?1 AND challenge_id=?2 AND digest IS NOT NULL')
				.bind(session.id, challenge),
			env.DB.prepare('UPDATE auth_limits SET count=max(0,count-1) WHERE key IN (?1,?2) AND changes()=1')
				.bind(email.key, global.key),
		]);
		throw new HttpError(503, '验证码暂时无法发送，请稍后重试。', 'PUBLICATION_EMAIL_UNAVAILABLE');
	}
	return json({ retryAfter: 60, expiresIn: CODE_SECONDS });
}

async function confirmVerification(env: ConsoleEnv, session: PublicationSession, code: unknown) {
	if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw challengeError();
	const challenge = await env.DB.prepare(`UPDATE publication_verifications SET attempts=attempts+1
		WHERE session_id=?1 AND credential_version=?4 AND code_expires_at>?5 AND digest IS NOT NULL
		AND attempts<5 AND ${currentOwner} RETURNING challenge_id,digest`)
		.bind(...publicationSessionArgs(session)).first<{ challenge_id: string; digest: string }>();
	if (!challenge || !await verifyEmailCode(env, challenge.digest, codeMaterial(session, challenge.challenge_id, code))) {
		throw challengeError();
	}
	const now = nowSeconds(), verifiedUntil = now + GRANT_SECONDS;
	const [verified] = await env.DB.batch([
		env.DB.prepare(`UPDATE publication_verifications SET digest=NULL,verified_until=?8
			WHERE session_id=?1 AND credential_version=?4 AND challenge_id=?7 AND code_expires_at>?5
			AND digest IS NOT NULL AND ${currentOwner}`)
			.bind(...publicationSessionArgs(session, now), challenge.challenge_id, verifiedUntil),
		env.DB.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,created_at)
			SELECT ?1,?2,'publication.verify',?3,?4 WHERE changes()=1`)
			.bind(crypto.randomUUID(), session.user.id, session.id, now),
	]);
	if (!verified.meta.changes) throw challengeError();
	return json({ verifiedUntil });
}

export async function managePublicationVerification(request: Request, env: ConsoleEnv, user: User, action: string) {
	if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
	requirePublicationOrigin(request, env);
	const session = await publicationOwner(request, env, user);
	if (!publicationEnabled(env)) throw new HttpError(503, '网页发布暂未开启。', 'PUBLICATION_PAUSED');
	const input = await body(request, 4096);
	return action === 'send' ? sendVerification(env, session, input.token) : confirmVerification(env, session, input.code);
}
