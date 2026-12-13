import { DISPLAY_ID, DISPLAY_PATH } from '../../../shared/contracts/siteDisplay';
import { WorkerEntrypoint } from 'cloudflare:workers';
import { GitHub } from './github';
import { advancePublication, fetchProduction, type Job, type JobState } from './publication';
import { PublicationError, type Snapshot } from './snapshot';

const LEASE_SECONDS = 180;
const MAX_ATTEMPTS = 60;
const RETRY_SECONDS = 60;

type PublicationUpdate = {
	state: JobState;
	branch?: string;
	pr_number?: number;
	commit_sha?: string;
	merged_sha?: string;
	error_code?: string;
};

export class PublisherService extends WorkerEntrypoint<PublisherEnv> {
	async syncInfo() {
		const git=new GitHub(this.env);
		const main=await git.mainCommit();
		const source=await git.file(main,DISPLAY_PATH);
		return {main,source,version:this.env.VERSION?.id??null,enabled:String(this.env.PUBLISH_ENABLED)==='true'};
	}

	mainCommit() {
		return new GitHub(this.env).mainCommit();
	}

	listArticles(sinceCommit: string | null) {
		return new GitHub(this.env).listArticles(sinceCommit);
	}

	async getArticle(documentId: string, sourcePath: string | null, commitSha?: string) {
		const git = new GitHub(this.env);
		return git.article(documentId, sourcePath, commitSha ?? await git.mainCommit());
	}

	getArticleByPath(sourcePath: string, commitSha: string) {
		return new GitHub(this.env).articleByPath(sourcePath, commitSha);
	}
}

async function reserveJob(db: D1Database, table: 'display_jobs'|'post_publication_jobs') {
	const now = Math.floor(Date.now() / 1000);
	return db.prepare(`
		UPDATE ${table}
		SET lease_token=?1, lease_until=?2
		WHERE (document_id,revision)=(
			SELECT document_id, revision FROM (
				SELECT document_id,revision,state,attempts,updated_at FROM post_publication_jobs
				UNION ALL SELECT document_id,revision,state,attempts,updated_at FROM display_jobs
			)
			WHERE state IN ('queued','checking','deploying')
			ORDER BY CASE WHEN state='deploying' THEN 0 WHEN state='checking' THEN 1 WHEN attempts>0 THEN 2 ELSE 3 END,
			         updated_at, document_id, revision
			LIMIT 1
		) AND lease_until <= ?3 AND next_attempt_at <= ?3
		RETURNING *
	`).bind(crypto.randomUUID(), now + LEASE_SECONDS, now).first<Job>();
}

async function saveJob(db: D1Database, job: Job, snapshot: Snapshot | null, update: PublicationUpdate) {
	const now = Math.floor(Date.now() / 1000);
	const attempts = update.state === job.state ? job.attempts + 1 : 0;
	const active = update.state === 'queued' || update.state === 'checking' || update.state === 'deploying';
	const timedOut = active && attempts >= MAX_ATTEMPTS;
	const state = timedOut ? 'failed' : update.state;
	const errorCode = timedOut ? update.error_code ?? 'PUBLICATION_TIMEOUT' : update.error_code ?? null;
	const next = active && !timedOut ? now + RETRY_SECONDS : 0;
	const display = job.document_id===DISPLAY_ID;
	const save = db.prepare(`
		UPDATE ${display?'display_jobs':'post_publication_jobs'}
		SET state=?1, attempts=?2, next_attempt_at=?3, lease_until=0, lease_token=NULL,
		    branch=coalesce(?4,branch), pr_number=coalesce(?5,pr_number),
		    commit_sha=coalesce(?6,commit_sha), merged_sha=coalesce(?7,merged_sha),
		    error_code=?8, updated_at=?9
		WHERE document_id=?10 AND revision=?11 AND lease_token=?12
	`).bind(state, attempts, next, update.branch ?? null, update.pr_number ?? null,
		update.commit_sha ?? null, update.merged_sha ?? null, errorCode, now,
		job.document_id, job.revision, job.lease_token);
	if (state === 'live' && snapshot && display) {
		await db.batch([save,db.prepare('UPDATE site_display SET live_hash=?1,live_revision=?2 WHERE id=1 AND changes()=1 AND live_hash=?3')
			.bind(snapshot.source_hash,job.revision,snapshot.base_hash)]);
	} else if (state === 'live' && snapshot) {
		await db.batch([save, db.prepare(`
			UPDATE documents SET state='published'
			WHERE changes()=1 AND id=?1 AND revision=?2 AND access='public' AND base_hash=?3
			      AND replace(source,char(13)||char(10),char(10))=?4
		`).bind(job.document_id, job.revision, snapshot.source_hash, snapshot.source)]);
	} else {
		await save.run();
	}
}

export async function processPublication(env: PublisherEnv) {
	if (String(env.PUBLISH_ENABLED) !== 'true') return;
	const job = await reserveJob(env.DB,'post_publication_jobs') ?? await reserveJob(env.DB,'display_jobs');
	if (!job) return;
	let snapshot: (Snapshot & { current_access: string }) | null = null;
	let update: PublicationUpdate;
	try {
		snapshot = job.document_id === DISPLAY_ID
			? await env.DB.prepare("SELECT *,?1 AS source_path,'public' AS current_access FROM display_jobs WHERE revision=?2")
				.bind(DISPLAY_PATH,job.revision).first<Snapshot & {current_access:string}>()
			: await env.DB.prepare(`
			SELECT s.*, d.access AS current_access FROM post_publication_snapshots s
			JOIN documents d ON d.id=s.document_id
			WHERE s.document_id=?1 AND s.revision=?2 AND d.kind='post'
		`).bind(job.document_id, job.revision).first<Snapshot & { current_access: string }>();
		if (!snapshot) throw new PublicationError('INVALID_SNAPSHOT');
		if (job.state !== 'deploying' && snapshot.current_access !== 'public') throw new PublicationError('POST_ACCESS_CHANGED', 'conflict');
		update = await advancePublication(new GitHub(env, fetch, true), job, snapshot, fetchProduction);
	} catch (error) {
		const failure = error instanceof PublicationError ? error : new PublicationError('PUBLICATION_UNAVAILABLE', 'retry');
		update = { state: failure.state === 'retry' ? job.state : failure.state, error_code: failure.code };
	}
	await saveJob(env.DB, job, snapshot, update);
}

export default {
	fetch() {
		return new Response('Not found', { status: 404 });
	},
	async scheduled(_event, env) {
		await processPublication(env);
	},
} satisfies ExportedHandler<PublisherEnv>;
