import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import test from 'node:test';
import { createAppJwt, GitHub, REPOSITORY, type CheckRun, type PullRequest } from '../src/github';
import { advancePublication, type Job } from '../src/publication';
import { AUTHORS_PATH, isArticlePath, readArticle, sourceHash, validateSnapshot, type Snapshot } from '../src/snapshot';

const main = 'a'.repeat(40);
const branchCommit = 'b'.repeat(40);
const testMerge = 'c'.repeat(40);
const mergedCommit = 'd'.repeat(40);
const configured = 'e'.repeat(40);
const documentId = 'post_WEISER0abc123def45';
const articlePath = 'src/content/weiser-posts/notes/中文 notes.md';
const branch = 'codex/publish/WEISER0abc123def45/r3';
const article = '---\nuuid: 0abc123def45\ndraft: false\n---\n\n# 文章\n';

const snapshotFor = (source = article): Snapshot => ({
	document_id: documentId,
	revision: 3,
	source_path: articlePath,
	source,
	base_hash: null,
	source_hash: sourceHash(source),
	author_name: '站主',
	author_username: 'weiser',
});
const queued: Job = {
	document_id: documentId, revision: 3, state: 'queued', attempts: 0, next_attempt_at: 0,
	lease_until: 0, lease_token: 'test', branch: null, pr_number: null, commit_sha: null,
	merged_sha: null, error_code: null, updated_at: 0,
};

function fixture(settings?:string, assetPath?:string) {
	const branch = settings?'codex/publish/DISPLAY/r3':'codex/publish/WEISER0abc123def45/r3';
	const snapshot = snapshotFor();
	const changes = settings ? [{filename:'data/site-display.json',status:'modified'}] : [{ filename: articlePath, status: 'added' }, { filename: AUTHORS_PATH, status: 'modified' }];
	if (assetPath) changes.push({filename:assetPath,status:'added'});
	let head: string | null = null;
	let pull: PullRequest | null = null;
	let files: Record<string, string> = {};
	const log: string[] = [];
	const runs = new Map<string, CheckRun[]>();
	const github = {
		requireProtectedMain: async () => {},
		findArticle: async (): Promise<{path:string;source:string} | null> => null,
		mainCommit: async () => main,
		branchHead: async () => head,
		findPull: async () => pull,
		pull: async () => pull!,
		file: async (sha: string, path: string) => sha === branchCommit ? files[path] ?? null : settings??null,
		authors: async () => ({}),
		createBranch: async (name: string, sha: string) => {
			assert.equal(name, branch);
			assert.equal(sha, main);
			log.push('create branch');
			head = sha;
		},
		commitOnBranch: async (name: string, expected: string, _message: string, additions: Record<string, string>) => {
			assert.equal(name, branch);
			assert.equal(expected, main);
			assert.deepEqual(Object.keys(additions).sort(), settings?['data/site-display.json']:changes.map(change=>change.filename).sort());
			files = additions;
			head = branchCommit;
			log.push('commit');
			return branchCommit;
		},
		compare: async () => ({ status: 'ahead', files: changes }),
		createPull: async (name: string) => {
			assert.equal(name, branch);
			pull = {
				number: 7, state: 'open', draft: false,
				head: { ref: branch, sha: branchCommit, repo: { full_name: REPOSITORY } },
				base: { ref: 'main', sha: main, repo: { full_name: REPOSITORY } },
				merge_commit_sha: testMerge, mergeable: true, merged: false,
			};
			log.push('create pull');
			return pull;
		},
		pullFiles: async () => changes,
		checks: async (sha: string) => runs.get(sha) ?? [],
		squash: async (number: number, sha: string) => {
			assert.equal(number, 7);
			assert.equal(sha, branchCommit);
			log.push('merge');
			return mergedCommit;
		},
	};
	return { snapshot, log, git: github as unknown as GitHub, github, runs };
}

const noProduction = async () => null;
const success = (name: string, sha: string, service = 'github-actions'): CheckRun => ({
	name, head_sha: sha, status: 'completed', conclusion: 'success', app: { slug: service },
});

test('validates the exact public snapshot without rejecting examples inside fenced code', () => {
	assert.equal(readArticle(article)?.documentId, documentId);
	assert.equal(validateSnapshot(snapshotFor(article + '\n```html\n<script>demo</script>\n```\n')).revision, 3);
	assert.equal(validateSnapshot(snapshotFor(article + '\n<img src="/images/posts/example.webp" alt="例">\n')).author.name, '站主');
	assert.equal(readArticle(article.replace('draft: false', 'draft: true'))?.public, false);
	assert.throws(() => validateSnapshot(snapshotFor(article.replace('draft: false', 'draft: true'))), /INVALID_SNAPSHOT/);
	assert.throws(() => validateSnapshot(snapshotFor(article.replace('draft: false', 'access: protected'))), /INVALID_SNAPSHOT/);
	assert.throws(() => validateSnapshot({ ...snapshotFor(), source_hash: main }), /INVALID_SNAPSHOT/);
	assert.throws(() => validateSnapshot({ ...snapshotFor(), source_path: 'src/content/weiser-posts/../configs.md' }), /INVALID_SNAPSHOT/);
	assert.equal(isArticlePath('src/content/weiser-posts/.hidden.md'), false);
	assert.throws(() => validateSnapshot(snapshotFor(article + '\n<script>location.href="/"</script>\n')), /UNSAFE_MARKDOWN/);
	assert.throws(() => validateSnapshot(snapshotFor(article + '\n<img src="/foo" onerror="alert(1)">\n')), /UNSAFE_MARKDOWN/);
	assert.throws(() => validateSnapshot(snapshotFor(article + '\n[bad](javascript:alert%281%29)\n')), /UNSAFE_MARKDOWN/);
	assert.throws(() => validateSnapshot(snapshotFor(article + '\n[bad](jav&#x61;script:alert%281%29)\n')), /UNSAFE_MARKDOWN/);
});

test('limits App credentials and pins the graph commit to its branch and expected head', async () => {
	const key = generateKeyPairSync('rsa', { modulusLength: 2048 });
	const env = {
		GITHUB_APP_ID: '1234',
		GITHUB_APP_INSTALLATION_ID: '5678',
		GITHUB_APP_PRIVATE_KEY: key.privateKey.export({ type: 'pkcs1', format: 'pem' }).toString(),
	};
	const now = Math.floor(Date.now() / 1000);
	const jwt = createAppJwt(env, now);
	const [header, claims, signature] = jwt.split('.');
	assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url').toString()), { iss: '1234', iat: now - 30, exp: now + 300 });
	assert(verify('RSA-SHA256', Buffer.from(header + '.' + claims), key.publicKey, Buffer.from(signature, 'base64url')));

	let branchRules: unknown[] = [];
	const mockHttp: typeof fetch = async (input, init) => {
		const url = new URL(String(input));
		assert.equal(url.hostname, 'api.github.com');
		assert.equal(init?.redirect, 'manual');
		const payload = init?.body && JSON.parse(String(init.body));
		if (url.pathname === '/app/installations/5678/access_tokens') {
			assert.deepEqual(payload, { repository_ids: [1249343201], permissions: { contents: 'write', pull_requests: 'write', checks: 'read' } });
			return Response.json({ token: 'unit-test-token', expires_at: new Date(Date.now() + 3600_000).toISOString() }, { status: 201 });
		}
		assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer unit-test-token');
		if (url.pathname.endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: main } });
		if (url.pathname.endsWith('/rules/branches/main')) return Response.json(branchRules);
		assert.equal(url.pathname, '/graphql');
		const operation = payload.variables.input;
		assert.deepEqual(operation.branch, { repositoryNameWithOwner: REPOSITORY, branchName: branch });
		assert.equal(operation.expectedHeadOid, main);
		assert.equal(Buffer.from(operation.fileChanges.additions[0].contents, 'base64').toString(), article);
		return Response.json({ data: { createCommitOnBranch: { commit: { oid: branchCommit } } } });
	};
	const git = new GitHub(env, mockHttp, true);
	assert.equal(await git.mainCommit(), main);
	await assert.rejects(git.requireProtectedMain(), /GITHUB_BRANCH_RULES/);
	branchRules = [
		{ type: 'pull_request' },
		{ type: 'required_status_checks', parameters: { strict_required_status_checks_policy: true,
			required_status_checks: ['Publication policy', 'production'].map(context => ({ context, integration_id: 15368 })) } },
	];
	await git.requireProtectedMain();
	assert.equal(await git.commitOnBranch(branch, main, 'Publish article', { [articlePath]: article }), branchCommit);
});

test('recovers the same commit and PR after a retry', async () => {
	const { snapshot, git, log } = fixture();
	const initial = await advancePublication(git, queued, snapshot, noProduction);
	const recovered = await advancePublication(git, queued, snapshot, noProduction);
	assert.deepEqual(recovered, initial);
	assert.equal(initial.state, 'checking');
	assert.deepEqual(log, ['create branch', 'commit', 'create pull']);
});

test('stops at a changed Git baseline before starting any public branch', async () => {
	const { snapshot, git, github, log } = fixture();
	github.file = async () => article + '\nA newer local edit.\n';
	await assert.rejects(advancePublication(git, queued, snapshot, noProduction), /GIT_SOURCE_CONFLICT/);
	assert.deepEqual(log, []);
});

test('refuses to publish when an article with the same permanent ID already exists at another path', async () => {
	const { snapshot, git, github, log } = fixture();
	github.findArticle = async () => ({ path: 'src/content/weiser-posts/notes/old.md', source: article });
	await assert.rejects(advancePublication(git, queued, snapshot, noProduction), /GIT_SOURCE_CONFLICT/);
	assert.deepEqual(log, []);
});

test('refuses publication before Git writes when branch protection fails', async () => {
	const { snapshot, git, github, log } = fixture();
	github.requireProtectedMain = async () => { throw new Error('GITHUB_BRANCH_RULES'); };
	await assert.rejects(advancePublication(git, queued, snapshot, noProduction), /GITHUB_BRANCH_RULES/);
	assert.deepEqual(log, []);
});

test('pins both genuine CI checks before automatic merge', async () => {
	const { snapshot, git, log, runs } = fixture();
	const started = await advancePublication(git, queued, snapshot, noProduction);
	const checking: Job = { ...queued, ...started, state: 'checking' };
	runs.set(testMerge, [success('Publication policy', testMerge), success('production', testMerge, 'different-app')]);
	assert.equal((await advancePublication(git, checking, snapshot, noProduction)).state, 'checking');
	assert.equal(log.includes('merge'), false);
	runs.set(testMerge, [success('Publication policy', testMerge), success('production', testMerge)]);
	assert.deepEqual(await advancePublication(git, checking, snapshot, noProduction), { state: 'deploying', merged_sha: mergedCommit });
	assert.equal(log.filter(event => event === 'merge').length, 1);
});

test('uses the verified PR head when GitHub omits its test-merge SHA', async () => {
	const { snapshot, git, github, log, runs } = fixture();
	const started = await advancePublication(git, queued, snapshot, noProduction);
	const originalPull = await github.pull();
	github.pull = async () => ({ ...originalPull, merge_commit_sha: null });
	const checking: Job = { ...queued, ...started, state: 'checking' };
	runs.set(branchCommit, [success('Publication policy', branchCommit)]);
	assert.equal((await advancePublication(git, checking, snapshot, noProduction)).state, 'checking');
	assert.equal(log.includes('merge'), false);
	runs.set(branchCommit, [success('Publication policy', branchCommit), success('production', branchCommit)]);
	assert.deepEqual(await advancePublication(git, checking, snapshot, noProduction), { state: 'deploying', merged_sha: mergedCommit });
});

test('rejects an extra path when it appears in a previously approved publication PR', async () => {
	const { snapshot, git, github, log, runs } = fixture();
	const started = await advancePublication(git, queued, snapshot, noProduction);
	github.pullFiles = async () => [
		{ filename: articlePath, status: 'added' },
		{ filename: AUTHORS_PATH, status: 'modified' },
		{ filename: 'astro.config.mjs', status: 'modified' },
	];
	runs.set(testMerge, [success('Publication policy', testMerge), success('production', testMerge)]);
	await assert.rejects(advancePublication(git, { ...queued, ...started }, snapshot, noProduction), /UNEXPECTED_PUBLICATION_DIFF/);
	assert.equal(log.includes('merge'), false);
});

test('requires the current production article proof and Cloudflare check, allowing a descendant deploy', async () => {
	const { snapshot, git, runs } = fixture();
	const job: Job = { ...queued, state: 'deploying', merged_sha: mergedCommit };
	const proof = { sha: configured, source: snapshot.source_hash, revision: '3' };
	runs.set(configured, [success('Cloudflare Pages', configured, 'cloudflare-workers-and-pages')]);
	assert.deepEqual(await advancePublication(git, job, snapshot, async () => ({ ...proof, revision: '2' })), { state: 'deploying' });
	assert.deepEqual(await advancePublication(git, job, snapshot, noProduction), { state: 'deploying' });
	assert.deepEqual(await advancePublication(git, job, snapshot, async () => proof), { state: 'live' });
});

test('display publishes one canonical file, rejects drift and requires the deployed fingerprint', async()=>{
 const {displaySource,defaultDisplay,DISPLAY_ID,DISPLAY_PATH}=await import('../../../shared/contracts/siteDisplay');
 const before=displaySource(0,defaultDisplay);
 const source=displaySource(3,{...defaultDisplay,labels:{essays:'Notes'},announcements:[{title:'New',date:'2026-12-13',href:'/gallery/'}]});
 const display={...snapshotFor(source),document_id:DISPLAY_ID,source_path:DISPLAY_PATH,base_hash:sourceHash(before)};
 const {git,runs,log}=fixture(before);
 const first={...queued,document_id:DISPLAY_ID};
 await assert.rejects(advancePublication(git,first,{...display,base_hash:sourceHash('else')},noProduction),/GIT_SOURCE_CONFLICT/);
 await assert.rejects(advancePublication(git,first,{...display,source_path:'data/post-authors.json'},noProduction),/INVALID_SNAPSHOT/);
 const checking={...first,...await advancePublication(git,first,display,noProduction)};
 runs.set(testMerge,[success('Publication policy',testMerge),success('production',testMerge)]);
 const deploying={...checking,...await advancePublication(git,checking,display,noProduction)};
 assert.deepEqual(log,['create branch','commit','create pull','merge']);
 runs.set(mergedCommit,[success('Cloudflare Pages',mergedCommit,'cloudflare-workers-and-pages')]);
 const production=(source:string)=>async()=>({sha:mergedCommit,revision:'3',source});
 assert.equal((await advancePublication(git,deploying,display,production(sourceHash(before)))).state,'deploying');
 assert.equal((await advancePublication(git,deploying,display,production(sourceHash(source)))).state,'live');
});

test('one publication commit carries only the article, attribution and image list', async () => {
	const {git,github,log}=fixture(undefined,'data/blog-assets/attachments/WEISER0abc123def45.json');
	const file='a'.repeat(64)+'.webp';
	const path='data/blog-assets/attachments/WEISER0abc123def45.json';
	const source=article+'![配图](/blog_imgs/WEISER0abc123def45/'+file+')\n';
	const snapshot=snapshotFor(source);
	const initial=await advancePublication(git,queued,snapshot,noProduction);
	assert.equal(initial.state,'checking');
	assert.deepEqual(JSON.parse((await github.file(branchCommit,path))!),{images:[file]});
	assert.deepEqual(await advancePublication(git,queued,snapshot,noProduction),initial);
	assert.deepEqual(log,['create branch','commit','create pull']);
});
