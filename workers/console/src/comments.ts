import { readQuote } from '../../../shared/contracts/quoteSelector';
import { archiveThreadTargets } from '../../../src/config/content/archiveIds';
import { nowSeconds, refreshToken } from './auth';
import { avatarUrlFor } from './avatars';
import { body, HttpError, json } from './http';
import { can, publicDisplayName, type User } from './permissions';

type Thread =
	| { table: 'comments'; id: string; kind: 'post' | 'ebook'; title: string; access: string; state: string; base_hash: string | null }
	| { table: 'resource_comments'; id: string; kind: 'resource'; title: string; access: 'public'; state: 'published'; base_hash: 'archive' };

type CommentRow = {
	id: string;
	document_id?: string;
	thread_id?: string;
	author_id: string;
	parent_id: string | null;
	body: string;
	quote_selector: string | null;
	state: 'visible' | 'hidden' | 'deleted';
	created_at: number;
	updated_at: number;
	display_name: string | null;
	username: string | null;
	avatar_key?: string | null;
	parent_username?: string | null;
	parent_author_id?: string | null;
	parent_display_name?: string | null;
	reply_to_id?: string | null;
	reply_to_author_id?: string | null;
	reply_to_display_name?: string | null;
	reply_to_username?: string | null;
};

function moderationAudit(env: ConsoleEnv, actor: string, action: string, target: string) {
	return env.DB.prepare('INSERT INTO audit_events(id,actor_id,action,target_id,created_at) VALUES(?1,?2,?3,?4,?5)')
		.bind(crypto.randomUUID(), actor, action, target, nowSeconds());
}

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/;

function message(value: unknown) {
	if (typeof value !== 'string' || !value.trim() || [...value.trim()].length > 4000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
		throw new HttpError(400, '评论应为1–4000个字符。');
	}
	return value.trim();
}

function signedIn(user: User | null): asserts user is User {
	if (!user || user.status !== 'active' || user.email_verified_at == null) {
		throw new HttpError(401, '请先验证邮箱。', 'SESSION_REQUIRED');
	}
}

function writeOrigin(request: Request, env: ConsoleEnv) {
	const allowed: readonly string[] = [env.SITE_ORIGIN, env.CONSOLE_ORIGIN];
	if (!allowed.includes(request.headers.get('Origin') || '')) throw new HttpError(403, '请求来源无效。');
}

async function resolveThread(env: ConsoleEnv, kind: string, rawId: string, user: User | null): Promise<Thread> {
	if (kind === 'resource') {
		const meta = (archiveThreadTargets as Record<string, { path: string; title: string }>)[rawId];
		if (!meta) throw new HttpError(404, '此讨论暂时不可访问。');
		return { table: 'resource_comments', id: rawId, kind: 'resource', title: meta.title, access: 'public', state: 'published', base_hash: 'archive' };
	}
	const record = await env.DB.prepare("SELECT id,kind,title,access,state,base_hash FROM documents WHERE id=?1 AND kind IN ('post','ebook')")
		.bind(kind + '_' + rawId)
		.first<{ id: string; kind: 'post' | 'ebook'; title: string; access: string; state: string; base_hash: string | null }>();
	if (!record || (record.state !== 'published' && !record.base_hash && !can(user, 'site:manage')) || (record.access === 'protected' && !can(user, 'restricted:read'))) {
		throw new HttpError(404, '此讨论暂时不可访问。');
	}
	return { table: 'comments', ...record };
}

/** Atomic rolling window: concurrent requests cannot reserve more than ten slots. */
async function reserve(env: ConsoleEnv, user: User) {
	const now = nowSeconds();
	const reserved = await env.DB.prepare(
		"INSERT INTO comment_limits(user_id,timestamps) VALUES(?1,json_array(?2)) ON CONFLICT(user_id) DO UPDATE SET timestamps=(SELECT json_group_array(value) FROM (SELECT value FROM json_each(comment_limits.timestamps) WHERE CAST(value AS INTEGER)>?3 UNION ALL SELECT ?2)) WHERE (SELECT count(*) FROM json_each(comment_limits.timestamps) WHERE CAST(value AS INTEGER)>?3)<10 RETURNING user_id",
	).bind(user.id, now, now - 60).first();
	if (!reserved) throw new HttpError(429, '每分钟最多发表10条评论，请稍后再试。');
}

function publicComment(row: CommentRow, user: User | null) {
	return {
		id: row.id,
		body: row.body,
		parentId: row.parent_id,
		replyToId: row.reply_to_id ?? null,
		quote: row.quote_selector ? readQuote(JSON.parse(row.quote_selector)) : null,
		parentAuthorName: row.parent_author_id
			? publicDisplayName({ id: row.parent_author_id, display_name: row.parent_display_name, username: row.parent_username })
			: null,
		replyToAuthorName: row.reply_to_id && row.reply_to_author_id
			? publicDisplayName({ id: row.reply_to_author_id, display_name: row.reply_to_display_name, username: row.reply_to_username })
			: null,
		authorName: publicDisplayName({ id: row.author_id, display_name: row.display_name, username: row.username }),
		authorAvatarUrl: avatarUrlFor(row.avatar_key),
		createdAt: row.created_at,
		updatedAt: row.updated_at,
		canEdit: user?.id === row.author_id && row.state === 'visible',
		canDelete: user?.id === row.author_id || can(user, 'content:review'),
	};
}

const selected = 'c.*,u.display_name,u.username,u.avatar_key,p.author_id AS parent_author_id,pu.display_name AS parent_display_name,pu.username AS parent_username,rt.author_id AS reply_to_author_id,rtu.display_name AS reply_to_display_name,rtu.username AS reply_to_username';

export async function handleComments(request: Request, env: ConsoleEnv, user: User | null, url: URL) {
	if (request.method !== 'GET') writeOrigin(request, env);

	if (url.pathname === '/api/comments/manage') {
		signedIn(user);
		if (!can(user, 'content:review')) throw new HttpError(403, '没有评论管理权限。');
		if (request.method !== 'GET') throw new HttpError(405, '方法不支持。');
		const state = url.searchParams.get('state') || '';
		const query = (url.searchParams.get('q') || '').trim().slice(0, 100);
		const page = Number(url.searchParams.get('page') || 1);
		if (!['', 'all', 'visible', 'hidden'].includes(state) || !Number.isSafeInteger(page) || page < 1 || page > 4000) {
			throw new HttpError(400, '筛选条件无效。');
		}
		const restricted = can(user, 'restricted:read') ? 1 : 0;
		const docClause = "c.state<>'deleted' AND (?1 IN ('','all') OR c.state=?1) AND (instr(c.body,?2)>0 OR instr(d.title,?2)>0) AND (d.access='public' OR ?3=1)";
		const resClause = "c.state<>'deleted' AND (?1 IN ('','all') OR c.state=?1) AND (instr(c.body,?2)>0 OR instr(c.thread_id,?2)>0)";
		const docQuery = `SELECT c.id,c.body,c.author_id,c.parent_id,c.state,c.created_at,c.updated_at,u.display_name,u.username,d.kind AS thread_kind,substr(c.document_id,length(d.kind)+2) AS thread_id,d.title AS thread_title FROM comments c JOIN documents d ON d.id=c.document_id JOIN users u ON u.id=c.author_id WHERE ${docClause}`;
		const resQuery = `SELECT c.id,c.body,c.author_id,c.parent_id,c.state,c.created_at,c.updated_at,u.display_name,u.username,'resource' AS thread_kind,c.thread_id AS thread_id,c.thread_id AS thread_title FROM resource_comments c JOIN users u ON u.id=c.author_id WHERE ${resClause}`;
		const records = await env.DB.prepare(
			`SELECT * FROM (${docQuery} UNION ALL ${resQuery}) ORDER BY created_at DESC,id DESC LIMIT 25 OFFSET ?4`,
		).bind(state, query, restricted, (page - 1) * 25).all<CommentRow & { thread_kind: string; thread_id: string; thread_title: string }>();
		const count = await env.DB.prepare(
			`SELECT ((SELECT count(*) FROM comments c JOIN documents d ON d.id=c.document_id WHERE ${docClause}) + (SELECT count(*) FROM resource_comments c WHERE ${resClause})) AS count`,
		).bind(state, query, restricted).first<{ count: number }>();

		return json({
			records: records.results.map(row => ({
				id: row.id,
				body: row.body,
				authorName: publicDisplayName({ id: row.author_id, display_name: row.display_name, username: row.username }),
				threadKind: row.thread_kind,
				threadId: row.thread_id,
				threadTitle: row.thread_kind === 'resource'
					? ((archiveThreadTargets as Record<string, { title: string }>)[row.thread_id]?.title ?? row.thread_title)
					: row.thread_title,
				state: row.state,
				parentId: row.parent_id,
				createdAt: row.created_at,
				updatedAt: row.updated_at,
			})),
			total: count?.count || 0,
			page,
			pageSize: 25,
		});
	}

	if (url.pathname === '/api/comments') {
		const kind = url.searchParams.get('kind') || '';
		const id = url.searchParams.get('id') || '';
		if (!['post', 'ebook', 'resource'].includes(kind) || !ID.test(id)) {
			throw new HttpError(400, '讨论编号无效。');
		}
		if (request.method === 'GET') {
			const document = await resolveThread(env, kind, id, user);
			const table = document.table;
			const keyCol = table === 'comments' ? 'document_id' : 'thread_id';
			const cursor = url.searchParams.get('before') || '';
			const match = cursor ? /^(\d{1,12})\.([a-f0-9-]{36})$/.exec(cursor) : null;
			if (cursor && !match) throw new HttpError(400, '分页位置无效。');
			const before = match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
			const beforeId = match?.[2] || 'z';
			const joined = `${table} c JOIN users u ON u.id=c.author_id LEFT JOIN ${table} p ON p.id=c.parent_id LEFT JOIN users pu ON pu.id=p.author_id LEFT JOIN ${table} rt ON rt.id=c.reply_to_id LEFT JOIN users rtu ON rtu.id=rt.author_id`;
			const publicWhere = `c.${keyCol}=?1 AND c.state='visible' AND (c.parent_id IS NULL OR p.state='visible')`;
			const records = await env.DB.prepare(
				`SELECT ${selected} FROM ${joined} WHERE ${publicWhere} AND (c.created_at<?2 OR (c.created_at=?2 AND c.id<?3)) ORDER BY c.created_at DESC,c.id DESC LIMIT 21`,
			).bind(document.id, before, beforeId).all<CommentRow>();
			const page = records.results.slice(0, 20);
			const last = page.at(-1);
			const refreshAvailable = !user && Boolean(refreshToken(request.headers.get('Cookie')));
			return json({
				records: page.map(row => publicComment(row, user)),
				nextCursor: records.results.length > 20 && last ? `${last.created_at}.${last.id}` : null,
				viewer: user ? { id: user.id, displayName: publicDisplayName(user), avatarUrl: avatarUrlFor(user.avatar_key) } : null,
				refreshAvailable,
			});
		}
		if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
		signedIn(user);
		const document = await resolveThread(env, kind, id, user);
		const table = document.table;
		const keyCol = table === 'comments' ? 'document_id' : 'thread_id';
		const input = await body(request, 20000);
		const text = message(input.body);
		let parent: string | null = null;
		let replyTo: string | null = null;
		if (input.parentId !== undefined && input.parentId !== null) {
			if (typeof input.parentId !== 'string' || !/^[a-f0-9-]{36}$/.test(input.parentId)) {
				throw new HttpError(400, '回复对象无效。');
			}
			const original = await env.DB.prepare(`SELECT id,parent_id FROM ${table} WHERE id=?1 AND ${keyCol}=?2 AND state='visible'`)
				.bind(input.parentId, document.id)
				.first<{ id: string; parent_id: string | null }>();
			if (!original) throw new HttpError(400, '请回复一条仍可见的评论。');
			if (original.parent_id) {
				const root = await env.DB.prepare(`SELECT id,parent_id FROM ${table} WHERE id=?1 AND ${keyCol}=?2 AND state='visible'`)
					.bind(original.parent_id, document.id)
					.first<{ id: string; parent_id: string | null }>();
				if (!root || root.parent_id) throw new HttpError(400, '请回复一条仍可见的评论。');
				parent = root.id;
				replyTo = original.id;
			} else {
				parent = original.id;
			}
		}
		const quote = input.quote == null ? null : readQuote(input.quote);
		if (input.quote != null && (!quote || parent || (document.kind !== 'post' && document.kind !== 'resource'))) {
			throw new HttpError(400, '引用范围无效。');
		}
		await reserve(env, user);
		const commentId = crypto.randomUUID();
		const now = nowSeconds();
		await env.DB.prepare(
			`INSERT INTO ${table}(id,${keyCol},author_id,parent_id,reply_to_id,body,state,created_at,updated_at,quote_selector) VALUES(?1,?2,?3,?4,?5,?6,'visible',?7,?7,?8)`,
		).bind(commentId, document.id, user.id, parent, replyTo, text, now, quote ? JSON.stringify(quote) : null).run();
		return json({ ok: true, id: commentId }, 201);
	}

	const id = /^\/api\/comments\/([a-f0-9-]{36})$/.exec(url.pathname)?.[1];
	if (!id) throw new HttpError(404, '未找到评论。');
	signedIn(user);

	let table: 'comments' | 'resource_comments' = 'comments';
	let current = await env.DB.prepare("SELECT c.*,u.display_name,u.username FROM comments c JOIN users u ON u.id=c.author_id WHERE c.id=?1 AND c.state<>'deleted'")
		.bind(id)
		.first<CommentRow>();
	if (current) {
		const sep = current.document_id!.indexOf('_');
		await resolveThread(env, current.document_id!.slice(0, sep), current.document_id!.slice(sep + 1), user);
	} else {
		table = 'resource_comments';
		current = await env.DB.prepare("SELECT c.*,u.display_name,u.username FROM resource_comments c JOIN users u ON u.id=c.author_id WHERE c.id=?1 AND c.state<>'deleted'")
			.bind(id)
			.first<CommentRow>();
		if (!current) throw new HttpError(404, '未找到评论。');
		await resolveThread(env, 'resource', current.thread_id!, user);
	}

	if (request.method === 'DELETE') {
		if (current.author_id !== user.id && !can(user, 'content:review')) throw new HttpError(403, '只能删除自己的评论。');
		await env.DB.batch([
			env.DB.prepare(`UPDATE ${table} SET state='deleted',body='',quote_selector=NULL,updated_at=?1 WHERE id=?2`).bind(nowSeconds(), id),
			moderationAudit(env, user.id, 'comments.delete', id),
		]);
		return json({ ok: true });
	}
	if (request.method !== 'PATCH') throw new HttpError(405, '方法不支持。');
	const input = await body(request, 20000);
	if (Object.keys(input).length !== 1) throw new HttpError(400, '请单独修改评论内容或可见状态。');
	if ('state' in input) {
		if (!can(user, 'content:review')) throw new HttpError(403, '没有评论管理权限。');
		if (typeof input.state !== 'string' || !['visible', 'hidden'].includes(input.state)) throw new HttpError(400, '评论状态无效。');
		await env.DB.batch([
			env.DB.prepare(`UPDATE ${table} SET state=?1,updated_at=?2 WHERE id=?3`).bind(input.state, nowSeconds(), id),
			moderationAudit(env, user.id, 'comments.' + (input.state === 'hidden' ? 'hide' : 'restore'), id),
		]);
	} else {
		if (current.author_id !== user.id || current.state !== 'visible') throw new HttpError(403, '只能编辑自己仍可见的评论。');
		const text = message(input.body);
		await reserve(env, user);
		await env.DB.prepare(`UPDATE ${table} SET body=?1,updated_at=?2 WHERE id=?3 AND state='visible'`).bind(text, nowSeconds(), id).run();
	}
	return json({ ok: true });
}
