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
	const entries = (await listing.json()).requests;
	assert.equal(entries.length, 1);
	assert.deepEqual({ ...entries[0], createdAt: undefined }, {
		...payload, siteUrl: 'https://example.org/', createdAt: undefined, handledAt: null,
	});
	const handled = await request(endpoint + '/' + payload.id, 'PATCH', { handled: true }, owner.cookie);
	assert.equal(handled.status, 200);
	assert.ok((await handled.json()).handledAt > 0);
	const restored = await request(endpoint + '/' + payload.id, 'PATCH', { handled: false }, owner.cookie);
	assert.deepEqual(await restored.json(), { handledAt: null });
});
