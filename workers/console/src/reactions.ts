import { archiveIds } from '../../../src/config/content/archiveIds';
import { body, HttpError, json } from './http';

const archiveTargets = new Set<string>(Object.values(archiveIds));
const contentId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/;
const browserToken = /^[a-f0-9]{64}$/;

async function hashToken(token: string) {
 const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
 return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function handleReactions(request: Request, env: ConsoleEnv, url: URL) {
 if (request.method !== 'GET' && request.method !== 'PUT') throw new HttpError(405, '方法不支持。');
 const kind = url.searchParams.get('kind') || '';
 const id = url.searchParams.get('id') || '';
 if (!['post', 'ebook', 'gallery', 'resource'].includes(kind) || !contentId.test(id)) {
  throw new HttpError(400, '点赞对象无效。');
 }
 const token = request.headers.get('X-Telysta-Reaction') || '';
 if (token && !browserToken.test(token)) throw new HttpError(400, '点赞标识无效。');
 if (request.method === 'PUT' && !token) throw new HttpError(400, '点赞标识缺失。');

 const limitKey = request.headers.get('CF-Connecting-IP') || 'unknown';
 if (!(await env.REACTION_LIMITER.limit({ key: limitKey })).success) {
  throw new HttpError(429, '操作过于频繁，请稍后重试。');
 }
 const target = kind === 'resource' ? archiveTargets.has(id) : Boolean(await env.DB.prepare(
  "SELECT 1 FROM documents WHERE id=?1 AND kind=?2 AND state='published' AND access='public' AND base_hash IS NOT NULL",
 ).bind(kind + '_' + id, kind).first());
 if (!target) throw new HttpError(404, '点赞对象未公开。');

 const anonymousId = token ? await hashToken(token) : '';
 const state = env.DB.prepare(`SELECT
    COALESCE((SELECT count FROM reaction_totals WHERE kind=?1 AND target_id=?2), 0) AS count,
    EXISTS(SELECT 1 FROM reactions WHERE kind=?1 AND target_id=?2 AND anonymous_id=?3) AS liked`
 ).bind(kind, id, anonymousId);
 if (request.method === 'GET') {
  const row = await state.first<{count:number; liked:number}>();
  return json({ count: row!.count, liked: Boolean(row!.liked) });
 }

 const { liked } = await body(request, 128);
 if (typeof liked !== 'boolean') throw new HttpError(400, '点赞状态无效。');
 const change = liked
  ? 'INSERT OR IGNORE INTO reactions(kind,target_id,anonymous_id) VALUES(?1,?2,?3)'
  : 'DELETE FROM reactions WHERE kind=?1 AND target_id=?2 AND anonymous_id=?3';
 const [, result] = await env.DB.batch<{count:number; liked:number}>([
  env.DB.prepare(change).bind(kind, id, anonymousId), state,
 ]);
 return json({ count: result.results[0].count, liked: Boolean(result.results[0].liked) });
}
