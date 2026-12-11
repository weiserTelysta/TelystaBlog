import {
	generateAuthenticationOptions,
	generateRegistrationOptions,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
	type AuthenticationResponseJSON,
	type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { authenticatedSession, nowSeconds, tokenHash } from './authTokens';
import { identityLimit } from './credentialAuth';
import { HttpError, body, json } from './http';
import { ADMIN_EMAIL, type User } from './permissions';

type OwnerSession = NonNullable<Awaited<ReturnType<typeof authenticatedSession>>>;
type Proof = {
	id: string;
	challenge: string;
	authorizing_key: string | null;
	recovery_hash: string | null;
};
type Passkey = {
	id: string;
	label: string;
	public_key: ArrayBuffer;
	counter: number;
	transports: string;
	created_at: number;
};
type Scope = 'publish' | 'add-key' | 'remove-key' | 'register-key';

const validSession = `EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id
	WHERE s.id=?1 AND s.token_hash=?2 AND s.user_id=?3 AND s.credential_version=?4
	AND s.expires_at>?5 AND u.credential_version=?4 AND u.status='active'
	AND u.role='admin' AND u.email=?6)`;

function sessionArgs(session: OwnerSession) {
	return [session.id, session.accessHash, session.user.id, session.credentialVersion, nowSeconds(), ADMIN_EMAIL] as const;
}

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

const rp = (env: ConsoleEnv) => new URL(env.CONSOLE_ORIGIN).hostname;
const transports = (key: Passkey) => JSON.parse(key.transports) as string[];
const denied = () => new HttpError(409, '通行密钥验证已失效，请重试。', 'PASSKEY_CHALLENGE');

async function keys(env: ConsoleEnv, userId: string) {
	return (await env.DB.prepare('SELECT * FROM publication_passkeys WHERE user_id=?1 ORDER BY created_at,id')
		.bind(userId).all<Passkey>()).results;
}

async function storeProof(env: ConsoleEnv, session: OwnerSession, scope: Scope, target: string, revision: number | null,
	challenge: string, authorizingKey: string | null = null, recoveryHash: string | null = null) {
	const id = crypto.randomUUID();
	await env.DB.batch([
		env.DB.prepare('DELETE FROM publication_challenges WHERE expires_at<=?1').bind(nowSeconds()),
		env.DB.prepare(`INSERT INTO publication_challenges
			(id,user_id,session_id,credential_version,scope,target,revision,challenge,authorizing_key,recovery_hash,expires_at)
			SELECT ?7,?3,?1,?4,?8,?9,?10,?11,?12,?13,?5+180 WHERE ${validSession}`)
			.bind(...sessionArgs(session), id, scope, target, revision, challenge, authorizingKey, recoveryHash),
	]).then(([, result]) => {
		if (result.meta.changes !== 1) throw denied();
	});
	return id;
}

async function getProof(env: ConsoleEnv, session: OwnerSession, scope: Scope, target: string, revision: number | null, value: unknown) {
	if (typeof value !== 'string' || !/^[a-f0-9-]{36}$/.test(value)) throw denied();
	const proof = await env.DB.prepare(`SELECT id,challenge,authorizing_key,recovery_hash FROM publication_challenges
		WHERE id=?1 AND user_id=?2 AND session_id=?3 AND credential_version=?4 AND scope=?5 AND target=?6
		AND revision IS ?7 AND expires_at>?8 AND consumed_by IS NULL`)
		.bind(value, session.user.id, session.id, session.credentialVersion, scope, target, revision, nowSeconds()).first<Proof>();
	if (!proof) throw denied();
	return proof;
}

export async function authenticationOptions(env: ConsoleEnv, session: OwnerSession, scope: Exclude<Scope, 'register-key'>,
	target: string, revision: number | null = null) {
	await identityLimit(env, session.user.id, 'publication-options', 20);
	const registered = await keys(env, session.user.id);
	if (!registered.length) throw new HttpError(409, '请先登记发布通行密钥。', 'PASSKEY_REQUIRED');
	const options = await generateAuthenticationOptions({
		rpID: rp(env),
		allowCredentials: registered.map(key => ({ id: key.id, transports: transports(key) })),
		userVerification: 'required',
		timeout: 120_000,
	});
	return { options, challengeId: await storeProof(env, session, scope, target, revision, options.challenge) };
}

export async function verifyPublicationKey(env: ConsoleEnv, session: OwnerSession, scope: Exclude<Scope, 'register-key'>,
	target: string, revision: number | null, input: Record<string, unknown>) {
	await identityLimit(env, session.user.id, 'publication-verify', 20);
	const proof = await getProof(env, session, scope, target, revision, input.challengeId);
	const response = input.response as AuthenticationResponseJSON | undefined;
	if (typeof response?.id !== 'string' || response.id.length > 1400) throw denied();
	const key = await env.DB.prepare('SELECT * FROM publication_passkeys WHERE user_id=?1 AND id=?2')
		.bind(session.user.id, response.id).first<Passkey>();
	if (!key) throw denied();
	const result = await verifyAuthenticationResponse({
		response, expectedChallenge: proof.challenge, expectedOrigin: env.CONSOLE_ORIGIN, expectedRPID: rp(env),
		credential: { id: key.id, publicKey: new Uint8Array(key.public_key), counter: key.counter, transports: transports(key) },
		requireUserVerification: true,
	}).catch(() => { throw denied(); });
	if (!result.verified) throw denied();
	const nonce = crypto.randomUUID();
	return {
		nonce,
		keyId: key.id,
		claim: env.DB.prepare(`UPDATE publication_challenges SET consumed_by=?7
			WHERE id=?8 AND consumed_by IS NULL AND expires_at>?5 AND ${validSession}
			AND EXISTS(SELECT 1 FROM publication_passkeys WHERE id=?9 AND user_id=?3 AND counter=?10)`)
			.bind(...sessionArgs(session), nonce, proof.id, key.id, key.counter),
		updateCounter: env.DB.prepare(`UPDATE publication_passkeys SET counter=?1 WHERE id=?2 AND
			EXISTS(SELECT 1 FROM publication_challenges WHERE id=?3 AND consumed_by=?4)`)
			.bind(result.authenticationInfo.newCounter, key.id, proof.id, nonce),
	};
}

async function registrationOptions(env: ConsoleEnv, session: OwnerSession, label: string,
	authorizingKey: string | null, recoveryHash: string | null) {
	const registered = await keys(env, session.user.id);
	if (!recoveryHash && registered.length >= 10) throw new HttpError(422, '最多登记十把通行密钥。', 'PASSKEY_LIMIT');
	const options = await generateRegistrationOptions({
		rpName: 'Telysta', rpID: rp(env),
		userID: new Uint8Array(new TextEncoder().encode(session.user.id)),
		userName: session.user.username || 'Telysta',
		attestationType: 'none',
		authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
		excludeCredentials: registered.map(key => ({ id: key.id, transports: transports(key) })),
		supportedAlgorithmIDs: [-7, -257],
		timeout: 120_000,
	});
	return { options, challengeId: await storeProof(env, session, 'register-key', label, null,
		options.challenge, authorizingKey, recoveryHash) };
}

function keyLabel(input: unknown) {
	const label = typeof input === 'string' ? input.trim() : '';
	if (!label || label.length > 64 || /[\u0000-\u001f\u007f]/u.test(label)) {
		throw new HttpError(422, '请输入有效的设备名称。', 'PASSKEY_LABEL');
	}
	return label;
}

async function finishRegistration(env: ConsoleEnv, session: OwnerSession, input: Record<string, unknown>) {
	await identityLimit(env, session.user.id, 'publication-register', 20);
	const label = keyLabel(input.label);
	const proof = await getProof(env, session, 'register-key', label, null, input.challengeId);
	const result = await verifyRegistrationResponse({
		response: input.response as RegistrationResponseJSON,
		expectedChallenge: proof.challenge,
		expectedOrigin: env.CONSOLE_ORIGIN,
		expectedRPID: rp(env),
		requireUserVerification: true,
	}).catch(() => { throw denied(); });
	if (!result.verified || !result.registrationInfo) throw denied();
	const credential = result.registrationInfo.credential;
	const nonce = crypto.randomUUID();
	const claimed = 'EXISTS(SELECT 1 FROM publication_challenges WHERE id=?1 AND consumed_by=?2)';
	const results = await env.DB.batch([
		env.DB.prepare(`UPDATE publication_challenges SET consumed_by=?7
			WHERE id=?8 AND consumed_by IS NULL AND expires_at>?5 AND ${validSession}
			AND NOT EXISTS(SELECT 1 FROM publication_passkeys WHERE id=?9)
			AND ((authorizing_key IS NOT NULL AND EXISTS(
				SELECT 1 FROM publication_passkeys WHERE id=authorizing_key AND user_id=?3)
				AND (SELECT count(*) FROM publication_passkeys WHERE user_id=?3)<10)
				OR (recovery_hash IS NOT NULL AND EXISTS(
				SELECT 1 FROM publication_key_recovery WHERE user_id=?3 AND token_hash=recovery_hash
				AND used_at IS NULL AND expires_at>?5)))`)
			.bind(...sessionArgs(session), nonce, proof.id, credential.id),
		env.DB.prepare(`DELETE FROM publication_passkeys WHERE user_id=?3 AND ?4 IS NOT NULL AND ${claimed}`)
			.bind(proof.id, nonce, session.user.id, proof.recovery_hash),
		env.DB.prepare(`UPDATE publication_key_recovery SET used_at=?5 WHERE user_id=?3 AND token_hash=?4 AND ${claimed}`)
			.bind(proof.id, nonce, session.user.id, proof.recovery_hash, nowSeconds()),
		env.DB.prepare(`INSERT INTO publication_passkeys(id,user_id,label,public_key,counter,transports,created_at)
			SELECT ?3,?4,?5,?6,?7,?8,?9 WHERE ${claimed}`)
			.bind(proof.id, nonce, credential.id, session.user.id, label, new Uint8Array(credential.publicKey).buffer,
				credential.counter, JSON.stringify(credential.transports ?? []), nowSeconds()),
		env.DB.prepare(`INSERT INTO audit_events(id,actor_id,action,created_at)
			SELECT ?3,?4,'publication.key.register',?5 WHERE ${claimed}`)
			.bind(proof.id, nonce, crypto.randomUUID(), session.user.id, nowSeconds()),
	]);
	if (results[3].meta.changes !== 1) throw denied();
	return json({ registered: true });
}

export async function managePublicationKeys(request: Request, env: ConsoleEnv, user: User, action: string | undefined) {
	const session = await publicationOwner(request, env, user);
	if (!action && request.method === 'GET') {
		return json({ keys: (await keys(env, user.id)).map(({ id, label, created_at }) => ({ id, label, createdAt: created_at })) });
	}
	if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
	requirePublicationOrigin(request, env);
	const input = await body(request, 64_000);
	if (action === 'add-options') {
		const label = keyLabel(input.label);
		if (input.recoveryCode === undefined) return json({ ...await authenticationOptions(env, session, 'add-key', label), verifyExisting: true });
		await identityLimit(env, user.id, 'publication-recovery', 5);
		const hash = typeof input.recoveryCode === 'string' && /^[a-f0-9]{64}$/.test(input.recoveryCode)
			? await tokenHash(input.recoveryCode) : null;
		const exists = hash && await env.DB.prepare(`SELECT 1 FROM publication_key_recovery WHERE user_id=?1
			AND token_hash=?2 AND used_at IS NULL AND expires_at>?3`).bind(user.id, hash, nowSeconds()).first();
		if (!hash || !exists) throw new HttpError(403, '登记凭证无效或已过期。', 'PASSKEY_RECOVERY');
		return json(await registrationOptions(env, session, label, null, hash));
	}
	if (action === 'add-authorize') {
		const label = keyLabel(input.label);
		const verified = await verifyPublicationKey(env, session, 'add-key', label, null, input);
		const [claim] = await env.DB.batch([verified.claim, verified.updateCounter]);
		if (claim.meta.changes !== 1) throw denied();
		return json(await registrationOptions(env, session, label, verified.keyId, null));
	}
	if (action === 'register') return finishRegistration(env, session, input);
	if (action === 'remove-options' || action === 'remove') {
		const registered = await keys(env, user.id);
		const target = registered.find(key => key.id === input.id);
		if (!target) throw new HttpError(404, '通行密钥不存在。');
		if (registered.length < 2) throw new HttpError(422, '请先登记备用密钥。', 'PASSKEY_LAST_KEY');
		if (action === 'remove-options') return json(await authenticationOptions(env, session, 'remove-key', target.id));
		const verified = await verifyPublicationKey(env, session, 'remove-key', target.id, null, input);
		const [, , removed] = await env.DB.batch([
			verified.claim, verified.updateCounter,
			env.DB.prepare(`DELETE FROM publication_passkeys WHERE id=?1 AND user_id=?2
				AND (SELECT count(*) FROM publication_passkeys WHERE user_id=?2)>1
				AND EXISTS(SELECT 1 FROM publication_challenges WHERE consumed_by=?3)`)
				.bind(target.id, user.id, verified.nonce),
			env.DB.prepare(`INSERT INTO audit_events(id,actor_id,action,created_at)
				SELECT ?1,?2,'publication.key.remove',?3 WHERE changes()=1`)
				.bind(crypto.randomUUID(), user.id, nowSeconds()),
		]);
		if (!removed.meta.changes) throw denied();
		return json({ removed: true });
	}
	throw new HttpError(404, '未找到接口。');
}
