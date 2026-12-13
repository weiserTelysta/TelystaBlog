import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

test('runs the internal Worker in Workerd and preserves its D1 lease on concurrent cron ticks', async t => {
	const bundle = await build({
		stdin: {
			contents: `
				import publisher, { processPublication } from './src/index.ts';
				export default {
					fetch(request, env) {
						const path = new URL(request.url).pathname;
						if (path === '/test-tick') {
							return processPublication({ ...env, PUBLISH_ENABLED: 'true' }).then(() => new Response(null, { status: 204 }));
						}
						if (path === '/test-disabled-tick') {
							return publisher.scheduled({}, env).then(() => new Response(null, { status: 204 }));
						}
						return publisher.fetch();
					}
				};
			`,
			loader: 'ts',
			resolveDir: process.cwd(),
		},
		bundle: true,
		write: false,
		format: 'esm',
		platform: 'browser',
		conditions: ['workerd'],
		external: ['node:*', 'cloudflare:*'],
	});
	const runtime = new Miniflare(convertV4MiniflareOptions({
		name: 'publisher-test',
		modules: true,
		script: bundle.outputFiles[0].text,
		compatibilityDate: '2026-11-14',
		compatibilityFlags: ['nodejs_compat'],
		bindings: { PUBLISH_ENABLED: 'false' },
		d1Databases: ['DB'],
		outboundService() {
			throw new Error('The publication test has no access to external services');
		},
	}));
	t.after(() => runtime.dispose());
	const db = await runtime.getD1Database('DB');
	for (const migration of ['0001_auth_content', '0002_source_baseline', '0007_post_publication_snapshots', '0012_web_publication','0015_site_display']) {
		const sql = await readFile(new URL('../../console/migrations/' + migration + '.sql', import.meta.url), 'utf8');
		await db.exec(sql.replace(/^--.*$/gm,'').replace(/\n/g, ' '));
	}
	await db.exec("INSERT INTO users(id,email,role,created_at,updated_at) VALUES('owner','weiser@telysta.com','admin',1,1)");
	const id = 'post_WEISERa00000000001';
	const laterId = 'post_WEISERa00000000002';
	for (const documentId of [id, laterId]) {
		await db.batch([
			db.prepare("INSERT INTO documents(id,kind,title,source,access,updated_at,imported_at) VALUES(?1,'post','fixture','fixture','protected',1,1)").bind(documentId),
			db.prepare(`
				INSERT INTO post_publication_snapshots(document_id,revision,source_path,source,source_hash,author_id,author_name,prepared_by,prepared_at)
				VALUES(?1,1,'fixture','fixture','fixture','owner','owner','owner',1)
			`).bind(documentId),
			db.prepare("INSERT INTO post_publication_jobs(document_id,revision,state,updated_at) VALUES(?1,1,'queued',1)").bind(documentId),
		]);
	}
	const base = 'https://publisher.test';
	const state = (documentId: string) =>
		db.prepare('SELECT state,error_code FROM post_publication_jobs WHERE document_id=?1').bind(documentId).first();

	assert.equal((await runtime.dispatchFetch(base + '/')).status, 404);
	assert.equal((await runtime.dispatchFetch(base + '/test-disabled-tick')).status, 204);
	assert.deepEqual(await state(id), { state: 'queued', error_code: null });

	await db.prepare("UPDATE post_publication_jobs SET lease_until=?1, lease_token='owned' WHERE document_id=?2")
		.bind(Math.floor(Date.now() / 1000) + 120, id).run();
	assert.equal((await runtime.dispatchFetch(base + '/test-tick')).status, 204);
	assert.deepEqual(await state(laterId), { state: 'queued', error_code: null });

	await db.prepare('UPDATE post_publication_jobs SET lease_until=0 WHERE document_id=?1').bind(id).run();
	assert.equal((await runtime.dispatchFetch(base + '/test-tick')).status, 204);
	assert.deepEqual(await state(id), { state: 'conflict', error_code: 'POST_ACCESS_CHANGED' });
	assert.deepEqual(await state(laterId), { state: 'queued', error_code: null });
});

test('GitHub installation and repository requests work in Workerd and reject redirects', async t => {
	const { privateKey } = generateKeyPairSync('rsa', {
		modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
		publicKeyEncoding: { type: 'spki', format: 'pem' },
	});
	const bundle = await build({
		stdin: {
			contents: `
				import { GitHub } from './src/github.ts';
				export default { async fetch(_request, env) {
					const read = await new GitHub(env).mainCommit();
					const write = await new GitHub(env, fetch, true).mainCommit();
					return Response.json({ read, write });
				} };
			`,
			loader: 'ts',
			resolveDir: process.cwd(),
		},
		bundle: true,
		write: false,
		format: 'esm',
		platform: 'browser',
		conditions: ['workerd'],
		external: ['node:*', 'cloudflare:*'],
	});
	const sha = 'c'.repeat(40);
	let refRequests = 0;
	let followed = false;
	const runtime = new Miniflare(convertV4MiniflareOptions({
		name: 'publisher-github-test',
		modules: true,
		script: bundle.outputFiles[0].text,
		compatibilityDate: '2026-11-14',
		compatibilityFlags: ['nodejs_compat'],
		bindings: { GITHUB_APP_ID: '1', GITHUB_APP_INSTALLATION_ID: '2', GITHUB_APP_PRIVATE_KEY: privateKey },
		outboundService(request: Request) {
			const url = new URL(request.url);
			if (url.origin !== 'https://api.github.com') {
				followed = true;
				return new Response(null, { status: 404 });
			}
			if (url.pathname === '/app/installations/2/access_tokens' && request.method === 'POST') {
				return Response.json({ token: 'fixture', expires_at: new Date(Date.now() + 3600_000).toISOString() }, { status: 201 });
			}
			if (url.pathname.endsWith('/git/ref/heads/main') && request.headers.get('Authorization') === 'Bearer fixture') {
				refRequests++;
				if (refRequests > 2) return Response.redirect('https://redirect.test/path', 302);
				return Response.json({ object: { sha } });
			}
			return new Response(null, { status: 404 });
		},
	}));
	t.after(() => runtime.dispose());
	const response = await runtime.dispatchFetch('https://publisher.test/');
	assert.equal(response.status, 200, await response.clone().text());
	assert.deepEqual(await response.json(), { read: sha, write: sha });
	const redirected = await runtime.dispatchFetch('https://publisher.test/');
	assert.equal(redirected.status, 500);
	assert.match(await redirected.text(), /GITHUB_REQUEST_FAILED/);
	assert.equal(followed, false);
});
