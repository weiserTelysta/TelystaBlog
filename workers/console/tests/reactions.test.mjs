import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './fixture.mjs';

test('匿名计数在重复、并发、取消和另一读者的操作间保持一致', async t => {
 const { db, request } = await fixture(t);
 const endpoint = '/api/reactions?kind=resource&id=quintessence';
 const token = 'd'.repeat(64);
 const first = { 'X-Telysta-Reaction': token };
 const other = { 'X-Telysta-Reaction': 'b'.repeat(64) };
 const read = async headers => (await request(endpoint, 'GET', undefined, undefined, headers)).json();
 const write = (liked, headers = first) => request(endpoint, 'PUT', { liked }, undefined, headers);

 assert.deepEqual(await read(), { count: 0, liked: false });
 const responses = await Promise.all([write(true), write(true), write(true, other)]);
 assert(responses.every(response => response.status === 200));
 assert.deepEqual(await read(first), { count: 2, liked: true });
 assert.deepEqual(await read(), { count: 2, liked: false });
 assert(!(await db.prepare('SELECT anonymous_id FROM reactions').all()).results.some(row => row.anonymous_id === token));
 const removes = await Promise.all([write(false), write(false)]);
 assert(removes.every(response => response.status === 200));
 assert.deepEqual(await read(first), { count: 1, liked: false });
 assert.deepEqual(await read(other), { count: 1, liked: true });
 assert.equal((await write(true, { ...first, Origin: 'https://example.com' })).status, 403);
 assert.equal((await write(true, {})).status, 400);
 assert.equal((await request('/api/reactions?kind=resource&id=unknown')).status, 404);
});

test('只提供公开目录中的文章、图书及画廊作品', async t => {
 const { db, request } = await fixture(t);
 for (const [kind, access] of [['post', 'public'], ['ebook', 'protected'], ['gallery', 'public']]) {
  await db.prepare("INSERT INTO documents(id,kind,title,source,access,state,base_hash,updated_at,imported_at) VALUES(?1,?2,'Sample','{}',?3,'published','hash',0,0)").bind(kind + '_one', kind, access).run();
 }
 for (const [kind, status] of [['post', 200], ['ebook', 404], ['gallery', 200]]) {
  assert.equal((await request(`/api/reactions?kind=${kind}&id=one`)).status, status);
 }
});
