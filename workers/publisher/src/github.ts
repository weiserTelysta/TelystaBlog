import { manifestPattern } from '../../../shared/contracts/articleImages';
import { DISPLAY_PATH } from '../../../shared/contracts/siteDisplay';
import { createPrivateKey, sign } from 'node:crypto';
import {
	AUTHORS_PATH, COMMIT_SHA, POST_ID, PublicationError, isArticlePath,
	parseAuthors, readArticle, sourceHash, type AuthorManifest, type GitArticle,
} from './snapshot';

export const REPOSITORY = 'weiserTelysta/TelystaBlog';
const REPOSITORY_ID = 1249343201;
const REPO = '/repos/' + REPOSITORY;
const API = 'https://api.github.com';
const API_VERSION = '2026-03-10';
const POST_BLOB_BATCH_SIZE = 12;
const GITHUB_ACTIONS_APP = 15368;
export const REQUIRED_PUBLICATION_CHECKS = ['Publication policy', 'production'];

export type AppSecrets = {
	GITHUB_APP_ID: string;
	GITHUB_APP_INSTALLATION_ID: string;
	GITHUB_APP_PRIVATE_KEY: string;
};

type Requester = typeof fetch;
type HttpStatus = number | readonly number[];

type GitTreeEntry = { path: string; mode: string; type: string; sha: string; size?: number };
type GitTree = { tree: GitTreeEntry[]; truncated: boolean };
type Reference = { object: { sha: string } };
export type ChangedFile = { filename: string; previous_filename?: string; status: string };
type Comparison = { status: string; files?: ChangedFile[] };
type BranchRule = { type: string; parameters?: {
	strict_required_status_checks_policy?: boolean;
	required_status_checks?: { context: string; integration_id?: number }[];
} };
export type CheckRun = { name: string; head_sha: string; status: string; conclusion: string | null; app?: { slug?: string } };
export type PullRequest = {
	number: number;
	state: string;
	draft: boolean;
	head: { ref: string; sha: string; repo: { full_name: string } | null };
	base: { ref: string; sha: string; repo: { full_name: string } };
	merged?: boolean;
	merge_commit_sha: string | null;
	mergeable?: boolean | null;
};

function includesStatus(allowed: HttpStatus, actual: number) {
	return typeof allowed === 'number' ? allowed === actual : allowed.includes(actual);
}

function validCommit(sha: string) {
	if (!COMMIT_SHA.test(sha)) throw new PublicationError('INVALID_COMMIT');
	return sha;
}

export function createAppJwt(secrets: AppSecrets, now: number) {
	if (!/^\d+$/.test(secrets.GITHUB_APP_ID) || !/^\d+$/.test(secrets.GITHUB_APP_INSTALLATION_ID)
		|| !secrets.GITHUB_APP_PRIVATE_KEY) throw new PublicationError('GITHUB_APP_CONFIGURATION');
	try {
		const privateKey = createPrivateKey(secrets.GITHUB_APP_PRIVATE_KEY.replaceAll('\\n', '\n'));
		const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');
		const jwt = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode({ iss: secrets.GITHUB_APP_ID, iat: now - 30, exp: now + 300 });
		return jwt + '.' + sign('RSA-SHA256', Buffer.from(jwt), privateKey).toString('base64url');
	} catch {
		throw new PublicationError('GITHUB_APP_CONFIGURATION');
	}
}

export class GitHub {
	private token: { value: string; expires: number } | undefined;
	private installing: Promise<string> | undefined;
	private readonly trees = new Map<string, Promise<Map<string, GitTreeEntry>>>();

	constructor(private readonly secrets: AppSecrets, private readonly request: Requester = fetch, private readonly writable = false) {}

	private async installationToken() {
		const now = Math.floor(Date.now() / 1000);
		if (this.token && this.token.expires > now + 60) return this.token.value;
		if (this.installing) return this.installing;
		this.installing = this.install(now);
		try {
			return await this.installing;
		} finally {
			this.installing = undefined;
		}
	}

	private async install(now: number) {
		const jwt = createAppJwt(this.secrets, now);
		const { data } = await this.send<{ token: string; expires_at: string }>(
			'/app/installations/' + this.secrets.GITHUB_APP_INSTALLATION_ID + '/access_tokens', jwt, 'POST', {
				repository_ids: [REPOSITORY_ID],
				permissions: this.writable ? { contents: 'write', pull_requests: 'write', checks: 'read' } : { contents: 'read' },
			}, 201,
		);
		const expires = Date.parse(data.expires_at) / 1000;
		if (typeof data.token !== 'string' || !data.token || !Number.isFinite(expires) || expires <= now) {
			throw new PublicationError('GITHUB_RESPONSE_INVALID');
		}
		this.token = { value: data.token, expires };
		return data.token;
	}

	private async send<T>(path: string, token: string, method: string, payload: unknown, success: HttpStatus) {
		let response: Response;
		try {
			const request = this.request;
			response = await request(API + path, {
				method,
				headers: {
					Accept: 'application/vnd.github+json',
					Authorization: 'Bearer ' + token,
					'Content-Type': 'application/json',
					'User-Agent': 'Telysta-Publisher',
					'X-GitHub-Api-Version': API_VERSION,
				},
				body: payload === undefined ? undefined : JSON.stringify(payload),
				// Workerd supports manual redirects. Reject them through the status check without forwarding credentials.
				redirect: 'manual',
				signal: AbortSignal.timeout(8000),
			});
		} catch {
			throw new PublicationError('GITHUB_UNAVAILABLE', 'retry');
		}
		const { status } = response;
		if (!includesStatus(success, status)) {
			await response.body?.cancel();
			if (status === 429 || (status === 403 && (response.headers.has('Retry-After') || response.headers.get('X-RateLimit-Remaining') === '0'))) {
				throw new PublicationError('GITHUB_RATE_LIMIT', 'retry');
			}
			if (status >= 500) throw new PublicationError('GITHUB_UNAVAILABLE', 'retry');
			if (status === 401 || status === 403) throw new PublicationError('GITHUB_APP_PERMISSIONS');
			throw new PublicationError('GITHUB_REQUEST_FAILED');
		}
		if (!response.ok) {
			await response.body?.cancel();
			return { status, data: undefined as T };
		}
		try {
			return { status, data: await response.json<T>() };
		} catch {
			throw new PublicationError('GITHUB_RESPONSE_INVALID', 'retry');
		}
	}

	private async api<T>(path: string, method = 'GET', payload?: unknown, success: HttpStatus = 200) {
		return this.send<T>(path === '/graphql' ? path : REPO + path, await this.installationToken(), method, payload, success);
	}

	async mainCommit() {
		const { data } = await this.api<Reference>('/git/ref/heads/main');
		return validCommit(data.object.sha);
	}

	async requireProtectedMain() {
		const { data } = await this.api<BranchRule[]>('/rules/branches/main?per_page=100');
		if (!Array.isArray(data) || !data.some(rule => rule.type === 'pull_request')) {
			throw new PublicationError('GITHUB_BRANCH_RULES');
		}
		const checks = data.filter(rule => rule.type === 'required_status_checks' &&
			rule.parameters?.strict_required_status_checks_policy === true)
			.flatMap(rule => rule.parameters?.required_status_checks ?? []);
		if (!REQUIRED_PUBLICATION_CHECKS.every(name =>
			checks.some(check => check.context === name && check.integration_id === GITHUB_ACTIONS_APP))) {
			throw new PublicationError('GITHUB_BRANCH_RULES');
		}
	}

	private tree(sha: string) {
		validCommit(sha);
		let tree = this.trees.get(sha);
		if (!tree) {
			tree = this.api<GitTree>('/git/trees/' + sha + '?recursive=1').then(({ data }) => {
				if (data.truncated || !Array.isArray(data.tree)) throw new PublicationError('GIT_TREE_INCOMPLETE', 'retry');
				return new Map(data.tree.map(entry => [entry.path, entry]));
			});
			this.trees.set(sha, tree);
		}
		return tree;
	}

	async articlePaths(sha: string) {
		return [...(await this.tree(sha)).values()]
			.filter(entry => entry.type === 'blob' && ['100644', '100755'].includes(entry.mode) && isArticlePath(entry.path))
			.map(entry => entry.path).sort();
	}

	async file(sha: string, path: string) {
		if (path !== DISPLAY_PATH && path !== AUTHORS_PATH && !manifestPattern.test(path) && !isArticlePath(path)) throw new PublicationError('INVALID_SOURCE_PATH');
		const file = (await this.tree(sha)).get(path);
		if (!file) return null;
		if (file.type !== 'blob' || !['100644', '100755'].includes(file.mode) || file.size === undefined || file.size > 1_000_000) {
			throw new PublicationError('INVALID_GIT_FILE', 'conflict');
		}
		const { data } = await this.api<{ encoding: string; content: string }>('/git/blobs/' + validCommit(file.sha));
		if (data.encoding !== 'base64' || typeof data.content !== 'string') throw new PublicationError('GITHUB_RESPONSE_INVALID');
		try {
			return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.from(data.content, 'base64'));
		} catch {
			throw new PublicationError('INVALID_GIT_FILE', 'conflict');
		}
	}

	async authors(sha: string): Promise<AuthorManifest> {
		const source = await this.file(sha, AUTHORS_PATH);
		if (source === null) throw new PublicationError('INVALID_AUTHOR_MANIFEST');
		return parseAuthors(source);
	}

	async listArticles(since: string | null) {
		const commitSha = await this.mainCommit();
		if (since === commitSha) return { commitSha, paths: [], full: false };
		if (since) {
			const changed = await this.compare(validCommit(since), commitSha);
			// The compare API returns at most 300 files. A full listing also handles rewritten history.
			if (changed?.status === 'ahead' && changed.files && changed.files.length < 300) {
				const paths = changed.files.flatMap(file => [file.filename, file.previous_filename ?? '']).filter(isArticlePath);
				return { commitSha, paths: [...new Set(paths)].sort(), full: false };
			}
		}
		return { commitSha, paths: await this.articlePaths(commitSha), full: true };
	}

	async compare(base: string, head: string) {
		const { status, data } = await this.api<Comparison>('/compare/' + validCommit(base) + '...' + validCommit(head) + '?per_page=1', 'GET', undefined, [200, 404]);
		return status === 404 ? null : data;
	}

	async articleByPath(path: string, sha: string): Promise<GitArticle | null> {
		const source = await this.file(sha, path);
		const article = source === null ? null : readArticle(source);
		return source !== null && article ? this.describe(sha, path, source, article.documentId) : null;
	}

	async findArticle(id: string, preferredPath: string | null, sha: string) {
		if (!POST_ID.test(id)) throw new PublicationError('INVALID_POST_ID');
		if (preferredPath) {
			const source = await this.file(sha, preferredPath);
			if (source !== null && readArticle(source)?.documentId === id) return { path: preferredPath, source };
		}
		const paths = (await this.articlePaths(sha)).filter(path => path !== preferredPath);
		for (let index = 0; index < paths.length; index += POST_BLOB_BATCH_SIZE) {
			const candidates = paths.slice(index, index + POST_BLOB_BATCH_SIZE);
			const names = candidates.map((_, fileIndex) => 'file' + fileIndex);
			const variables = Object.fromEntries(names.map((name, fileIndex) => [name, sha + ':' + candidates[fileIndex]]));
			const declaration = names.map(name => '$' + name + ': String!').join(', ');
			const fields = names.map(name => name + ': object(expression: $' + name + ') { ... on Blob { text isTruncated } }').join(' ');
			const query = 'query Posts(' + declaration + ') { repository(owner: "weiserTelysta", name: "TelystaBlog") { ' + fields + ' } }';
			const { data } = await this.api<{ data?: { repository: Record<string, { text?: string; isTruncated?: boolean } | null> } }>(
				'/graphql', 'POST', { query, variables },
			);
			const repository = data.data?.repository;
			if (!repository) throw new PublicationError('GITHUB_RESPONSE_INVALID', 'retry');
			for (const [fileIndex, name] of names.entries()) {
				const blob = repository[name];
				const path = candidates[fileIndex];
				const source = blob?.isTruncated ? await this.file(sha, path) : blob?.text;
				if (typeof source === 'string' && readArticle(source)?.documentId === id) return { path, source };
			}
		}
		return null;
	}

	async article(id: string, preferredPath: string | null, sha: string): Promise<GitArticle | null> {
		const file = await this.findArticle(id, preferredPath, sha);
		return file ? this.describe(sha, file.path, file.source, id) : null;
	}

	private async describe(commitSha: string, path: string, source: string, documentId: string): Promise<GitArticle> {
		const sha256 = sourceHash(source);
		const author = (await this.authors(commitSha))[documentId.slice('post_'.length)];
		return { documentId, path, source, sha256, commitSha, publicationRevision: author?.sha256 === sha256 ? author.revision : null };
	}

	async branchHead(name: string) {
		const path = name.split('/').map(encodeURIComponent).join('/');
		const { status, data } = await this.api<Reference>('/git/ref/heads/' + path, 'GET', undefined, [200, 404]);
		return status === 404 ? null : validCommit(data.object.sha);
	}

	async createBranch(name: string, sha: string) {
		const { status } = await this.api<Reference>('/git/refs', 'POST', { ref: 'refs/heads/' + name, sha: validCommit(sha) }, [201, 422]);
		if (status === 422 && await this.branchHead(name) !== sha) throw new PublicationError('BRANCH_CHANGED', 'conflict');
	}

	async commitOnBranch(name: string, expected: string, message: string, files: Record<string, string>) {
		const query = `mutation Publish($input: CreateCommitOnBranchInput!) {
			createCommitOnBranch(input: $input) { commit { oid } }
		}`;
		const variables = { input: {
			branch: { repositoryNameWithOwner: REPOSITORY, branchName: name },
			expectedHeadOid: validCommit(expected), message: { headline: message },
			fileChanges: { additions: Object.entries(files).map(([path, source]) => ({ path, contents: Buffer.from(source).toString('base64') })) },
		} };
		const { data } = await this.api<{ data?: { createCommitOnBranch?: { commit: { oid: string } } } }>(
			'/graphql', 'POST', { query, variables },
		);
		const oid = data.data?.createCommitOnBranch?.commit.oid;
		if (!oid) {
			if (await this.branchHead(name) !== expected) throw new PublicationError('BRANCH_CHANGED', 'conflict');
			throw new PublicationError('GITHUB_COMMIT_FAILED');
		}
		return validCommit(oid);
	}

	async findPull(name: string) {
		const parameters = new URLSearchParams({ head: REPOSITORY.split('/')[0] + ':' + name, base: 'main', state: 'all', per_page: '2' });
		const { data } = await this.api<PullRequest[]>('/pulls?' + parameters);
		if (data.length > 1) throw new PublicationError('PULL_REQUEST_CHANGED', 'conflict');
		return data[0] ?? null;
	}

	async createPull(name: string, title: string) {
		const { status, data } = await this.api<PullRequest>('/pulls', 'POST', { title, head: name, base: 'main', draft: false }, [201, 422]);
		if (status === 201) return data;
		const existing = await this.findPull(name);
		if (!existing) throw new PublicationError('GITHUB_PULL_REQUEST_FAILED');
		return existing;
	}

	async pull(number: number) {
		const { data } = await this.api<PullRequest>('/pulls/' + number);
		return data;
	}

	async pullFiles(number: number) {
		const { data } = await this.api<ChangedFile[]>('/pulls/' + number + '/files?per_page=4');
		return data;
	}

	async checks(sha: string) {
		const { data } = await this.api<{ check_runs: CheckRun[] }>('/commits/' + validCommit(sha) + '/check-runs?filter=latest&per_page=100');
		return data.check_runs;
	}

	async squash(number: number, sha: string) {
		const { status, data } = await this.api<{ merged: boolean; sha: string }>('/pulls/' + number + '/merge', 'PUT',
			{ sha: validCommit(sha), merge_method: 'squash' }, [200, 405, 409, 422]);
		if (status === 409) throw new PublicationError('BRANCH_CHANGED', 'conflict');
		if (status !== 200 || !data.merged) throw new PublicationError('GITHUB_MERGE_BLOCKED', 'retry');
		return validCommit(data.sha);
	}
}
