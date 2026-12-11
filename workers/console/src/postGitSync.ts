import { normalizePublicationSource } from '../../../shared/contracts/postPublicationSource';
import { nowSeconds, tokenHash } from './authTokens';
import type { User } from './permissions';
import { ADMIN_EMAIL } from './permissions';
import { body, HttpError, json } from './http';
import { publicationOwner, requirePublicationOrigin } from './publicationVerification';
import { describeGitPost } from './documentEditor';

type GitArticle = {
	documentId: string;
	path: string;
	source: string;
	sha256: string;
	commitSha: string;
	publicationRevision: number | null;
};
type GitBinding = {
	listArticles(sinceCommit: string | null): Promise<{ commitSha: string; paths: string[]; full: boolean }>;
	getArticle(id: string, path: string | null, commitSha?: string): Promise<GitArticle | null>;
	getArticleByPath(path: string, commitSha: string): Promise<GitArticle | null>;
};
type CloudPost = {
	id: string;
	revision: number;
	source_path: string | null;
	source: string;
	base_hash: string | null;
	access: string;
};
type Cursor = {
	last_commit: string | null;
	batch_commit: string | null;
	paths: string | null;
	position: number;
};
type Conflict = {
	commit_sha: string;
	source_path: string | null;
	source: string | null;
	source_hash: string | null;
};

const github = (env: ConsoleEnv) => env.PUBLISHER as unknown as GitBinding;

async function recordConflict(env: ConsoleEnv, record: CloudPost, incoming: GitArticle | null, commit: string) {
	const result = await env.DB.prepare(`INSERT INTO post_git_conflicts
		(document_id,commit_sha,source_path,source,source_hash,detected_at)
		SELECT id,?2,?3,?4,?5,?6 FROM documents WHERE id=?1 AND revision=?7 AND base_hash IS ?8
		ON CONFLICT(document_id) DO UPDATE SET commit_sha=excluded.commit_sha,source_path=excluded.source_path,
		source=excluded.source,source_hash=excluded.source_hash,detected_at=excluded.detected_at`)
		.bind(record.id, commit, incoming?.path ?? null, incoming?.source ?? null, incoming?.sha256 ?? null,
			nowSeconds(), record.revision, record.base_hash).run();
	if (!result.meta.changes) throw new Error('Cloud post changed while recording Git conflict');
}

async function syncPath(env: ConsoleEnv, path: string, commit: string, owner: string) {
	let article = await github(env).getArticleByPath(path, commit);
	const record = await env.DB.prepare(`SELECT id,revision,source_path,source,base_hash,access FROM documents
		WHERE kind='post' AND (${article ? 'id' : 'source_path'}=?1)`).bind(article?.documentId ?? path).first<CloudPost>();
	if (!article && record?.base_hash) {
		// An old path can disappear when its ID moves to another directory.
		article = await github(env).getArticle(record.id, path, commit);
		if (!article) {
			await recordConflict(env, record, null, commit);
			return;
		}
	}
	if (!article) return;
	const source = normalizePublicationSource(article.source);
	if (await tokenHash(source) !== article.sha256) throw new Error('Git article fingerprint mismatch');
	const info = describeGitPost(source);
	const now = nowSeconds();
	if (!record) {
		await env.DB.batch([
			env.DB.prepare(`INSERT INTO documents(id,kind,title,source_path,source,owner_id,access,state,updated_at,imported_at,base_hash)
				VALUES(?1,'post',?2,?3,?4,?5,'public','draft',?6,?6,?7)
				ON CONFLICT(id) DO NOTHING`).bind(article.documentId, info.title, article.path, source, owner, now, article.sha256),
			env.DB.prepare(`INSERT OR IGNORE INTO post_git_live_checks(document_id,source_hash,next_attempt_at)
				SELECT ?1,?2,?3 WHERE changes()=1 AND ?4=1`).bind(article.documentId, article.sha256, now, Number(info.public)),
		]);
		return;
	}
	const normalizedCloud = normalizePublicationSource(record.source);
	const cloudClean = record.access === 'public' && record.base_hash !== null && (
		record.base_hash === await tokenHash(normalizedCloud) || record.base_hash === await tokenHash(record.source));
	const sameSource = record.access === 'public' && normalizedCloud === source;
	if (record.base_hash === article.sha256 && record.source_path === article.path) {
		await env.DB.prepare(`DELETE FROM post_git_conflicts WHERE document_id=?1
			AND EXISTS(SELECT 1 FROM documents WHERE id=?1 AND revision=?2 AND base_hash=?3)`)
			.bind(record.id, record.revision, article.sha256).run();
		return;
	}
	if (!sameSource && article.publicationRevision !== null) {
		const adopted = await env.DB.prepare(`UPDATE documents SET base_hash=?4,source_path=?5,state='draft'
			WHERE id=?1 AND revision=?2 AND base_hash IS ?3 AND EXISTS(
				SELECT 1 FROM post_publication_snapshots WHERE document_id=?1 AND revision=?6
				AND source_hash=?4 AND source_path=?5 AND base_hash IS ?3)`)
			.bind(record.id, record.revision, record.base_hash, article.sha256,
				article.path, article.publicationRevision).run();
		if (adopted.meta.changes) {
			await env.DB.prepare('DELETE FROM post_git_conflicts WHERE document_id=?1 AND source_hash=?2')
				.bind(record.id, article.sha256).run();
			return;
		}
	}
	if (!cloudClean && !sameSource) {
		await recordConflict(env, record, article, commit);
		return;
	}
	const guard = 'id=?1 AND revision=?2 AND base_hash IS ?3';
	const [, updated] = await env.DB.batch([
		env.DB.prepare(`INSERT INTO document_revisions(document_id,revision,source,actor_id,created_at)
			SELECT id,revision,source,?4,?5 FROM documents WHERE ${guard} AND ?6=0`)
			.bind(record.id, record.revision, record.base_hash, owner, now, Number(sameSource)),
		env.DB.prepare(`UPDATE documents SET base_hash=?4,source_path=?5,source=?6,title=?7,revision=revision+?8,
			state=CASE WHEN base_hash=?4 THEN state ELSE 'draft' END,updated_at=CASE WHEN ?8=0 THEN updated_at ELSE ?9 END
			WHERE ${guard}`).bind(record.id, record.revision, record.base_hash, article.sha256,
				article.path, source, info.title, Number(!sameSource), now),
		env.DB.prepare(`DELETE FROM post_git_conflicts WHERE document_id=?1 AND EXISTS(
			SELECT 1 FROM documents WHERE id=?1 AND base_hash=?2 AND source_path=?3)`)
			.bind(record.id, article.sha256, article.path),
		env.DB.prepare(`INSERT INTO post_git_live_checks(document_id,source_hash,next_attempt_at)
			SELECT ?1,?2,?3 WHERE ?4=1 AND EXISTS(SELECT 1 FROM documents WHERE id=?1 AND base_hash=?2 AND state='draft')
			ON CONFLICT(document_id) DO UPDATE SET source_hash=excluded.source_hash,next_attempt_at=excluded.next_attempt_at,attempts=0`)
			.bind(record.id, article.sha256, now, Number(info.public)),
	]);
	if (!updated.meta.changes) throw new Error('Cloud post changed during Git synchronization');
}

async function confirmGitLive(env: ConsoleEnv) {
	const checks = await env.DB.prepare(`SELECT c.document_id,c.source_hash,c.attempts
		FROM post_git_live_checks c JOIN documents d ON d.id=c.document_id
		WHERE c.next_attempt_at<=?1 ORDER BY c.next_attempt_at LIMIT 3`).bind(nowSeconds())
		.all<{ document_id: string; source_hash: string; attempts: number }>();
	for (const check of checks.results) {
		const id = check.document_id.slice(5);
		let matched = false;
		try {
			const url = new URL('/blog/' + id + '/', env.SITE_ORIGIN);
			url.searchParams.set('git-check', crypto.randomUUID());
			const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5_000) });
			if (response.ok && response.headers.get('Content-Type')?.includes('text/html')) {
				const inspected = new HTMLRewriter().on(`article[data-telysta-post="${id}"]`, {
					element(article) { matched ||= article.getAttribute('data-post-source') === check.source_hash; },
				}).transform(response);
				await inspected.body?.pipeTo(new WritableStream());
			} else {
				await response.body?.cancel();
			}
		} catch { matched = false; }
		if (matched) {
			const record = await env.DB.prepare('SELECT source FROM documents WHERE id=?1 AND base_hash=?2')
				.bind(check.document_id, check.source_hash).first<{ source: string }>();
			const clean = record && await tokenHash(normalizePublicationSource(record.source)) === check.source_hash;
			if (clean) await env.DB.prepare(`UPDATE documents SET state='published' WHERE id=?1 AND base_hash=?2
				AND source=?3 AND access='public'`).bind(check.document_id, check.source_hash, record.source).run();
			await env.DB.prepare('DELETE FROM post_git_live_checks WHERE document_id=?1 AND source_hash=?2')
				.bind(check.document_id, check.source_hash).run();
		} else {
			await env.DB.prepare(`UPDATE post_git_live_checks SET attempts=attempts+1,next_attempt_at=?3
				WHERE document_id=?1 AND source_hash=?2`).bind(check.document_id, check.source_hash,
					nowSeconds() + Math.min(3600, 120 * 2 ** Math.min(5, check.attempts))).run();
		}
	}
}

export async function syncGitPostBatch(env: ConsoleEnv) {
	const now = nowSeconds();
	const lease = crypto.randomUUID();
	const cursor = await env.DB.prepare(`UPDATE post_git_sync SET lease_token=?1,lease_until=?2
		WHERE id=1 AND lease_until<=?3 RETURNING last_commit,batch_commit,paths,position`)
		.bind(lease, now + 300, now).first<Cursor>();
	if (!cursor) return;
	try {
		const owner = await env.DB.prepare("SELECT id FROM users WHERE role='admin' AND status='active' AND email=?1")
			.bind(ADMIN_EMAIL).first<{ id: string }>();
		if (!owner) return;
		let commit = cursor.batch_commit;
		let paths = cursor.paths ? JSON.parse(cursor.paths) as string[] : [];
		let position = cursor.position;
		if (!commit) {
			const result = await github(env).listArticles(cursor.last_commit);
			commit = result.commitSha;
			paths = result.paths;
			if (result.full) {
				const tracked = await env.DB.prepare(`SELECT source_path FROM documents
					WHERE kind='post' AND base_hash IS NOT NULL AND source_path IS NOT NULL`).all<{ source_path: string }>();
				paths = [...new Set([...paths, ...tracked.results.map(row => row.source_path)])];
			}
			position = 0;
			await env.DB.prepare('UPDATE post_git_sync SET batch_commit=?1,paths=?2,position=0 WHERE lease_token=?3')
				.bind(commit, JSON.stringify(paths), lease).run();
		}
		const limit = Math.min(position + 6, paths.length);
		while (position < limit) {
			await syncPath(env, paths[position], commit, owner.id);
			position++;
			await env.DB.prepare('UPDATE post_git_sync SET position=?1 WHERE lease_token=?2').bind(position, lease).run();
		}
		if (position === paths.length) await env.DB.prepare(`UPDATE post_git_sync
			SET last_commit=?1,batch_commit=NULL,paths=NULL,position=0 WHERE lease_token=?2`).bind(commit, lease).run();
		await confirmGitLive(env);
	} finally {
		await env.DB.prepare('UPDATE post_git_sync SET lease_token=NULL,lease_until=0 WHERE lease_token=?1').bind(lease).run();
	}
}

export async function manageGitConflict(request: Request, env: ConsoleEnv, user: User, id: string) {
	const actor = await publicationOwner(request, env, user);
	const conflict = await env.DB.prepare('SELECT * FROM post_git_conflicts WHERE document_id=?1').bind(id).first<Conflict>();
	if (request.method === 'GET') return json({ conflict });
	if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
	requirePublicationOrigin(request, env);
	const input = await body(request);
	const outdated = () => new HttpError(409, 'Git 或草稿已有更新，请重新核对。', 'GIT_SOURCE_CONFLICT');
	if (!conflict || input.commit !== conflict.commit_sha || !Number.isSafeInteger(input.revision)) throw outdated();
	if (input.choice !== 'git' && input.choice !== 'merged') throw new HttpError(400, '请选择冲突处理方式。');
	const current = await github(env).getArticle(id, conflict.source_path);
	if ((current?.sha256 ?? null) !== conflict.source_hash || (current?.path ?? null) !== conflict.source_path) throw outdated();
	const useGit = input.choice === 'git' && conflict.source !== null;
	const info = conflict.source === null ? null : describeGitPost(conflict.source);
	const guard = `id=?1 AND revision=?2 AND EXISTS(SELECT 1 FROM post_git_conflicts WHERE document_id=?1 AND commit_sha=?3)
		AND EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=?4 AND s.token_hash=?5
			AND s.user_id=?6 AND s.expires_at>?7 AND s.credential_version=u.credential_version AND u.role='admin' AND u.status='active')`;
	const args = [id, input.revision, conflict.commit_sha, actor.id, actor.accessHash, user.id, nowSeconds()];
	const [, changed] = await env.DB.batch([
		env.DB.prepare(`INSERT INTO document_revisions(document_id,revision,source,actor_id,created_at)
			SELECT id,revision,source,?6,?7 FROM documents WHERE ${guard}`).bind(...args),
		env.DB.prepare(`UPDATE documents SET revision=revision+1,updated_at=?7,
			source=CASE WHEN ?8=1 THEN ?9 ELSE source END,
			title=CASE WHEN ?8=1 THEN ?10 ELSE title END,
			access=CASE WHEN ?8=1 THEN 'public' ELSE access END,source_path=COALESCE(?11,source_path),
			base_hash=?12,state='draft' WHERE ${guard}`)
			.bind(...args, Number(useGit), conflict.source, info?.title ?? null, conflict.source_path, conflict.source_hash),
		env.DB.prepare(`DELETE FROM post_git_conflicts WHERE document_id=?1 AND commit_sha=?2 AND changes()=1`)
			.bind(id, conflict.commit_sha),
		env.DB.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,created_at)
			SELECT ?1,?2,'publication.git.resolve',?3,?4 WHERE changes()=1`)
			.bind(crypto.randomUUID(), user.id, id, nowSeconds()),
		env.DB.prepare(`INSERT INTO post_git_live_checks(document_id,source_hash,next_attempt_at)
			SELECT ?1,?2,?3 WHERE changes()=1 AND ?4=1
			ON CONFLICT(document_id) DO UPDATE SET source_hash=excluded.source_hash,next_attempt_at=excluded.next_attempt_at,attempts=0`)
			.bind(id, conflict.source_hash, nowSeconds(), Number(useGit && info?.public)),
	]);
	if (!changed.meta.changes) throw outdated();
	return json({ resolved: true });
}
