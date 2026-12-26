import { LINK_EXCHANGE_LIMITS } from '../../../shared/contracts/linkExchange';
import { audit, nowSeconds } from './auth';
import { body, HttpError, json } from './http';
import { can, normalizeEmail, type User } from './permissions';

const requestId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;
const VALID_DECISIONS = new Set(['pending', 'accepted', 'rejected']);
export const LINK_EXCHANGE_DAILY_GLOBAL_LIMIT = 50;
type Field = keyof typeof LINK_EXCHANGE_LIMITS;
type Decision = 'pending' | 'accepted' | 'rejected';
type InboxRow = {
	id: string;
	siteName: string;
	siteUrl: string;
	description: string;
	avatarUrl: string | null;
	email: string | null;
	createdAt: number;
	handledAt: number | null;
	decision: Decision;
	decisionNote: string | null;
};

function readField(data: Record<string, unknown>, key: Field, label: string, optional = false) {
	const raw = data[key];
	if (optional && raw === undefined) return '';
	const value = typeof raw === 'string' ? raw.trim() : '';
	if ((!value && (!optional || typeof raw !== 'string')) || value.length > LINK_EXCHANGE_LIMITS[key]) {
		throw new HttpError(400, `请填写有效的${label}，最多 ${LINK_EXCHANGE_LIMITS[key]} 个字符。`, 'INVALID_FIELD', key);
	}
	return value;
}

function readUrl(value: string, key: 'siteUrl' | 'avatarUrl') {
	const url = URL.parse(value);
	if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > LINK_EXCHANGE_LIMITS[key]) {
		throw new HttpError(400, '请输入完整的 HTTP 或 HTTPS 地址。', 'INVALID_FIELD', key);
	}
	return url.href;
}

export async function submitLinkExchange(request: Request, env: ConsoleEnv) {
	const source = request.headers.get('CF-Connecting-IP') || 'unknown';
	const quota = await env.AUTH_LIMITER.limit({ key: `link-exchange:${source}` });
	if (!quota.success) throw new HttpError(429, '提交过于频繁，请稍后再试。');
	const data = await body(request, 8192);
	if (typeof data.id !== 'string' || !requestId.test(data.id)) throw new HttpError(400, '申请编号无效。');
	// Silent honeypot trap: bots filling the off-screen `contact_fax_ext` field get a fake 201 without touching D1 or quota.
	if (typeof data.contact_fax_ext === 'string' && data.contact_fax_ext.trim().length > 0) {
		return json({ submitted: true }, 201);
	}
	const siteName = readField(data, 'siteName', '站点名称');
	const siteUrl = readUrl(readField(data, 'siteUrl', '站点网址'), 'siteUrl');
	const description = readField(data, 'description', '站点简介');
	const avatar = readField(data, 'avatarUrl', '头像地址', true);
	const avatarUrl = avatar ? readUrl(avatar, 'avatarUrl') : null;
	const contact = readField(data, 'email', '联系邮箱', false);
	const email = normalizeEmail(contact);
	if (!email) throw new HttpError(400, '请输入有效的联系邮箱，以便站主回复。', 'INVALID_FIELD', 'email');

	const existing = await env.DB.prepare('SELECT 1 FROM link_exchange_requests WHERE id = ?').bind(data.id).first();
	if (existing) return json({ submitted: true }, 201);

	const now = nowSeconds();
	const globalKey = `link-exchange:global:${Math.floor(now / 86400)}`;
	const [inserted] = await env.DB.batch([
		env.DB.prepare(`INSERT INTO link_exchange_requests
			(id, site_name, site_url, description, avatar_url, email, created_at, decision)
			SELECT ?, ?, ?, ?, ?, ?, ?, 'pending'
			WHERE coalesce((SELECT count FROM auth_limits WHERE key = ?), 0) < ?
			ON CONFLICT(id) DO NOTHING`)
			.bind(data.id, siteName, siteUrl, description, avatarUrl, email, Date.now(), globalKey, LINK_EXCHANGE_DAILY_GLOBAL_LIMIT),
		env.DB.prepare(`INSERT INTO auth_limits(key, count, expires_at)
			SELECT ?, 1, ? WHERE changes() = 1
			ON CONFLICT(key) DO UPDATE SET count = count + 1`)
			.bind(globalKey, now + 86400),
	]);
	if (!inserted.meta.changes) {
		const retried = await env.DB.prepare('SELECT 1 FROM link_exchange_requests WHERE id = ?').bind(data.id).first();
		if (retried) return json({ submitted: true }, 201);
		throw new HttpError(429, '今日友链申请已达上限，请明天再试或通过邮箱联系。');
	}
	return json({ submitted: true }, 201);
}

export async function handleLinkExchangeInbox(request: Request, env: ConsoleEnv, user: User, url: URL, id?: string) {
	if (!can(user, 'site:manage')) throw new HttpError(403, '仅站主可以处理友链申请。');
	if (!id && request.method === 'GET') {
		const statusParam = (url.searchParams.get('status') || '').trim();
		if (statusParam && statusParam !== 'all' && !VALID_DECISIONS.has(statusParam)) {
			throw new HttpError(400, '筛选状态无效。');
		}
		const statusFilter = statusParam && statusParam !== 'all' ? statusParam : '';
		const pageSizeParam = Number(url.searchParams.get('pageSize') || DEFAULT_PAGE_SIZE);
		const pageSize = Number.isSafeInteger(pageSizeParam)
			? Math.min(MAX_PAGE_SIZE, Math.max(5, pageSizeParam))
			: DEFAULT_PAGE_SIZE;

		const cursor = url.searchParams.get('before');
		const selectCols = `SELECT id, site_name AS siteName, site_url AS siteUrl, description,
			avatar_url AS avatarUrl, email, created_at AS createdAt, handled_at AS handledAt,
			decision, decision_note AS decisionNote
			FROM link_exchange_requests`;

		if (cursor !== null) {
			const [beforeTime, beforeId] = cursor.split(':');
			const before = Number(beforeTime);
			if (!Number.isSafeInteger(before) || before < 1 || !beforeId || !requestId.test(beforeId) || cursor !== `${before}:${beforeId}`) {
				throw new HttpError(400, '分页位置无效。');
			}
			const where = statusFilter
				? ' WHERE decision = ?1 AND (created_at, id) < (?2, ?3)'
				: ' WHERE (created_at, id) < (?1, ?2)';
			const binds = statusFilter ? [statusFilter, before, beforeId, pageSize + 1] : [before, beforeId, pageSize + 1];
			const { results } = await env.DB.prepare(selectCols + where + ' ORDER BY created_at DESC, id DESC LIMIT ?')
				.bind(...binds).all<InboxRow>();
			const requests = results.slice(0, pageSize);
			const last = requests.at(-1);
			return json({ requests, next: results.length > pageSize && last ? `${last.createdAt}:${last.id}` : null });
		}

		const pageParam = Number(url.searchParams.get('page') || 1);
		if (!Number.isSafeInteger(pageParam) || pageParam < 1 || pageParam > 4000) {
			throw new HttpError(400, '页码无效。');
		}
		const offset = (pageParam - 1) * pageSize;
		const where = statusFilter ? ' WHERE decision = ?1' : '';
		const listStmt = statusFilter
			? env.DB.prepare(selectCols + where + ' ORDER BY created_at DESC, id DESC LIMIT ?2 OFFSET ?3').bind(statusFilter, pageSize + 1, offset)
			: env.DB.prepare(selectCols + ' ORDER BY created_at DESC, id DESC LIMIT ?1 OFFSET ?2').bind(pageSize + 1, offset);
		const countStmt = statusFilter
			? env.DB.prepare('SELECT count(*) AS count FROM link_exchange_requests WHERE decision = ?1').bind(statusFilter)
			: env.DB.prepare('SELECT count(*) AS count FROM link_exchange_requests');
		const [listRes, countRes] = await env.DB.batch([listStmt, countStmt]);
		const rawRows = listRes.results as InboxRow[];
		const requests = rawRows.slice(0, pageSize);
		const last = requests.at(-1);
		const total = Number((countRes.results[0] as { count: number } | undefined)?.count || 0);
		return json({
			requests,
			total,
			page: pageParam,
			pageSize,
			next: rawRows.length > pageSize && last ? `${last.createdAt}:${last.id}` : null,
		});
	}
	if (id && request.method === 'PATCH' && requestId.test(id)) {
		const data = await body(request);
		let decision: Decision | null = null;
		if (typeof data.decision === 'string' && VALID_DECISIONS.has(data.decision)) {
			decision = data.decision as Decision;
		} else if (typeof data.handled === 'boolean') {
			decision = data.handled ? 'accepted' : 'pending';
		}
		if (!decision) throw new HttpError(400, '处理状态无效。');
		let decisionNote: string | null = null;
		if (data.note !== undefined && data.note !== null) {
			if (typeof data.note !== 'string') throw new HttpError(400, '备注格式无效。');
			const trimmed = data.note.trim();
			if (trimmed.length > 300) throw new HttpError(400, '备注最多 300 个字符。');
			decisionNote = trimmed || null;
		}
		const handledAt = decision === 'pending' ? null : Date.now();
		const { meta } = await env.DB.prepare(
			'UPDATE link_exchange_requests SET decision = ?1, decision_note = ?2, handled_at = ?3 WHERE id = ?4',
		).bind(decision, decision === 'pending' ? null : decisionNote, handledAt, id).run();
		if (!meta.changes) throw new HttpError(404, '未找到这封申请。');
		await audit(env, user.id, `link_exchange.${decision}`, id);
		return json({ decision, decisionNote: decision === 'pending' ? null : decisionNote, handledAt });
	}
	throw new HttpError(405, '方法不支持。');
}
