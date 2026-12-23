import {
	MAX_PASSAGES_PER_BLOCK,
	MAX_PASSAGES_PER_THREAD,
	quoteKeyHash,
	readQuote,
} from '../../../shared/contracts/quoteSelector';
import { archiveThreadTargets } from '../../../src/config/content/archiveIds';
import { nowSeconds } from './auth';
import { body, HttpError, json } from './http';

const contentId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/;
const browserToken = /^[a-f0-9]{64}$/;

async function hashToken(token: string) {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function targetPublic(env: ConsoleEnv, kind: 'post' | 'resource', id: string) {
	if (kind === 'resource') return Object.prototype.hasOwnProperty.call(archiveThreadTargets, id);
	return Boolean(await env.DB.prepare(
		"SELECT 1 FROM documents WHERE id=?1 AND kind='post' AND state='published' AND access='public' AND base_hash IS NOT NULL",
	).bind('post_' + id).first());
}

type PassageRow = {
	quote_hash: string;
	quote_selector: string;
	count: number;
	liked: number;
};

export async function handlePassageReactions(request: Request, env: ConsoleEnv, url: URL) {
	if (request.method !== 'GET' && request.method !== 'PUT') throw new HttpError(405, '方法不支持。');
	const kind = url.searchParams.get('kind') || '';
	const id = url.searchParams.get('id') || '';
	if ((kind !== 'post' && kind !== 'resource') || !contentId.test(id)) {
		throw new HttpError(400, '文段对象无效。');
	}
	const token = request.headers.get('X-Telysta-Reaction') || '';
	if (token && !browserToken.test(token)) throw new HttpError(400, '点赞标识无效。');
	if (request.method === 'PUT' && !token) throw new HttpError(400, '点赞标识缺失。');

	const limitKey = request.headers.get('CF-Connecting-IP') || 'unknown';
	if (!(await env.REACTION_LIMITER.limit({ key: limitKey })).success) {
		throw new HttpError(429, '操作过于频繁，请稍后重试。');
	}
	if (!(await targetPublic(env, kind, id))) throw new HttpError(404, '文段对象未公开。');

	const anonymousId = token ? await hashToken(token) : '';
	if (request.method === 'GET') {
		const rows = await env.DB.prepare(`
			SELECT a.quote_hash, a.quote_selector, t.count,
				EXISTS(
					SELECT 1 FROM passage_reactions r
					WHERE r.thread_kind=a.thread_kind AND r.thread_id=a.thread_id
					AND r.quote_hash=a.quote_hash AND r.anonymous_id=?3
				) AS liked
			FROM passage_anchors a
			JOIN passage_reaction_totals t
				ON t.thread_kind=a.thread_kind AND t.thread_id=a.thread_id AND t.quote_hash=a.quote_hash
			WHERE a.thread_kind=?1 AND a.thread_id=?2 AND t.count > 0
			ORDER BY t.count DESC, a.created_at ASC
			LIMIT ?4
		`).bind(kind, id, anonymousId, MAX_PASSAGES_PER_THREAD).all<PassageRow>();

		const records = rows.results.flatMap(row => {
			try {
				const quote = readQuote(JSON.parse(row.quote_selector));
				if (!quote) return [];
				return [{ quoteHash: row.quote_hash, quote, count: row.count, liked: Boolean(row.liked) }];
			} catch {
				return [];
			}
		});
		return json({ records });
	}

	const input = await body(request, 4096);
	if (typeof input.liked !== 'boolean') throw new HttpError(400, '称赞状态无效。');
	const quote = readQuote(input.quote);
	if (!quote) throw new HttpError(400, '选文范围无效，单次仅支持同一段落内 2–280 字。');

	const quoteHash = await quoteKeyHash(quote);
	const existing = await env.DB.prepare(
		'SELECT 1 FROM passage_anchors WHERE thread_kind=?1 AND thread_id=?2 AND quote_hash=?3',
	).bind(kind, id, quoteHash).first();

	if (input.liked && !existing) {
		const counts = await env.DB.prepare(`
			SELECT
				(SELECT count(*) FROM passage_anchors a
				 JOIN passage_reaction_totals t
					ON t.thread_kind=a.thread_kind AND t.thread_id=a.thread_id AND t.quote_hash=a.quote_hash
				 WHERE a.thread_kind=?1 AND a.thread_id=?2 AND t.count > 0) AS thread_count,
				(SELECT count(*) FROM passage_anchors a
				 JOIN passage_reaction_totals t
					ON t.thread_kind=a.thread_kind AND t.thread_id=a.thread_id AND t.quote_hash=a.quote_hash
				 WHERE a.thread_kind=?1 AND a.thread_id=?2 AND a.block_index=?3 AND t.count > 0) AS block_count
		`).bind(kind, id, quote.block).first<{ thread_count: number; block_count: number }>();

		if ((counts?.thread_count ?? 0) >= MAX_PASSAGES_PER_THREAD || (counts?.block_count ?? 0) >= MAX_PASSAGES_PER_BLOCK) {
			throw new HttpError(429, '该段落或文章的选文称赞数量已达上限。');
		}
		await env.DB.prepare(
			'INSERT OR IGNORE INTO passage_anchors(thread_kind,thread_id,quote_hash,block_index,quote_selector,created_at) VALUES(?1,?2,?3,?4,?5,?6)',
		).bind(kind, id, quoteHash, quote.block, JSON.stringify(quote), nowSeconds()).run();
	}

	const stateQuery = env.DB.prepare(`
		SELECT
			COALESCE((SELECT count FROM passage_reaction_totals WHERE thread_kind=?1 AND thread_id=?2 AND quote_hash=?3), 0) AS count,
			EXISTS(SELECT 1 FROM passage_reactions WHERE thread_kind=?1 AND thread_id=?2 AND quote_hash=?3 AND anonymous_id=?4) AS liked
	`).bind(kind, id, quoteHash, anonymousId);

	if (input.liked) {
		const [, result] = await env.DB.batch<{ count: number; liked: number }>([
			env.DB.prepare('INSERT OR IGNORE INTO passage_reactions(thread_kind,thread_id,quote_hash,anonymous_id) VALUES(?1,?2,?3,?4)')
				.bind(kind, id, quoteHash, anonymousId),
			stateQuery,
		]);
		const row = result.results[0];
		return json({ quoteHash, quote, count: row.count, liked: Boolean(row.liked) });
	}

	const [, result] = await env.DB.batch<{ count: number; liked: number }>([
		env.DB.prepare('DELETE FROM passage_reactions WHERE thread_kind=?1 AND thread_id=?2 AND quote_hash=?3 AND anonymous_id=?4')
			.bind(kind, id, quoteHash, anonymousId),
		stateQuery,
	]);
	const row = result.results[0];
	return json({ quoteHash, quote, count: row.count, liked: Boolean(row.liked) });
}
