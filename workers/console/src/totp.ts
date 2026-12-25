import { renderSVG } from 'uqr';
import { HttpError, json } from './http';
import { authenticatedSession, authAudit, nowSeconds, tokenHash } from './authTokens';
import { passwordInput, verifyPassword } from './passwords';
import { identityLimit } from './credentialAuth';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TOTP_PERIOD = 30;
const TOTP_DIGITS = 6;
const RECOVERY_COUNT = 8;

const encoder = new TextEncoder();

export function base32Encode(bytes: Uint8Array): string {
	let bits = 0;
	let value = 0;
	let output = '';
	for (const byte of bytes) {
		value = (value << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) {
		output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
	}
	return output;
}

export function base32Decode(input: string): Uint8Array {
	const cleaned = input.toUpperCase().replace(/[\s=-]+/g, '');
	let bits = 0;
	let value = 0;
	const out: number[] = [];
	for (const ch of cleaned) {
		const idx = BASE32_ALPHABET.indexOf(ch);
		if (idx < 0) throw new Error('Invalid base32 character');
		value = (value << 5) | idx;
		bits += 5;
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return new Uint8Array(out);
}

function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(text: string): Uint8Array {
	const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4);
	const binary = atob(padded);
	const out = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
	return out;
}

async function deriveSecretKey(pepper: string): Promise<CryptoKey> {
	const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`telysta-totp-secret-v1:${pepper}`));
	return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptTotpSecret(rawSecret: Uint8Array, pepper: string): Promise<string> {
	const key = await deriveSecretKey(pepper);
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, rawSecret);
	return `v1:${toBase64Url(iv)}:${toBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptTotpSecret(encoded: string, pepper: string): Promise<Uint8Array> {
	const parts = encoded.split(':');
	if (parts.length !== 3 || parts[0] !== 'v1') throw new Error('Unsupported TOTP secret envelope');
	const key = await deriveSecretKey(pepper);
	const iv = fromBase64Url(parts[1]);
	const ciphertext = fromBase64Url(parts[2]);
	const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
	return new Uint8Array(plain);
}

export async function generateHotp(secretBytes: Uint8Array, counter: number): Promise<string> {
	const key = await crypto.subtle.importKey('raw', secretBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
	const buf = new ArrayBuffer(8);
	const view = new DataView(buf);
	const high = Math.floor(counter / 0x100000000);
	const low = counter >>> 0;
	view.setUint32(0, high, false);
	view.setUint32(4, low, false);
	const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
	const offset = sig[sig.length - 1] & 0x0f;
	const binary =
		((sig[offset] & 0x7f) << 24) |
		((sig[offset + 1] & 0xff) << 16) |
		((sig[offset + 2] & 0xff) << 8) |
		(sig[offset + 3] & 0xff);
	return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0');
}

function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

export async function verifyTotpCode(
	secretBytes: Uint8Array,
	code: string,
	nowSec = nowSeconds(),
	windowSteps = 1,
): Promise<number | null> {
	const normalized = code.replace(/\s+/g, '');
	if (!/^\d{6}$/.test(normalized)) return null;
	const currentStep = Math.floor(nowSec / TOTP_PERIOD);
	let matchedStep: number | null = null;
	for (let delta = -windowSteps; delta <= windowSteps; delta++) {
		const step = currentStep + delta;
		if (step < 0) continue;
		const expected = await generateHotp(secretBytes, step);
		if (timingSafeEqual(expected, normalized) && matchedStep === null) {
			matchedStep = step;
		}
	}
	return matchedStep;
}

function generateRecoveryCodes(): string[] {
	const codes: string[] = [];
	for (let i = 0; i < RECOVERY_COUNT; i++) {
		const bytes = crypto.getRandomValues(new Uint8Array(8));
		let raw = '';
		for (const b of bytes) raw += RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length];
		codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
	}
	return codes;
}

export function normalizeRecoveryCode(code: string): string {
	return code.toUpperCase().replace(/[\s-]+/g, '');
}

async function hashRecoveryCode(userId: string, normalized: string, pepper: string): Promise<string> {
	return tokenHash(`recovery:${userId}:${pepper}:${normalized}`);
}

export async function isUserTotpEnabled(env: ConsoleEnv, userId: string): Promise<boolean> {
	const row = await env.DB.prepare('SELECT enabled FROM user_totp WHERE user_id=?1 AND enabled=1')
		.bind(userId)
		.first<{ enabled: number }>();
	return Boolean(row?.enabled === 1);
}

export async function verifyAndConsumeUserSecondFactor(
	env: ConsoleEnv,
	userId: string,
	rawCode: unknown,
): Promise<{ method: 'totp' | 'recovery' } | null> {
	if (typeof rawCode !== 'string' || !rawCode.trim() || rawCode.length > 32) return null;
	const row = await env.DB.prepare('SELECT secret_enc,last_step FROM user_totp WHERE user_id=?1 AND enabled=1')
		.bind(userId)
		.first<{ secret_enc: string; last_step: number }>();
	if (!row) return null;

	const trimmed = rawCode.trim();
	const digitsOnly = trimmed.replace(/\s+/g, '');
	if (/^\d{6}$/.test(digitsOnly)) {
		const secretBytes = await decryptTotpSecret(row.secret_enc, env.AUTH_PEPPER);
		const step = await verifyTotpCode(secretBytes, digitsOnly);
		if (step === null || step <= row.last_step) return null;
		const updated = await env.DB.prepare(
			'UPDATE user_totp SET last_step=?1 WHERE user_id=?2 AND enabled=1 AND last_step<?1 RETURNING user_id',
		)
			.bind(step, userId)
			.first();
		if (!updated) return null;
		return { method: 'totp' };
	}

	const normalizedRecovery = normalizeRecoveryCode(trimmed);
	if (!/^[A-Z2-9]{8}$/.test(normalizedRecovery)) return null;
	const digest = await hashRecoveryCode(userId, normalizedRecovery, env.AUTH_PEPPER);
	const now = nowSeconds();
	const consumed = await env.DB.prepare(
		'UPDATE user_recovery_codes SET used_at=?1 WHERE user_id=?2 AND code_hash=?3 AND used_at IS NULL RETURNING id',
	)
		.bind(now, userId, digest)
		.first();
	if (!consumed) return null;
	return { method: 'recovery' };
}

function onlyFields(input: Record<string, unknown>, allowed: string[]) {
	if (Object.keys(input).some((k) => !allowed.includes(k))) {
		throw new HttpError(400, '两步验证参数无效。');
	}
}

async function requireAdminWithPassword(
	env: ConsoleEnv,
	cookies: string | null,
	currentPassword?: unknown,
): Promise<{ id: string; email: string }> {
	const session = await authenticatedSession(env, cookies);
	if (!session) throw new HttpError(401, '请先登录。', 'SESSION_REQUIRED');
	if (session.user.role !== 'admin') throw new HttpError(403, '仅超级管理员可配置两步验证。');
	if (currentPassword !== undefined) {
		const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id=?1 AND status=\'active\'')
			.bind(session.user.id)
			.first<{ password_hash: string | null }>();
		const valid = await verifyPassword(passwordInput(currentPassword, false), row?.password_hash || null, env.AUTH_PEPPER);
		if (!valid) throw new HttpError(401, '当前密码不正确。', 'CURRENT_PASSWORD_INVALID', 'currentPassword');
	}
	return { id: session.user.id, email: session.user.email };
}

async function buildRecoveryStatements(env: ConsoleEnv, userId: string, now: number) {
	const codes = generateRecoveryCodes();
	const statements: D1PreparedStatement[] = [
		env.DB.prepare('DELETE FROM user_recovery_codes WHERE user_id=?1').bind(userId),
	];
	for (const code of codes) {
		const digest = await hashRecoveryCode(userId, normalizeRecoveryCode(code), env.AUTH_PEPPER);
		statements.push(
			env.DB.prepare(
				'INSERT INTO user_recovery_codes(id,user_id,code_hash,used_at,created_at) VALUES(?1,?2,?3,NULL,?4)',
			).bind(crypto.randomUUID(), userId, digest, now),
		);
	}
	return { codes, statements };
}

export async function handleTotpManagement(
	request: Request,
	env: ConsoleEnv,
	path: string,
	input?: Record<string, unknown>,
) {
	const cookies = request.headers.get('Cookie');

	if (path === '/api/auth/2fa' && request.method === 'GET') {
		const admin = await requireAdminWithPassword(env, cookies);
		const row = await env.DB.prepare('SELECT enabled,verified_at FROM user_totp WHERE user_id=?1')
			.bind(admin.id)
			.first<{ enabled: number; verified_at: number | null }>();
		const remaining = await env.DB.prepare(
			'SELECT count(*) AS count FROM user_recovery_codes WHERE user_id=?1 AND used_at IS NULL',
		)
			.bind(admin.id)
			.first<{ count: number }>();
		return json({
			enabled: row?.enabled === 1,
			verifiedAt: row?.enabled === 1 ? row.verified_at : null,
			recoveryCodesRemaining: row?.enabled === 1 ? Number(remaining?.count || 0) : 0,
		});
	}

	if (request.method !== 'POST' || !input) throw new HttpError(405, '方法不支持。');

	if (path === '/api/auth/2fa/setup') {
		onlyFields(input, ['currentPassword']);
		const admin = await requireAdminWithPassword(env, cookies, input.currentPassword);
		if (await isUserTotpEnabled(env, admin.id)) {
			throw new HttpError(409, '两步验证已开启，如需更换密钥请先关闭。', 'TOTP_ALREADY_ENABLED');
		}
		const secretBytes = crypto.getRandomValues(new Uint8Array(20));
		const secret = base32Encode(secretBytes);
		const secretEnc = await encryptTotpSecret(secretBytes, env.AUTH_PEPPER);
		const now = nowSeconds();
		await env.DB.batch([
			env.DB.prepare(
				'INSERT INTO user_totp(user_id,secret_enc,enabled,last_step,created_at,verified_at) VALUES(?1,?2,0,-1,?3,NULL) ON CONFLICT(user_id) DO UPDATE SET secret_enc=excluded.secret_enc,enabled=0,last_step=-1,created_at=excluded.created_at,verified_at=NULL WHERE enabled=0',
			).bind(admin.id, secretEnc, now),
			authAudit(env, admin.id, 'auth.2fa.setup.started', {}),
		]);
		const label = encodeURIComponent(`Telysta:${admin.email}`);
		const otpauthUri = `otpauth://totp/${label}?secret=${secret}&issuer=Telysta&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD}`;
		const svg = renderSVG(otpauthUri, {
			border: 2,
			pixelSize: 6,
			blackColor: '#1d1916',
			whiteColor: '#fffdf9',
		});
		const qrSvgDataUrl = `data:image/svg+xml;base64,${btoa(svg)}`;
		return json({ secret, otpauthUri, qrSvgDataUrl });
	}

	if (path === '/api/auth/2fa/enable') {
		onlyFields(input, ['code']);
		const admin = await requireAdminWithPassword(env, cookies);
		await identityLimit(env, `2fa-enable:${admin.id}`, 'totp', 10);
		if (typeof input.code !== 'string') throw new HttpError(400, '请输入 6 位动态验证码。', 'TOTP_INVALID', 'code');
		const row = await env.DB.prepare('SELECT secret_enc,enabled FROM user_totp WHERE user_id=?1')
			.bind(admin.id)
			.first<{ secret_enc: string; enabled: number }>();
		if (!row) throw new HttpError(409, '请先生成两步验证二维码。', 'TOTP_SETUP_REQUIRED');
		if (row.enabled === 1) throw new HttpError(409, '两步验证已开启。', 'TOTP_ALREADY_ENABLED');
		const secretBytes = await decryptTotpSecret(row.secret_enc, env.AUTH_PEPPER);
		const step = await verifyTotpCode(secretBytes, input.code);
		if (step === null) throw new HttpError(401, '动态验证码不正确或已过期，请核对手机时间后重试。', 'TOTP_INVALID', 'code');
		const now = nowSeconds();
		const { codes, statements } = await buildRecoveryStatements(env, admin.id, now);
		const results = await env.DB.batch([
			env.DB.prepare(
				'UPDATE user_totp SET enabled=1,last_step=?1,verified_at=?2 WHERE user_id=?3 AND enabled=0 RETURNING user_id',
			).bind(step, now, admin.id),
			...statements,
			authAudit(env, admin.id, 'auth.2fa.enabled', {}),
		]);
		if (!results[0].results.length) throw new HttpError(409, '两步验证状态已改变，请刷新后重试。');
		return json({ enabled: true, verifiedAt: now, recoveryCodes: codes, recoveryCodesRemaining: codes.length });
	}

	if (path === '/api/auth/2fa/recovery-codes') {
		onlyFields(input, ['currentPassword', 'code']);
		const admin = await requireAdminWithPassword(env, cookies, input.currentPassword);
		await identityLimit(env, `2fa-recovery:${admin.id}`, 'totp', 10);
		if (!(await isUserTotpEnabled(env, admin.id))) {
			throw new HttpError(409, '两步验证尚未开启。', 'TOTP_NOT_ENABLED');
		}
		const row = await env.DB.prepare('SELECT secret_enc,last_step FROM user_totp WHERE user_id=?1 AND enabled=1')
			.bind(admin.id)
			.first<{ secret_enc: string; last_step: number }>();
		if (!row || typeof input.code !== 'string') {
			throw new HttpError(401, '请输入有效的 6 位动态验证码。', 'TOTP_INVALID', 'code');
		}
		const secretBytes = await decryptTotpSecret(row.secret_enc, env.AUTH_PEPPER);
		const step = await verifyTotpCode(secretBytes, input.code);
		if (step === null || step <= row.last_step) {
			throw new HttpError(401, '动态验证码不正确或已被使用。', 'TOTP_INVALID', 'code');
		}
		const now = nowSeconds();
		const { codes, statements } = await buildRecoveryStatements(env, admin.id, now);
		const results = await env.DB.batch([
			env.DB.prepare(
				'UPDATE user_totp SET last_step=?1 WHERE user_id=?2 AND enabled=1 AND last_step<?1 RETURNING user_id',
			).bind(step, admin.id),
			...statements,
			authAudit(env, admin.id, 'auth.2fa.recovery.regenerated', {}),
		]);
		if (!results[0].results.length) throw new HttpError(401, '动态验证码不正确或已被使用。', 'TOTP_INVALID', 'code');
		return json({ recoveryCodes: codes, recoveryCodesRemaining: codes.length });
	}

	if (path === '/api/auth/2fa/disable') {
		onlyFields(input, ['currentPassword', 'code']);
		const admin = await requireAdminWithPassword(env, cookies, input.currentPassword);
		await identityLimit(env, `2fa-disable:${admin.id}`, 'totp', 10);
		if (!(await isUserTotpEnabled(env, admin.id))) {
			throw new HttpError(409, '两步验证尚未开启。', 'TOTP_NOT_ENABLED');
		}
		const verified = await verifyAndConsumeUserSecondFactor(env, admin.id, input.code);
		if (!verified) {
			throw new HttpError(401, '动态验证码或备用恢复码不正确。', 'TOTP_INVALID', 'code');
		}
		await env.DB.batch([
			env.DB.prepare('DELETE FROM user_totp WHERE user_id=?1').bind(admin.id),
			env.DB.prepare('DELETE FROM user_recovery_codes WHERE user_id=?1').bind(admin.id),
			env.DB.prepare('DELETE FROM totp_challenges WHERE user_id=?1').bind(admin.id),
			authAudit(env, admin.id, 'auth.2fa.disabled', {}),
		]);
		return json({ enabled: false, verifiedAt: null, recoveryCodesRemaining: 0 });
	}

	throw new HttpError(404, '未找到接口。');
}
