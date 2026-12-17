import { LINK_EXCHANGE_LIMITS } from '../../../shared/contracts/linkExchange';
import { nowSeconds } from './auth';
import { body, HttpError, json } from './http';
import { can, normalizeEmail, type User } from './permissions';

const requestId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const pageSize = 25;
export const LINK_EXCHANGE_DAILY_GLOBAL_LIMIT = 50;
type Field = keyof typeof LINK_EXCHANGE_LIMITS;
type InboxRow = {
	id: string;
	siteName: string;
	siteUrl: string;
	description: string;
	avatarUrl: string | null;
	email: string | null;
	createdAt: number;
	handledAt: number | null;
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
	const contact = readField(data, 'email', '联系邮箱', true);
	const email = contact ? normalizeEmail(contact) : null;
	if (contact && !email) throw new HttpError(400, '请输入有效的联系邮箱。', 'INVALID_FIELD', 'email');

	const existing = await env.DB.prepare('SELECT 1 FROM link_exchange_requests WHERE id = ?').bind(data.id).first();
	if (existing) return json({ submitted: true }, 201);

	const now = nowSeconds();
	const globalKey = `link-exchange:global:${Math.floor(now / 86400)}`;
	const [inserted] = await env.DB.batch([
		env.DB.prepare(`INSERT INTO link_exchange_requests
			(id, site_name, site_url, description, avatar_url, email, created_at)
			SELECT ?, ?, ?, ?, ?, ?, ?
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
		const cursor = url.searchParams.get('before');
		const [beforeTime, beforeId] = cursor?.split(':') ?? [];
		const before = Number(beforeTime);
		if (cursor !== null && (!Number.isSafeInteger(before) || before < 1 || !beforeId || !requestId.test(beforeId) || cursor !== `${before}:${beforeId}`)) {
			throw new HttpError(400, '分页位置无效。');
		}
		const query = `SELECT id, site_name AS siteName, site_url AS siteUrl, description,
			avatar_url AS avatarUrl, email, created_at AS createdAt, handled_at AS handledAt
			FROM link_exchange_requests`;
		const order = ' ORDER BY created_at DESC, id DESC LIMIT ?';
		const statement = cursor === null
			? env.DB.prepare(query + order).bind(pageSize + 1)
			: env.DB.prepare(query + ' WHERE (created_at, id) < (?, ?)' + order).bind(before, beforeId, pageSize + 1);
		const { results } = await statement.all<InboxRow>();
		const requests = results.slice(0, pageSize);
		const last = requests.at(-1);
		return json({ requests, next: results.length > pageSize && last ? `${last.createdAt}:${last.id}` : null });
	}
	if (id && request.method === 'PATCH' && requestId.test(id)) {
		const data = await body(request);
		if (typeof data.handled !== 'boolean') throw new HttpError(400, '处理状态无效。');
		const handledAt = data.handled ? Date.now() : null;
		const { meta } = await env.DB.prepare('UPDATE link_exchange_requests SET handled_at = ? WHERE id = ?')
			.bind(handledAt, id).run();
		if (!meta.changes) throw new HttpError(404, '未找到这封申请。');
		return json({ handledAt });
	}
	throw new HttpError(405, '方法不支持。');
}
