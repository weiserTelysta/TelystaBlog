import { test } from 'node:test';
import assert from 'node:assert/strict';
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

test('默认登录保持 90 天，取消保持登录则下发浏览器会话 Cookie，满 7 天自动轮换令牌并支持退出其他设备', async (t) => {
	const { db, request, login } = await fixture(t);
	const user = await login('persist@example.com');
	const password = 'Fixture library passphrase 2026!';

	// 1. Default persistent login -> 90 days Max-Age
	const persistentRes = await request('/api/auth/login', 'POST', {
		identifier: 'persist@example.com',
		password,
		remember: true,
	});
	assert.equal(persistentRes.status, 200);
	const setCookie = persistentRes.headers.get('Set-Cookie') || '';
	assert.match(setCookie, /Max-Age=7776000/);
	assert.match(setCookie, /HttpOnly/);
	assert.match(setCookie, /Secure/);
	assert.match(setCookie, /SameSite=Lax/);
	const persistentCookie = setCookie.split(';')[0];

	// 2. Non-persistent login -> no Max-Age (browser session) & ~12h server TTL
	const ephemeralRes = await request('/api/auth/login', 'POST', {
		identifier: 'persist@example.com',
		password,
		remember: false,
	});
	assert.equal(ephemeralRes.status, 200);
	const ephHeader = ephemeralRes.headers.get('Set-Cookie') || '';
	assert.ok(!ephHeader.includes('Max-Age='));
	const ephemeralCookie = ephHeader.split(';')[0];

	// 3. Sliding session + token rotation after 8 days of inactivity
	const eightDaysAgo = Math.floor(Date.now() / 1000) - 8 * 86400;
	await db.prepare('UPDATE sessions SET last_rotated_at=?1, expires_at=?2 WHERE user_id=?3 AND persistent=1')
		.bind(eightDaysAgo, eightDaysAgo + 90 * 86400, user.body.user.id)
		.run();
	const rotatedRes = await request('/api/auth/session', 'GET', undefined, persistentCookie);
	assert.equal(rotatedRes.status, 200);
	const rotatedHeader = rotatedRes.headers.get('Set-Cookie') || '';
	assert.match(rotatedHeader, /Max-Age=7776000/);
	const newCookie = rotatedHeader.split(';')[0];
	assert.notEqual(newCookie, persistentCookie);

	// Old token must immediately become invalid after rotation
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, persistentCookie)).json()).user, null);
	// New rotated token works
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, newCookie)).json()).user.id, user.body.user.id);

	// 4. Revoke all other devices keeps current session alive and kills ephemeral session
	const revokeOthers = await request('/api/sessions', 'DELETE', undefined, newCookie);
	assert.equal(revokeOthers.status, 200);
	const revokedBody = await revokeOthers.json();
	assert.ok(revokedBody.revoked >= 1);
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, ephemeralCookie)).json()).user, null);
	assert.equal((await (await request('/api/auth/session', 'GET', undefined, newCookie)).json()).user.id, user.body.user.id);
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
