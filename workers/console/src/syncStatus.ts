import { json } from './http';
import { tokenHash } from './authTokens';
import { publicationEnabled } from './publicationVerification';

type Publisher = {
	syncInfo(): Promise<{ main: string; source: string | null; version: string | null; enabled: boolean }>;
};

async function production(env: ConsoleEnv) {
	const url = new URL('/prologue/', env.SITE_ORIGIN);
	url.searchParams.set('publication-check', crypto.randomUUID());
	const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000) });
	if (!response.ok) {
		await response.body?.cancel();
		return null;
	}
	const revision = { sha: '', hash: '' };
	const page = new HTMLRewriter()
		.on('meta[name="telysta-commit"]', {
			element(el) {
				revision.sha = el.getAttribute('content') ?? '';
			},
		})
		.on('.prologue-page[data-display-hash]', {
			element(el) {
				revision.hash = el.getAttribute('data-display-hash') ?? '';
			},
		})
		.transform(response);
	await page.body?.pipeTo(new WritableStream());
	return revision;
}

export async function readSyncStatus(env: ConsoleEnv) {
	const [remote, live, local] = await Promise.all([
		Promise.resolve()
			.then(() => (env.PUBLISHER as unknown as Publisher).syncInfo())
			.catch(() => null),
		production(env).catch(() => null),
		env.DB.prepare(
			`SELECT last_commit,batch_commit,live_hash,live_revision,revision,
			(SELECT count(*) FROM post_git_conflicts) conflicts,
			(SELECT count(*) FROM post_git_live_checks) pending,
			(SELECT count(*) FROM post_publication_jobs WHERE state IN ('queued','checking','deploying'))+
			(SELECT count(*) FROM display_jobs WHERE state IN ('queued','checking','deploying')) active
			FROM post_git_sync,site_display WHERE post_git_sync.id=1 AND site_display.id=1`,
		).first(),
	]);
	const hash = remote?.source ? await tokenHash(remote.source) : null;
	return json({
		main: remote?.main ?? null,
		production: live?.sha || null,
		cursor: local?.last_commit,
		displayMatch: hash && live?.hash ? hash === live.hash && hash === local?.live_hash : null,
		draft: local?.revision,
		live: local?.live_revision,
		active: local?.active,
		conflicts: local?.conflicts,
		pending: local?.pending,
		consoleVersion: env.VERSION?.id,
		publisherVersion: remote?.version ?? null,
		sitePublication: publicationEnabled(env),
		publisherEnabled: remote?.enabled ?? null,
	});
}
