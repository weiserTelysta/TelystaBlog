import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fixture } from './fixture.mjs';

const base = 'https://telysta.com/console';
const origin = 'https://telysta.com';

// Valid minimal PNG (1x1) & WebP (RIFF....WEBP) byte fixtures
const VALID_PNG = new Uint8Array([
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
	0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
	0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
]);
const VALID_WEBP = new Uint8Array([
	0x52, 0x49, 0x46, 0x46, 0x18, 0x00, 0x00, 0x00,
	0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
	0x0c, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9d,
]);

const mainCookie = '__Host-telysta-session';
const refreshCookie = '__Host-telysta-refresh';
const libraryCookie = '__Secure-telysta-library';
const cookieHeaders = (response) => response.headers.getSetCookie();
const header = (response, name) => cookieHeaders(response).find(value => value.startsWith(name + '='));
const cookie = (response, name) => header(response, name).split(';')[0];
const hash = (value) => createHash('sha256').update(value).digest('hex');
const token = (pair) => pair.split('=')[1];

test('保持登录有效期固定 30 天，临时会话固定 12 小时，书库和主站令牌不可通用', async (t) => {
	const { db, request, login } = await fixture(t);
	const email = 'persist@example.com';
	const { body } = await login(email);
	const signIn = (remember) => request('/api/auth/login', 'POST', {
		identifier: email, password: 'Fixture library passphrase 2026!', remember,
	});

	const persistent = await signIn(true);
	assert.equal(persistent.status, 200);
	assert.match(header(persistent, mainCookie), /Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=900$/);
	assert.match(header(persistent, refreshCookie), /Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000$/);
	assert.match(header(persistent, libraryCookie), /Path=\/; Secure; HttpOnly; SameSite=Strict; Domain=telysta.com; Max-Age=900$/);

	const ephemeral = await signIn(false);
	assert.equal(ephemeral.status, 200);
	for (const name of [mainCookie, refreshCookie, libraryCookie]) {
		assert.doesNotMatch(header(ephemeral, name), /Max-Age=/);
	}
	const absolute = await db.prepare('SELECT expires_at,absolute_expires_at,created_at FROM sessions WHERE token_hash=?1')
		.bind(hash(token(cookie(ephemeral, mainCookie)))).first();
	assert.equal(absolute.expires_at - absolute.created_at, 900);
	assert.equal(absolute.absolute_expires_at - absolute.created_at, 43200);

	const persistentMain = cookie(persistent, mainCookie);
	const persistentRefresh = cookie(persistent, refreshCookie);
	const forgedMain = mainCookie + '=' + token(cookie(persistent, libraryCookie));
	for (const invalid of [forgedMain, persistentRefresh, '__Secure-telysta-session=' + token(persistentMain)]) {
		assert.equal((await (await request('/api/auth/session', 'GET', undefined, invalid)).json()).user, null);
	}
	const devices = await (await request('/api/sessions', 'GET', undefined, persistentMain)).json();
	const device = devices.find(record => record.current);
	assert.ok(device);
	assert.equal(device.expires_at - device.created_at, 2592000);

	await db.prepare('UPDATE sessions SET expires_at=0, absolute_expires_at=?1 WHERE id=?2')
		.bind(Math.floor(Date.now() / 1000) + 180, device.id).run();
	const expired = await request('/api/auth/session', 'GET', undefined, persistentMain + '; ' + persistentRefresh);
	assert.equal(expired.headers.get('Set-Cookie'), null);
	assert.equal((await expired.json()).refreshAvailable, true);

	const [first, second] = await Promise.all([
		request('/api/auth/refresh', 'POST', undefined, persistentRefresh),
		request('/api/auth/refresh', 'POST', undefined, persistentRefresh),
	]);
	assert.deepEqual([first.status, second.status].sort(), [200, 409]);
	const [renewed, concurrent] = first.ok ? [first, second] : [second, first];
	assert.equal((await concurrent.json()).code, 'SESSION_REFRESH_IN_PROGRESS');
	assert.equal(concurrent.headers.get('Set-Cookie'), null);
	const renewedMain = cookie(renewed, mainCookie);
	assert.notEqual(renewedMain, persistentMain);
	assert.match(header(renewed, refreshCookie), /Max-Age=1[78][0-9]$/);
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, renewedMain)).json()).user.id, body.user.id);
	assert.equal((await (await request('/api/sessions', 'GET', undefined, renewedMain)).json()).find(record => record.current).id, device.id);

	const revoked = await request('/api/sessions', 'DELETE', undefined, renewedMain);
	assert.equal(revoked.status, 200);
	assert.ok((await revoked.json()).revoked >= 1);
	const revokedRefresh = await request('/api/auth/refresh', 'POST', undefined, cookie(ephemeral, refreshCookie));
	assert.equal(revokedRefresh.status, 401);
	assert.match(header(revokedRefresh, refreshCookie), /Max-Age=0$/);
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, renewedMain)).json()).user.id, body.user.id);

	await db.prepare('UPDATE used_session_refreshes SET used_at=0 WHERE session_id=?1').bind(device.id).run();
	assert.equal((await request('/api/auth/refresh', 'POST', undefined, persistentRefresh)).status, 401);
	assert.equal((await request('/api/auth/refresh', 'POST', undefined, cookie(renewed, refreshCookie))).status, 401);
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, renewedMain)).json()).user, null);
});

test('主站退出只凭长令牌仍可撤销设备，并清除会话 Cookie', async (t) => {
	const { db, request, login } = await fixture(t);
	const email = 'logout@example.com';
	await login(email);
	const loginResponse = await request('/api/auth/login', 'POST', {
		identifier: email, password: 'Fixture library passphrase 2026!',
	});
	const refresh = cookie(loginResponse, refreshCookie);

	await db.prepare('UPDATE sessions SET expires_at=0 WHERE token_hash=?1').bind(hash(token(cookie(loginResponse, mainCookie)))).run();
	const response = await request('/api/auth/logout', 'POST', undefined, refresh);
	assert.equal(response.status, 200);
	for (const name of [mainCookie, refreshCookie, libraryCookie]) assert.match(header(response, name), /Max-Age=0$/);
	assert.equal((await request('/api/auth/refresh', 'POST', undefined, refresh)).status, 401);
});

test('头像站内直传 R2：拦截 SVG/脚本/超限文件，自动覆盖并删除旧头像，严格安全头分发与每日限流', async (t) => {
	const { mf, db, request, login } = await fixture(t);
	const viewer = await login('avatar-reader@example.com');

	const putAvatar = (bytes, cookie = viewer.cookie, extraHeaders = {}) =>
		mf.dispatchFetch(base + '/api/profile/avatar', {
			method: 'PUT',
			headers: {
				Origin: origin,
				...(cookie ? { Cookie: cookie } : {}),
				'Content-Type': 'image/webp',
				'Content-Length': String(bytes.byteLength),
				...extraHeaders,
			},
			body: bytes,
		});

	// 1. Auth & Origin checks
	assert.equal((await putAvatar(VALID_PNG, null)).status, 401);
	assert.equal(
		(await mf.dispatchFetch(base + '/api/profile/avatar', {
			method: 'PUT',
			headers: { Cookie: viewer.cookie, 'Content-Length': String(VALID_PNG.byteLength) },
			body: VALID_PNG,
		})).status,
		403,
	);

	// 2. Reject SVG, HTML, fake PNG, polyglot PNG+<script>, and oversized > 2 MiB
	const svgPayload = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
	assert.equal((await putAvatar(svgPayload)).status, 415);

	const htmlPayload = new TextEncoder().encode('<!DOCTYPE html><script>alert(1)</script>');
	assert.equal((await putAvatar(htmlPayload)).status, 415);

	const polyglot = new Uint8Array([...VALID_PNG, ...new TextEncoder().encode('<script>alert(1)</script>')]);
	assert.equal((await putAvatar(polyglot)).status, 415);

	// Reject oversized streamed payload (> 2 MiB)
	const chunk = new Uint8Array(256 * 1024);
	chunk.set(VALID_PNG, 0);
	let sentChunks = 0;
	const oversizedStream = new ReadableStream({
		pull(controller) {
			if (sentChunks < 9) {
				sentChunks++;
				controller.enqueue(chunk);
			} else {
				controller.close();
			}
		},
	});
	const oversizedRes = await mf.dispatchFetch(base + '/api/profile/avatar', {
		method: 'PUT',
		duplex: 'half',
		headers: {
			Origin: origin,
			Cookie: viewer.cookie,
			'Content-Type': 'image/png',
		},
		body: oversizedStream,
	});
	assert.equal(oversizedRes.status, 413);

	// 3. Valid PNG upload succeeds and serves with strict sandbox headers
	const firstRes = await putAvatar(VALID_PNG);
	assert.equal(firstRes.status, 200);
	const firstBody = await firstRes.json();
	assert.match(firstBody.avatarUrl, /^\/console\/api\/avatars\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.png$/);

	const fetchedFirst = await mf.dispatchFetch(origin + firstBody.avatarUrl);
	assert.equal(fetchedFirst.status, 200);
	assert.equal(fetchedFirst.headers.get('Content-Type'), 'image/png');
	assert.equal(fetchedFirst.headers.get('X-Content-Type-Options'), 'nosniff');
	assert.equal(fetchedFirst.headers.get('Content-Security-Policy'), "default-src 'none'; sandbox");
	assert.match(fetchedFirst.headers.get('Cache-Control') || '', /immutable/);

	// Path traversal & arbitrary key attempts under /api/avatars/ are rejected
	assert.ok([401, 404].includes((await mf.dispatchFetch(base + '/api/avatars/%2e%2e/incoming/secret.png')).status));
	assert.equal((await mf.dispatchFetch(base + '/api/avatars/not-a-uuid/secret.png')).status, 404);
	assert.equal((await mf.dispatchFetch(base + `/api/avatars/${viewer.body.user.id}/${viewer.body.user.id}.svg`)).status, 404);

	// Session view & comments expose avatarUrl
	const session = await (await request('/api/auth/session', 'GET', undefined, viewer.cookie)).json();
	assert.equal(session.user.avatarUrl, firstBody.avatarUrl);

	// 4. Second upload overwrites and deletes previous R2 object immediately
	const secondRes = await putAvatar(VALID_WEBP);
	assert.equal(secondRes.status, 200);
	const secondBody = await secondRes.json();
	assert.match(secondBody.avatarUrl, /\.webp$/);
	assert.notEqual(secondBody.avatarUrl, firstBody.avatarUrl);

	assert.equal((await mf.dispatchFetch(origin + firstBody.avatarUrl)).status, 404);
	const fetchedSecond = await mf.dispatchFetch(origin + secondBody.avatarUrl);
	assert.equal(fetchedSecond.status, 200);
	assert.equal(fetchedSecond.headers.get('Content-Type'), 'image/webp');

	// 5. Daily rate limit (10/day) enforced on 11th upload
	const todayKey = `avatar:${viewer.body.user.id}:${Math.floor(Date.now() / 1000 / 86400)}`;
	await db.prepare('UPDATE auth_limits SET count=10 WHERE key=?1').bind(todayKey).run();
	assert.equal((await putAvatar(VALID_PNG)).status, 429);

	// 6. Delete avatar clears DB and removes R2 object
	const delRes = await request('/api/profile/avatar', 'DELETE', undefined, viewer.cookie);
	assert.equal(delRes.status, 200);
	assert.equal((await delRes.json()).avatarUrl, null);
	assert.equal((await mf.dispatchFetch(origin + secondBody.avatarUrl)).status, 404);
});
