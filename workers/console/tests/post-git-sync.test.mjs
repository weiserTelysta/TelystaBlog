import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { fixture } from './fixture.mjs';

const id = 'post_WEISER012345abcdef';
const path = 'src/content/weiser-posts/notes/fixture.md';
const digest = source => createHash('sha256').update(source).digest('hex');
const markdown = title => `---\nuuid: 012345abcdef\ntitle: Fixture\ndraft: false\n---\n# ${title}\n`;

test('Git sync adopts clean changes and retains diverged cloud drafts', async t => {
	let deployedHash;
	const { db, login, request } = await fixture(t, { outboundService: incoming => {
		assert.equal(incoming.headers.get('Cookie'), null);
		assert.equal(new URL(incoming.url).pathname, '/blog/WEISER012345abcdef/');
		return new Response(`<article data-telysta-post="WEISER012345abcdef" data-post-source="${deployedHash}"></article>`,
			{ headers: { 'Content-Type': 'text/html' } });
	} });
	const owner = await login('weiser@telysta.com');
	const makeArticle = (index, title, publicationRevision = null) => {
		const source = markdown(title);
		return { documentId: id, path, source, sha256: digest(source), commitSha: String(index).repeat(40), publicationRevision };
	};
	const tick = async article => {
		deployedHash = article.sha256;
		const response = await request('/__test/git-tick', 'POST', { commitSha: article.commitSha, paths: [path], articles: [article] });
		assert.equal(response.status, 204, await response.text());
	};
	const record = () => db.prepare('SELECT * FROM documents WHERE id=?1').bind(id).first();
	const state = await request(`/api/documents/${id}/publication/git`, 'GET', undefined, owner.cookie);
	assert.deepEqual(await state.json(), { conflict: null });
	const original = makeArticle(1, 'Original from Git');
	await tick(original);
	assert.equal((await record()).state, 'published');
	assert.equal((await record()).base_hash, original.sha256);
	assert.equal((await record()).revision, 1);

	const localEdit = makeArticle(2, 'Local edit');
	await tick(localEdit);
	assert.equal((await record()).source, localEdit.source);
	assert.equal((await record()).base_hash, localEdit.sha256);
	assert.equal((await record()).revision, 2);
	assert.equal((await db.prepare('SELECT source FROM document_revisions WHERE document_id=?1 AND revision=1').bind(id).first()).source, original.source);

	const cloudDraft = markdown('Cloud edit');
	await db.prepare("UPDATE documents SET source=?1,revision=3,state='draft' WHERE id=?2").bind(cloudDraft, id).run();
	const concurrent = makeArticle(3, 'Concurrent edit');
	await tick(concurrent);
	assert.equal((await record()).source, cloudDraft);
	assert.equal((await record()).base_hash, localEdit.sha256);
	const conflict = await request(`/api/documents/${id}/publication/git`, 'GET', undefined, owner.cookie);
	assert.equal((await conflict.json()).conflict.source, concurrent.source);
});

test('a released snapshot can advance the Git baseline without rewriting a later cloud draft', async t => {
	const { db, login, request } = await fixture(t);
	const owner = await login('weiser@telysta.com');
	const deployed = markdown('Released revision');
	const cloudDraft = markdown('Newer revision');
	const sourceHash = digest(deployed);
	await db.batch([
		db.prepare(`INSERT INTO documents(id,kind,title,source_path,source,owner_id,updated_at,imported_at,revision)
			VALUES(?1,'post','Newer revision',?2,?3,?4,0,0,2)`).bind(id, path, cloudDraft, owner.body.user.id),
		db.prepare(`INSERT INTO post_publication_snapshots(document_id,revision,source_path,source,source_hash,author_id,author_name,prepared_by,prepared_at)
			VALUES(?1,1,?2,?3,?4,?5,'Owner',?5,0)`).bind(id, path, deployed, sourceHash, owner.body.user.id),
	]);
	const commitSha = 'a'.repeat(40);
	const tick = await request('/__test/git-tick', 'POST', {
		commitSha, paths: [path], articles: [{ documentId: id, path, source: deployed, sha256: sourceHash, commitSha, publicationRevision: 1 }],
	});
	assert.equal(tick.status, 204, await tick.text());
	assert.deepEqual(await db.prepare('SELECT source,base_hash,revision,state FROM documents WHERE id=?1').bind(id).first(),
		{ source: cloudDraft, base_hash: sourceHash, revision: 2, state: 'draft' });
	assert.equal(await db.prepare('SELECT source FROM post_git_conflicts WHERE document_id=?1').bind(id).first(), null);
});
