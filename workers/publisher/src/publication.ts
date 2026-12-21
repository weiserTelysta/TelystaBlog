import { articleImages, manifestPath, manifestText } from '../../../shared/contracts/articleImages';
import { DISPLAY_ID, DISPLAY_PATH, displaySource, parseDisplay } from '../../../shared/contracts/siteDisplay';
import { REPOSITORY, REQUIRED_PUBLICATION_CHECKS, type ChangedFile, type CheckRun, type GitHub, type PullRequest } from './github';
import {
	AUTHORS_PATH, COMMIT_SHA, SITE_ORIGIN, PublicationError, readArticle, sourceHash, validateSnapshot, withAuthor,
	type AuthorEntry, type Snapshot,
} from './snapshot';
import { normalizePublicationSource } from '../../../shared/contracts/postPublicationSource';

export type JobState = 'queued' | 'checking' | 'deploying' | 'live' | 'conflict' | 'failed';
export type Job = {
	document_id: string;
	revision: number;
	state: JobState;
	attempts: number;
	next_attempt_at: number;
	lease_until: number;
	lease_token: string;
	branch: string | null;
	pr_number: number | null;
	commit_sha: string | null;
	merged_sha: string | null;
	error_code: string | null;
	updated_at: number;
};
type Advance = { state: JobState; branch?: string; pr_number?: number; commit_sha?: string; merged_sha?: string };
type Proof = { sha: string; source: string; revision: string };
export type ReadProduction = (id: string) => Promise<Proof | null>;

function publicationBranch(snapshot: Snapshot) {
	return 'codex/publish/' + snapshot.document_id.slice('post_'.length) + '/r' + snapshot.revision;
}

function ensurePull(pull: PullRequest, branch: string, sha: string) {
	if (pull.head.ref !== branch || pull.head.sha !== sha || pull.head.repo?.full_name !== REPOSITORY
		|| pull.base.repo.full_name !== REPOSITORY || pull.base.ref !== 'main' || pull.draft
		|| !Number.isSafeInteger(pull.number) || pull.number < 1) {
		throw new PublicationError('PULL_REQUEST_CHANGED', 'conflict');
	}
	if (pull.state !== 'open' && !pull.merged) throw new PublicationError('PULL_REQUEST_CLOSED', 'conflict');
}

function ensureChanges(files: ChangedFile[], snapshot: Snapshot) {
	if (snapshot.document_id === DISPLAY_ID) {
		if (files.length !== 1 || files[0].filename !== DISPLAY_PATH || files[0].previous_filename || files[0].status !== 'modified')
			throw new PublicationError('UNEXPECTED_PUBLICATION_DIFF','conflict');
		return;
	}
	const allowed = new Set([snapshot.source_path, AUTHORS_PATH, manifestPath(snapshot.document_id.slice(5))]);
	if (!files.some(file => file.filename === AUTHORS_PATH && file.status === 'modified') ||
		files.some(file => !allowed.delete(file.filename) || file.previous_filename || !['added', 'modified'].includes(file.status)) ||
		(snapshot.base_hash !== snapshot.source_hash && allowed.has(snapshot.source_path))) {
		throw new PublicationError('UNEXPECTED_PUBLICATION_DIFF', 'conflict');
	}
}

async function expectedFiles(git: GitHub, snapshot: Snapshot, author: AuthorEntry, main: string): Promise<Record<string,string>> {
	if (snapshot.document_id === DISPLAY_ID) {
		const previous = await git.file(main, DISPLAY_PATH);
		if (!previous || sourceHash(previous) !== snapshot.base_hash) throw new PublicationError('GIT_SOURCE_CONFLICT','conflict');
		return { [DISPLAY_PATH]: snapshot.source };
	}
	const [previous, authors] = await Promise.all([git.file(main, snapshot.source_path), git.authors(main)]);
	if (previous === null ? snapshot.base_hash !== null
		: readArticle(previous)?.documentId !== snapshot.document_id || sourceHash(previous) !== snapshot.base_hash) {
		throw new PublicationError('GIT_SOURCE_CONFLICT', 'conflict');
	}
	if (previous === null && await git.findArticle(snapshot.document_id, null, main)) {
		throw new PublicationError('GIT_SOURCE_CONFLICT', 'conflict');
	}
	const id = snapshot.document_id.slice('post_'.length);
	const normalized = normalizePublicationSource(snapshot.source);
	const images = articleImages(id, normalized);
	const files: Record<string,string> = { [snapshot.source_path]: normalized, [AUTHORS_PATH]: withAuthor(authors,id,author) };
	if (images.length || (previous && articleImages(id,previous).length)) files[manifestPath(id)]=manifestText(images);
	return files;
}

async function verifyBranch(git: GitHub, head: string, main: string, files: Record<string, string>, snapshot: Snapshot) {
	const comparison = await git.compare(main, head);
	if (comparison?.status !== 'ahead' || !comparison.files) throw new PublicationError('GIT_MAIN_CHANGED', 'conflict');
	ensureChanges(comparison.files, snapshot);
	const valid = await Promise.all(Object.entries(files).map(async ([path, source]) => await git.file(head, path) === source));
	if (!valid.every(Boolean)) throw new PublicationError('BRANCH_CHANGED', 'conflict');
}

async function stage(git: GitHub, snapshot: Snapshot, author: AuthorEntry): Promise<Advance> {
	await git.requireProtectedMain();
	const branch = publicationBranch(snapshot);
	const main = await git.mainCommit();
	const previousHead = await git.branchHead(branch);
	const knownPull = await git.findPull(branch);
	const existingPull = knownPull ? await git.pull(knownPull.number) : null;
	if (existingPull?.merged) {
		ensurePull(existingPull, branch, existingPull.head.sha);
		if (!existingPull.merge_commit_sha || !COMMIT_SHA.test(existingPull.merge_commit_sha)) {
			throw new PublicationError('GITHUB_RESPONSE_INVALID', 'retry');
		}
		return { state: 'deploying', branch, pr_number: existingPull.number, commit_sha: existingPull.head.sha, merged_sha: existingPull.merge_commit_sha };
	}
	if (existingPull && (!previousHead || existingPull.state !== 'open')) throw new PublicationError('PULL_REQUEST_CLOSED', 'conflict');
	const files = await expectedFiles(git, snapshot, author, main);
	const headline = 'Publish ' + snapshot.document_id.slice('post_'.length) + ' revision ' + snapshot.revision;
	const commit = previousHead && previousHead !== main
		? previousHead : await commitSnapshot(git, branch, main, previousHead, headline, files);
	await verifyBranch(git, commit, main, files, snapshot);
	const pull = existingPull ?? await git.createPull(branch, headline);
	ensurePull(pull, branch, commit);
	return { state: 'checking', branch, pr_number: pull.number, commit_sha: commit };
}

async function commitSnapshot(git: GitHub, branch: string, main: string, previousHead: string | null, headline: string, files: Record<string, string>) {
	if (!previousHead) await git.createBranch(branch, main);
	return git.commitOnBranch(branch, main, headline, files);
}

function githubChecks(runs: CheckRun[], sha: string) {
	return runs.filter(run => run.head_sha === sha && run.app?.slug === 'github-actions' && REQUIRED_PUBLICATION_CHECKS.includes(run.name));
}

async function merge(git: GitHub, job: Job, snapshot: Snapshot, author: AuthorEntry): Promise<Advance> {
	if (!job.branch || !job.pr_number || !job.commit_sha) throw new PublicationError('INVALID_PUBLICATION_JOB');
	const pull = await git.pull(job.pr_number);
	ensurePull(pull, job.branch, job.commit_sha);
	if (pull.merged) {
		if (!pull.merge_commit_sha || !COMMIT_SHA.test(pull.merge_commit_sha)) throw new PublicationError('GITHUB_RESPONSE_INVALID', 'retry');
		return { state: 'deploying', merged_sha: pull.merge_commit_sha };
	}
	if (pull.mergeable === false) throw new PublicationError('GIT_SOURCE_CONFLICT', 'conflict');
	if (pull.mergeable !== true) return { state: 'checking' };

	const testMerge = pull.merge_commit_sha
		? githubChecks(await git.checks(pull.merge_commit_sha), pull.merge_commit_sha) : [];
	const runs = testMerge.length ? testMerge : githubChecks(await git.checks(job.commit_sha), job.commit_sha);
	if (runs.some(run => run.status === 'completed' && run.conclusion !== 'success')) throw new PublicationError('PUBLICATION_CHECK_FAILED');
	if (REQUIRED_PUBLICATION_CHECKS.some(name => !runs.some(run => run.name === name && run.status === 'completed' && run.conclusion === 'success'))) {
		return { state: 'checking' };
	}

	const main = await git.mainCommit();
	const files = await expectedFiles(git, snapshot, author, main);
	await verifyBranch(git, job.commit_sha, main, files, snapshot);
	ensureChanges(await git.pullFiles(job.pr_number), snapshot);
	await git.requireProtectedMain();
	if (await git.mainCommit() !== main) throw new PublicationError('GIT_MAIN_CHANGED', 'conflict');
	// The head SHA pins the approved diff. Required up-to-date checks on main close the final base-update race.
	return { state: 'deploying', merged_sha: await git.squash(job.pr_number, job.commit_sha) };
}

function cloudflareCheck(runs: CheckRun[], sha: string) {
	return runs.find(run => run.head_sha === sha
		&& run.app?.slug === 'cloudflare-workers-and-pages' && run.name === 'Cloudflare Pages');
}

async function verifyDeployment(git: GitHub, job: Job, snapshot: Snapshot, readProduction: ReadProduction): Promise<Advance> {
	if (!job.merged_sha) throw new PublicationError('INVALID_PUBLICATION_JOB');
	const checked = await readProduction(snapshot.document_id.slice('post_'.length));
	if (checked && checked.source === snapshot.source_hash && checked.revision === String(snapshot.revision)
		&& COMMIT_SHA.test(checked.sha)) {
		const same = checked.sha === job.merged_sha;
		const ahead = same || (await git.compare(job.merged_sha, checked.sha))?.status === 'ahead';
		if (ahead) {
			const deployed = cloudflareCheck(await git.checks(checked.sha), checked.sha);
			if (deployed?.status === 'completed' && deployed.conclusion === 'success') return { state: 'live' };
		}
	}

	const main = await git.mainCommit();
	const latest = cloudflareCheck(await git.checks(main), main);
	if (latest?.status === 'completed' && latest.conclusion === 'failure') throw new PublicationError('PAGES_BUILD_FAILED');
	if (main !== job.merged_sha && latest?.status === 'completed' && latest.conclusion === 'success') {
		if (snapshot.document_id === DISPLAY_ID) {
			if (await git.file(main, DISPLAY_PATH) !== snapshot.source) throw new PublicationError('PUBLICATION_SUPERSEDED','conflict');
			return {state:'deploying'};
		}
		const current = await git.articleByPath(snapshot.source_path, main);
		if (!current || current.sha256 !== snapshot.source_hash || current.publicationRevision !== snapshot.revision) {
			throw new PublicationError('PUBLICATION_SUPERSEDED', 'conflict');
		}
	}
	return { state: 'deploying' };
}

function validateDisplay(snapshot: Snapshot): AuthorEntry {
	try {
		const data = parseDisplay(JSON.parse(snapshot.source));
		if (data && snapshot.source_path===DISPLAY_PATH && Number.isSafeInteger(snapshot.revision) && snapshot.revision>0
			&& snapshot.source === displaySource(snapshot.revision,data) && sourceHash(snapshot.source)===snapshot.source_hash)
			return {sha256:snapshot.source_hash, revision:snapshot.revision, author:{name:'Telysta',username:null}};
	} catch { /* Invalid JSON fails closed. */ }
	throw new PublicationError('INVALID_SNAPSHOT');
}

export async function advancePublication(git: GitHub, job: Job, snapshot: Snapshot, readProduction: ReadProduction): Promise<Advance> {
	const author = snapshot.document_id === DISPLAY_ID ? validateDisplay(snapshot) : validateSnapshot(snapshot);
	if (job.state === 'queued') return stage(git, snapshot, author);
	if (job.state === 'checking') return merge(git, job, snapshot, author);
	if (job.state === 'deploying') return verifyDeployment(git, job, snapshot, readProduction);
	throw new PublicationError('INVALID_PUBLICATION_JOB');
}

export async function fetchProduction(id: string): Promise<Proof | null> {
	const display = id === DISPLAY_ID.slice(5);
	if (!display && !/^WEISER[a-f0-9]{12}$/.test(id)) throw new PublicationError('INVALID_POST_ID');
	const url = new URL(display ? '/prologue/' : '/blog/' + id + '/', SITE_ORIGIN);
	url.searchParams.set('publication-check', crypto.randomUUID());
	let response: Response;
	try {
		response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'Cache-Control': 'no-cache' } });
	} catch {
		throw new PublicationError('PRODUCTION_UNAVAILABLE', 'retry');
	}
	if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) {
		await response.body?.cancel();
		if (response.status >= 500 || response.status === 429) throw new PublicationError('PRODUCTION_UNAVAILABLE', 'retry');
		return null;
	}
	let sha = '';
	let source = '';
	let revision = '';
	const inspected = new HTMLRewriter()
		.on('meta[name="telysta-commit"]', { element(element) { sha = element.getAttribute('content') ?? ''; } })
		.on(display ? '.prologue-page[data-display-hash]' : 'article.article-page__inner[data-telysta-post="' + id + '"]', {
			element(element) {
				source = element.getAttribute(display ? 'data-display-hash' : 'data-post-source') ?? '';
				revision = element.getAttribute(display ? 'data-display-revision' : 'data-post-revision') ?? '';
			},
		})
		.transform(response);
	await inspected.body?.pipeTo(new WritableStream());
	return sha && source && revision ? { sha, source, revision } : null;
}
