import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { fixture } from './fixture.mjs';

const OWNER_PASS = 'Fixture library passphrase 2026!';
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(input) {
	const cleaned = input.toUpperCase().replace(/[\s=-]+/g, '');
	let bits = 0, value = 0;
	const out = [];
	for (const ch of cleaned) {
		const idx = BASE32.indexOf(ch);
		if (idx < 0) throw new Error('bad base32');
		value = (value << 5) | idx;
		bits += 5;
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return Buffer.from(out);
}

function totpForStep(secretBase32, step) {
	const key = decodeBase32(secretBase32);
	const buf = Buffer.alloc(8);
	buf.writeUInt32BE(Math.floor(step / 0x100000000), 0);
	buf.writeUInt32BE(step >>> 0, 4);
	const digest = createHmac('sha1', key).update(buf).digest();
	const offset = digest[digest.length - 1] & 0x0f;
	const num =
		((digest[offset] & 0x7f) << 24) |
		((digest[offset + 1] & 0xff) << 16) |
		((digest[offset + 2] & 0xff) << 8) |
		(digest[offset + 3] & 0xff);
	return String(num % 1_000_000).padStart(6, '0');
}

test('超级管理员 TOTP 2FA 完整安全闭环：加密存储、防重放、一次性恢复码、备份脱敏与普通用户隔离', async (t) => {
	const { db, request, login } = await fixture(t);
	const admin = await login('weiser@telysta.com');
	const reader = await login('reader@example.com');

	// Non-admin cannot view or configure 2FA
	assert.equal((await request('/api/auth/2fa', 'GET', undefined, reader.cookie)).status, 403);
	assert.equal((await request('/api/auth/2fa/setup', 'POST', { currentPassword: OWNER_PASS }, reader.cookie)).status, 403);

	// Initial admin status
	const initial = await (await request('/api/auth/2fa', 'GET', undefined, admin.cookie)).json();
	assert.equal(initial.enabled, false);
	assert.equal(initial.recoveryCodesRemaining, 0);

	// Setup requires valid current password
	assert.equal((await request('/api/auth/2fa/setup', 'POST', { currentPassword: 'wrong-password' }, admin.cookie)).status, 401);
	const setupRes = await request('/api/auth/2fa/setup', 'POST', { currentPassword: OWNER_PASS }, admin.cookie);
	assert.equal(setupRes.status, 200);
	const setup = await setupRes.json();
	assert.match(setup.secret, /^[A-Z2-7]{32}$/);
	assert.ok(setup.otpauthUri.startsWith('otpauth://totp/Telysta'));
	assert.ok(setup.qrSvgDataUrl.startsWith('data:image/svg+xml;base64,'));

	// Secret is encrypted at rest, never plaintext
	const storedPending = await db.prepare('SELECT secret_enc, enabled FROM user_totp WHERE user_id=?1').bind(admin.body.user.id).first();
	assert.equal(storedPending.enabled, 0);
	assert.ok(storedPending.secret_enc.startsWith('v1:'));
	assert.ok(!storedPending.secret_enc.includes(setup.secret));

	// Enable rejects wrong code and accepts valid TOTP
	assert.equal((await request('/api/auth/2fa/enable', 'POST', { code: '000000' }, admin.cookie)).status, 401);
	const currentStep = Math.floor(Date.now() / 1000 / 30);
	const enableCode = totpForStep(setup.secret, currentStep - 1);
	const enableRes = await request('/api/auth/2fa/enable', 'POST', { code: enableCode }, admin.cookie);
	assert.equal(enableRes.status, 200);
	const enabled = await enableRes.json();
	assert.equal(enabled.enabled, true);
	assert.equal(enabled.recoveryCodes.length, 8);
	assert.ok(enabled.recoveryCodes.every((c) => /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(c)));

	// Recovery codes are stored only as hashes; backup never leaks 2FA secrets or recovery codes
	const rawCodes = await db.prepare('SELECT code_hash FROM user_recovery_codes WHERE user_id=?1').bind(admin.body.user.id).all();
	assert.equal(rawCodes.results.length, 8);
	for (const row of rawCodes.results) {
		assert.ok(!enabled.recoveryCodes.includes(row.code_hash));
	}
	const backupText = await (await request('/api/export?type=all', 'GET', undefined, admin.cookie)).text();
	assert.ok(!backupText.includes(setup.secret));
	assert.ok(!backupText.includes(storedPending.secret_enc));
	assert.ok(!backupText.includes(enabled.recoveryCodes[0]));

	// Password login now requires 2FA and sets NO cookies
	const step1 = await request('/api/auth/login', 'POST', { identifier: 'weiser@telysta.com', password: OWNER_PASS });
	assert.equal(step1.status, 200);
	assert.equal(step1.headers.get('Set-Cookie'), null);
	const challenge = await step1.json();
	assert.equal(challenge.totpRequired, true);
	assert.match(challenge.challengeToken, /^[a-f0-9]{64}$/);

	// Replaying the same step used during enable must be rejected
	assert.equal((await request('/api/auth/login/totp', 'POST', { challengeToken: challenge.challengeToken, code: enableCode })).status, 401);

	// Fresh TOTP step succeeds and issues session cookie
	const freshCode = totpForStep(setup.secret, currentStep);
	const step2 = await request('/api/auth/login/totp', 'POST', { challengeToken: challenge.challengeToken, code: freshCode });
	assert.equal(step2.status, 200);
	const setCookie = step2.headers.get('Set-Cookie');
	assert.ok(setCookie && setCookie.includes('HttpOnly'));
	const authedBody = await step2.json();
	assert.equal(authedBody.user.role, 'admin');
	const sessionCheck = await (await request('/api/auth/session', 'GET', undefined, setCookie.split(';')[0])).json();
	assert.equal(sessionCheck.user?.role, 'admin');

	// Reusing the same challengeToken fails
	assert.equal((await request('/api/auth/login/totp', 'POST', { challengeToken: challenge.challengeToken, code: totpForStep(setup.secret, currentStep + 1) })).status, 401);

	// One-time recovery code works once and cannot be reused
	const login2 = await (await request('/api/auth/login', 'POST', { identifier: 'weiser@telysta.com', password: OWNER_PASS })).json();
	const recLogin = await request('/api/auth/login/totp', 'POST', { challengeToken: login2.challengeToken, code: enabled.recoveryCodes[0] });
	assert.equal(recLogin.status, 200);
	const login3 = await (await request('/api/auth/login', 'POST', { identifier: 'weiser@telysta.com', password: OWNER_PASS })).json();
	assert.equal((await request('/api/auth/login/totp', 'POST', { challengeToken: login3.challengeToken, code: enabled.recoveryCodes[0] })).status, 401);

	// Status reflects 7 remaining recovery codes
	const statusAfter = await (await request('/api/auth/2fa', 'GET', undefined, admin.cookie)).json();
	assert.equal(statusAfter.recoveryCodesRemaining, 7);

	// Disable 2FA using another recovery code + current password
	const disableRes = await request('/api/auth/2fa/disable', 'POST', { currentPassword: OWNER_PASS, code: enabled.recoveryCodes[1] }, admin.cookie);
	assert.equal(disableRes.status, 200);
	assert.equal((await disableRes.json()).enabled, false);

	// Normal password login works again without 2FA
	const normalLogin = await request('/api/auth/login', 'POST', { identifier: 'weiser@telysta.com', password: OWNER_PASS });
	assert.equal(normalLogin.status, 200);
	assert.ok(normalLogin.headers.get('Set-Cookie')?.includes('HttpOnly'));
});
