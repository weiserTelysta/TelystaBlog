import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { loadArchiveEdition } from '../src/lib/archiveEdition';

test('归档导入验证固定版本与卷号，默认隐藏原件批注', async t => {
	const raw = JSON.stringify({
		schema: 1,
		source: { volume: '1', edition: '20221120', sha256: 'f'.repeat(64) },
		blocks: [{ id: 'p0001', type: 'paragraph', spans: [{ text: '<原文>' }] }],
		comments: [{ id: '1', author: null, date: null, repliesTo: null, locations: {}, blocks: [] }],
	});
	const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(raw));
	const release = { url: 'https://example.test/volume-1.json', sha256: createHash('sha256').update(raw).digest('hex') };
	assert.equal(await loadArchiveEdition('1'), undefined);
	assert.equal(fetch.mock.callCount(), 0);
	assert.equal((await loadArchiveEdition('1', release))?.comments.length, 0);
	assert.equal((await loadArchiveEdition('1', { ...release, includeSourceNotes: true }))?.comments.length, 1);
	await assert.rejects(loadArchiveEdition('2', release), /different volume/);
	await assert.rejects(loadArchiveEdition('1', { ...release, sha256: '0'.repeat(64) }), /pinned release/);
	await assert.rejects(loadArchiveEdition('1', { ...release, url: 'file:///volumes/1.json' }), /HTTPS/);
});
