import { requireImages } from './articleImages';
import { describeDocument, type DocumentRecord } from './documentEditor';
import { validatedSource } from './validation';
import { body, HttpError, json } from './http';
import { nowSeconds, sessionToken, tokenHash } from './auth';
import type { User } from './permissions';
import { isPublishedPostAuthor, normalizePublicationSource } from '../../../shared/contracts/postPublicationSource';
import {
	livePublicationGrant, publicationEnabled, publicationGrant, publicationOwner, publicationSessionArgs,
	requirePublicationOrigin, verificationRequired,
} from './publicationVerification';

type PostSnapshot = {
	document_id: string;
	revision: number;
	source_path: string;
	source: string;
	base_hash: string | null;
	source_hash: string;
	author_name: string;
	author_username: string | null;
};

function sourcePath(value: string | null | undefined): value is string {
	if (!value?.startsWith('src/content/weiser-posts/') || !value.endsWith('.md')) return false;
	return value.split('/').every(part => part && part !== '.' && part !== '..' && !/[\\:\u0000-\u001f]/u.test(part));
}

export async function preparePostPublication(request: Request, env: ConsoleEnv, user: User, id: string) {
	if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
	return json(await prepareSnapshot(request, env, user, id, (await body(request)).revision));
}

async function prepareSnapshot(request: Request, env: ConsoleEnv, user: User, id: string, revision: unknown) {
	if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1) {
		throw new HttpError(400, '版本无效。');
	}
	const record = await env.DB.prepare("SELECT * FROM documents WHERE id=?1 AND kind='post'")
		.bind(id).first<DocumentRecord>();
	if (!record) throw new HttpError(404, '文章不存在。');
	if (revision !== record.revision) throw new HttpError(409, '请读取最新已保存版本。', 'VERSION_CONFLICT');
	const editor = describeDocument(record);
	if (record.access !== 'public' || editor.format !== 'article' || !editor.fields ||
		(editor.fields.draft !== undefined && editor.fields.draft !== false) || !sourcePath(record.source_path)) {
		throw new HttpError(422, '请先保存一篇可公开发布、具有有效路径的文章。', 'POST_NOT_READY');
	}
	const token = sessionToken(request.headers.get('Cookie'));
	if (!token) throw new HttpError(401, '请重新登录。');
	const source = validatedSource('post', id, record.source, 'public');
	const normalized = normalizePublicationSource(source);
	if (editor.fields.description === '待补充摘要') throw new HttpError(422,'请先填写文章摘要。');
	await requireImages(env, id.slice(5), normalized);
	const [hash, sessionHash] = await Promise.all([tokenHash(normalized), tokenHash(token)]);
	const snapshot = await env.DB.prepare(`
		INSERT INTO post_publication_snapshots
		(document_id, revision, source_path, source, base_hash, source_hash,
		 author_id, author_name, author_username, prepared_by, prepared_at)
		SELECT d.id, d.revision, d.source_path, ?8, d.base_hash, ?1,
		       u.id, COALESCE(CASE WHEN instr(u.display_name, '@')=0 THEN NULLIF(trim(u.display_name), '') END, u.username, 'Weiser'), u.username,
		       requester.id, ?2
		FROM documents d JOIN users u ON u.id=COALESCE(d.owner_id, ?3)
		JOIN sessions s ON s.token_hash=?4 AND s.user_id=?3 AND s.expires_at>?2
		JOIN users requester ON requester.id=s.user_id AND requester.status='active'
		     AND requester.role='admin' AND requester.credential_version=s.credential_version
		WHERE d.id=?5 AND d.kind='post' AND d.revision=?6 AND d.source=?7 AND d.access='public'
		ON CONFLICT(document_id,revision) DO UPDATE SET prepared_at=prepared_at
		RETURNING document_id,revision,source_path,source,base_hash,source_hash,author_name,author_username
	`).bind(hash, nowSeconds(), user.id, sessionHash, id, record.revision, source, normalized).first<PostSnapshot>();
	if (!snapshot) throw new HttpError(409, '版本或登录状态已改变。', 'VERSION_CONFLICT');
	const attribution = { name: snapshot.author_name, username: snapshot.author_username };
	const usernameAttribution = { name: snapshot.author_username, username: snapshot.author_username };
	return {
		version: 1,
		documentId: snapshot.document_id,
		revision: snapshot.revision,
		path: snapshot.source_path,
		source: snapshot.source,
		baseHash: snapshot.base_hash,
		sha256: snapshot.source_hash,
		author: isPublishedPostAuthor(attribution) ? attribution : isPublishedPostAuthor(usernameAttribution)
			? usernameAttribution : { name: 'Weiser', username: null },
	};
}

export async function webPostPublication(request: Request, env: ConsoleEnv, user: User, id: string, action: string) {
	const owner = await publicationOwner(request, env, user);
	const enabled = publicationEnabled(env);
	if (action === 'status' && request.method === 'GET') {
		const job = await env.DB.prepare(`SELECT revision,state,error_code AS errorCode,pr_number AS pullRequest,
			merged_sha AS mergeCommit,updated_at AS updatedAt FROM post_publication_jobs
			WHERE document_id=?1 ORDER BY revision DESC LIMIT 1`).bind(id).first();
		const verifiedUntil = enabled ? await publicationGrant(env, owner) : null;
		return json({ enabled, job, verifiedUntil, siteKey: enabled ? env.TURNSTILE_PUBLICATION_SITE_KEY : null });
	}
	if (request.method !== 'POST' || action !== 'start') throw new HttpError(405, '方法不支持。');
	requirePublicationOrigin(request, env);
	if (!enabled) throw new HttpError(503, '网页发布暂未开启。', 'PUBLICATION_PAUSED');
	if (!await publicationGrant(env, owner)) throw verificationRequired();
	const input = await body(request, 4096);
	const snapshot = await prepareSnapshot(request, env, user, id, input.revision);
	if (await env.DB.prepare('SELECT 1 FROM post_git_conflicts WHERE document_id=?1').bind(id).first()) {
		throw new HttpError(409, 'Git 有更新，请先处理版本冲突。', 'GIT_SOURCE_CONFLICT');
	}
	const now = nowSeconds();
	const [job] = await env.DB.batch([
		env.DB.prepare(`INSERT INTO post_publication_jobs(document_id,revision,state,next_attempt_at,updated_at)
			SELECT s.document_id,s.revision,'queued',?5,?5 FROM post_publication_snapshots s
			JOIN documents d ON d.id=s.document_id AND d.revision=s.revision
			WHERE s.document_id=?7 AND s.revision=?8 AND d.access='public'
			AND (s.base_hash IS d.base_hash OR EXISTS(
				SELECT 1 FROM post_publication_jobs j WHERE j.document_id=s.document_id AND j.revision=s.revision
				AND j.merged_sha IS NOT NULL AND d.base_hash=s.source_hash))
			AND s.source=replace(d.source,char(13)||char(10),char(10))
			AND NOT EXISTS(SELECT 1 FROM post_git_conflicts WHERE document_id=d.id)
			AND ${livePublicationGrant}
			ON CONFLICT(document_id,revision) DO UPDATE SET state=CASE
				WHEN post_publication_jobs.merged_sha IS NOT NULL THEN 'deploying'
				WHEN post_publication_jobs.pr_number IS NOT NULL THEN 'checking' ELSE 'queued' END,
				attempts=0,next_attempt_at=excluded.next_attempt_at,updated_at=excluded.updated_at,error_code=NULL
			WHERE post_publication_jobs.state='failed' AND post_publication_jobs.error_code
				IN ('PUBLICATION_TIMEOUT','PUBLICATION_CHECK_FAILED','PAGES_BUILD_FAILED','GITHUB_BRANCH_RULES')`)
			.bind(...publicationSessionArgs(owner, now), id, snapshot.revision),
		env.DB.prepare(`INSERT INTO audit_events(id,actor_id,action,target_id,created_at)
			SELECT ?1,?2,'publication.start',?3,?4 WHERE changes()=1`)
			.bind(crypto.randomUUID(), user.id, id, now),
	]);
	if (!job.meta.changes && !await publicationGrant(env, owner)) throw verificationRequired();
	const stored = await env.DB.prepare('SELECT revision,state FROM post_publication_jobs WHERE document_id=?1 AND revision=?2')
		.bind(id, snapshot.revision).first();
	if (!stored) throw new HttpError(409, '草稿或基线已更改，请重试。', 'VERSION_CONFLICT');
	return json({ job: stored }, job.meta.changes ? 202 : 200);
}

export async function checkPostPublication(request: Request, env: ConsoleEnv, user: User, id: string) {
	if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
	const token = sessionToken(request.headers.get('Cookie'));
	if (!token) throw new HttpError(401, '请重新登录。');
	const record = await env.DB.prepare("SELECT revision,base_hash FROM documents WHERE id=?1 AND kind='post'")
		.bind(id).first<{ revision: number; base_hash: string | null }>();
	if (!record) throw new HttpError(404, '文章不存在。');
	const prepared = await env.DB.prepare('SELECT max(revision) AS revision FROM post_publication_snapshots WHERE document_id=?1')
		.bind(id).first<{ revision: number | null }>();
	const latestPrepared = prepared?.revision ?? null;
	if (latestPrepared === null) return json({ status: 'draft', currentRevision: record.revision });

	const publicId = id.slice('post_'.length);
	let deployedHash: string | null = null;
	let deployedRevision = 0;
	try {
		const url = new URL(`/blog/${publicId}/`, env.SITE_ORIGIN);
		url.searchParams.set('publication-check', crypto.randomUUID());
		const page = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8_000) });
		if (page.ok && page.headers.get('Content-Type')?.includes('text/html')) {
			const inspected = new HTMLRewriter().on(`article.article-page__inner[data-telysta-post="${publicId}"][data-post-source]`, {
				element(article) {
					if (deployedHash !== null) return;
					deployedHash = article.getAttribute('data-post-source');
					deployedRevision = Number(article.getAttribute('data-post-revision'));
				},
			}).transform(page);
			await inspected.body?.pipeTo(new WritableStream());
		} else {
			await page.body?.cancel();
			if (page.status !== 404) throw new Error('Public article unavailable');
		}
	} catch {
		throw new HttpError(503, '暂时无法核对公开文章，请稍后重试。', 'PUBLICATION_UNAVAILABLE');
	}
	const awaiting = { status: 'awaiting', latestPrepared, currentRevision: record.revision };
	if (!deployedHash || !/^[a-f0-9]{64}$/.test(deployedHash) || !Number.isSafeInteger(deployedRevision) || deployedRevision < 1) {
		return json(awaiting);
	}
	const snapshot = await env.DB.prepare('SELECT source FROM post_publication_snapshots WHERE document_id=?1 AND revision=?2')
		.bind(id, deployedRevision).first<{ source: string }>();
	if (!snapshot) return json(awaiting);
	const source = normalizePublicationSource(snapshot.source);
	if (await tokenHash(source) !== deployedHash) return json(awaiting);
	const managed = String(env.PUBLISH_ENABLED) === 'true' || await env.DB.prepare(`SELECT 1
		WHERE EXISTS(SELECT 1 FROM post_git_sync WHERE last_commit IS NOT NULL OR batch_commit IS NOT NULL)
		OR EXISTS(SELECT 1 FROM post_publication_jobs WHERE document_id=?1)`).bind(id).first();
	if (managed) {
		const matches = await env.DB.prepare(`SELECT revision,CASE WHEN revision=?2
			AND replace(source,char(13)||char(10),char(10))=?3 AND access='public'
			THEN 'published' ELSE 'draft' END AS state FROM documents WHERE id=?1`)
			.bind(id, deployedRevision, source).first<{revision:number;state:string}>();
		return json({ status: 'live', revision: deployedRevision, latestPrepared, currentRevision: matches?.revision, currentState: matches?.state });
	}
	const updated = await env.DB.prepare(`
		UPDATE documents SET base_hash=?1,
		state=CASE WHEN revision=?2 AND replace(source,char(13)||char(10),char(10))=?3 AND access='public' THEN 'published' ELSE 'draft' END
		WHERE id=?4 AND (base_hash IS ?5 OR base_hash=?1)
		AND EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id
			WHERE s.token_hash=?6 AND s.user_id=?7 AND s.expires_at>?8
			AND u.status='active' AND u.role='admin' AND u.credential_version=s.credential_version)
		RETURNING revision,state
	`).bind(deployedHash, deployedRevision, source, id, record.base_hash, await tokenHash(token), user.id, nowSeconds())
		.first<{ revision: number; state: string }>();
	if (!updated) throw new HttpError(409, '草稿基线或登录已改变，请重新核对。', 'VERSION_CONFLICT');
	return json({ status: 'live', revision: deployedRevision, latestPrepared, currentRevision: updated.revision, currentState: updated.state });
}
