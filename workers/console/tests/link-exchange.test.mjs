import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './fixture.mjs';

const endpoint = '/api/link-exchange';

test('访客可提交和重试友链申请，只有站主能查看和更新处理状态', async (t) => {
	const { request, login } = await fixture(t);
	const payload = {
		id: crypto.randomUUID(), siteName: '独立站样本', siteUrl: 'https://example.org',
		description: '一份独立站简介。', avatarUrl: 'https://example.org/avatar.png', email: 'editor@example.org',
	};
	assert.equal((await request(endpoint, 'POST', payload, undefined, { Origin: 'https://outside.example' })).status, 403);
	const invalid = await request(endpoint, 'POST', { ...payload, siteUrl: 'javascript:void(0)' });
	assert.equal(invalid.status, 400);
	assert.equal((await invalid.json()).field, 'siteUrl');
	const missingEmail = await request(endpoint, 'POST', { ...payload, id: crypto.randomUUID(), email: '' });
	assert.equal(missingEmail.status, 400);
	assert.equal((await missingEmail.json()).field, 'email');
	for (let retry = 0; retry < 2; retry++) {
		const response = await request(endpoint, 'POST', payload);
		assert.equal(response.status, 201);
		assert.deepEqual(await response.json(), { submitted: true });
	}
	assert.equal((await request(endpoint)).status, 401);
	const reader = await login('exchange-reader@example.org');
	assert.equal((await request(endpoint, 'GET', undefined, reader.cookie)).status, 403);
	assert.equal((await request(endpoint + '/' + payload.id, 'PATCH', { handled: true }, reader.cookie)).status, 403);

	const owner = await login('weiser@telysta.com');
	const listing = await request(endpoint, 'GET', undefined, owner.cookie);
	assert.equal(listing.status, 200);
	const listingBody = await listing.json();
	const entries = listingBody.requests;
	assert.equal(entries.length, 1);
	assert.equal(listingBody.total, 1);
	assert.deepEqual({ ...entries[0], createdAt: undefined }, {
		...payload, siteUrl: 'https://example.org/', createdAt: undefined, handledAt: null, decision: 'pending', decisionNote: null,
	});
	const accepted = await request(endpoint + '/' + payload.id, 'PATCH', { decision: 'accepted' }, owner.cookie);
	assert.equal(accepted.status, 200);
	const acceptedBody = await accepted.json();
	assert.equal(acceptedBody.decision, 'accepted');
	assert.ok(acceptedBody.handledAt > 0);
	const rejected = await request(endpoint + '/' + payload.id, 'PATCH', { decision: 'rejected', note: '暂不收录商业站' }, owner.cookie);
	assert.equal(rejected.status, 200);
	const rejectedBody = await rejected.json();
	assert.equal(rejectedBody.decision, 'rejected');
	assert.equal(rejectedBody.decisionNote, '暂不收录商业站');
	const filteredRejected = await (await request(endpoint + '?status=rejected', 'GET', undefined, owner.cookie)).json();
	assert.equal(filteredRejected.total, 1);
	const filteredAccepted = await (await request(endpoint + '?status=accepted', 'GET', undefined, owner.cookie)).json();
	assert.equal(filteredAccepted.total, 0);
	const restored = await request(endpoint + '/' + payload.id, 'PATCH', { decision: 'pending' }, owner.cookie);
	assert.deepEqual(await restored.json(), { decision: 'pending', decisionNote: null, handledAt: null });
});

test('友链申请蜜罐静默拦截垃圾提交且不占配额，每日全站上限生效但允许幂等重试', async (t) => {
	const { db, request } = await fixture(t);
	const basePayload = {
		siteName: '独立站样本',
		siteUrl: 'https://example.org',
		description: '一份独立站简介。',
		email: 'sample@example.org',
	};

	// Honeypot filled -> silent 201, zero rows written, zero quota spent
	const botPayload = { ...basePayload, id: crypto.randomUUID(), contact_fax_ext: 'https://spam.example' };
	const botRes = await request(endpoint, 'POST', botPayload);
	assert.equal(botRes.status, 201);
	assert.deepEqual(await botRes.json(), { submitted: true });
	assert.equal((await db.prepare('SELECT count(*) AS count FROM link_exchange_requests').first()).count, 0);
	assert.equal((await db.prepare("SELECT count(*) AS count FROM auth_limits WHERE key LIKE 'link-exchange:global:%'").first()).count, 0);

	// Legitimate submissions write rows and atomically increment quota (1 -> 2)
	const legitId = crypto.randomUUID();
	assert.equal((await request(endpoint, 'POST', { ...basePayload, id: legitId, contact_fax_ext: '' })).status, 201);
	assert.equal((await request(endpoint, 'POST', { ...basePayload, id: crypto.randomUUID(), contact_fax_ext: '' })).status, 201);
	assert.equal((await db.prepare('SELECT count(*) AS count FROM link_exchange_requests').first()).count, 2);
	const globalKey = `link-exchange:global:${Math.floor(Date.now() / 1000 / 86400)}`;
	assert.equal((await db.prepare('SELECT count FROM auth_limits WHERE key = ?1').bind(globalKey).first()).count, 2);

	// Exhaust daily global quota (50)
	await db.prepare('UPDATE auth_limits SET count = 50 WHERE key = ?1').bind(globalKey).run();

	// New submission rejected with 429
	const blocked = await request(endpoint, 'POST', { ...basePayload, id: crypto.randomUUID() });
	assert.equal(blocked.status, 429);

	// Idempotent retry of already-saved ID still succeeds cleanly
	const retried = await request(endpoint, 'POST', { ...basePayload, id: legitId });
	assert.equal(retried.status, 201);
	assert.deepEqual(await retried.json(), { submitted: true });
});
