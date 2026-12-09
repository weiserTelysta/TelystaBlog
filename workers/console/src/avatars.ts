import { audit, nowSeconds } from './authTokens';
import { HttpError, json } from './http';
import type { User } from './permissions';

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const AVATAR_DAILY_LIMIT = 10;

const AVATAR_KEY_PATTERN = /^avatars\/([a-f0-9-]{36})\/([a-f0-9-]{36})\.(webp|png|jpg)$/;
const AVATAR_ROUTE_PATTERN = /^\/api\/avatars\/([a-f0-9-]{36})\/([a-f0-9-]{36})\.(webp|png|jpg)$/;

const EXT_TO_MIME: Record<string, string> = {
	webp: 'image/webp',
	png: 'image/png',
	jpg: 'image/jpeg',
};

export function avatarUrlFor(key: string | null | undefined): string | null {
	if (!key || !AVATAR_KEY_PATTERN.test(key)) return null;
	return '/console/api/' + key;
}

export function detectAvatarFormat(bytes: Uint8Array): { ext: 'png' | 'jpg' | 'webp'; mime: string } | null {
	if (bytes.byteLength < 16 || bytes.byteLength > MAX_AVATAR_BYTES) return null;
	// Reject HTML/SVG/XML/script polyglots anywhere in the leading header bytes.
	const headAscii = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(512, bytes.byteLength))).toLowerCase();
	if (/<(?:svg|script|html|iframe|object|embed|!doctype)\b/.test(headAscii)) return null;

	// PNG: 89 50 4E 47 0D 0A 1A 0A
	if (
		bytes[0] === 0x89
		&& bytes[1] === 0x50
		&& bytes[2] === 0x4e
		&& bytes[3] === 0x47
		&& bytes[4] === 0x0d
		&& bytes[5] === 0x0a
		&& bytes[6] === 0x1a
		&& bytes[7] === 0x0a
	) {
		return { ext: 'png', mime: 'image/png' };
	}

	// JPEG: FF D8 FF
	if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return { ext: 'jpg', mime: 'image/jpeg' };
	}

	// WebP: RIFF....WEBP
	if (
		bytes[0] === 0x52
		&& bytes[1] === 0x49
		&& bytes[2] === 0x46
		&& bytes[3] === 0x46
		&& bytes[8] === 0x57
		&& bytes[9] === 0x45
		&& bytes[10] === 0x42
		&& bytes[11] === 0x50
	) {
		return { ext: 'webp', mime: 'image/webp' };
	}

	return null;
}

async function readBoundedBody(request: Request, maxBytes: number): Promise<Uint8Array> {
	const declared = request.headers.get('Content-Length');
	if (declared !== null) {
		const size = Number(declared);
		if (!Number.isSafeInteger(size) || size < 1) {
			await request.body?.cancel().catch(() => {});
			throw new HttpError(400, '图片内容为空。');
		}
		if (size > maxBytes) {
			await request.body?.cancel().catch(() => {});
			throw new HttpError(413, '头像文件不能超过 2 MB。');
		}
	}
	const reader = request.body?.getReader();
	if (!reader) throw new HttpError(400, '图片内容为空。');
	const chunks: Uint8Array[] = [];
	let total = 0;
	try {
		while (true) {
			const part = await reader.read();
			if (part.done) break;
			total += part.value.byteLength;
			if (total > maxBytes) {
				await reader.cancel();
				throw new HttpError(413, '头像文件不能超过 2 MB。');
			}
			chunks.push(part.value);
		}
	} catch (error) {
		if (error instanceof HttpError) throw error;
		throw new HttpError(400, '读取头像文件失败。');
	}
	if (total < 1) throw new HttpError(400, '图片内容为空。');
	const out = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		out.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return out;
}

export async function handleAvatarPublic(request: Request, env: ConsoleEnv, url: URL): Promise<Response> {
	if (request.method !== 'GET' && request.method !== 'HEAD') {
		throw new HttpError(405, '方法不支持。');
	}
	const match = AVATAR_ROUTE_PATTERN.exec(url.pathname);
	if (!match) throw new HttpError(404, '未找到头像。');
	const [, userId, fileId, ext] = match;
	const key = `avatars/${userId}/${fileId}.${ext}`;
	const object = await env.MEDIA_BUCKET.get(key);
	if (!object) throw new HttpError(404, '未找到头像。');
	const headers = new Headers({
		'Content-Type': EXT_TO_MIME[ext] || 'application/octet-stream',
		'Content-Length': String(object.size),
		'Cache-Control': 'public, max-age=31536000, immutable',
		'Content-Disposition': 'inline',
		'X-Content-Type-Options': 'nosniff',
		'Content-Security-Policy': "default-src 'none'; sandbox",
		'Cross-Origin-Resource-Policy': 'same-site',
	});
	if (object.httpEtag) headers.set('ETag', object.httpEtag);
	return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
}

export async function handleProfileAvatar(request: Request, env: ConsoleEnv, user: User): Promise<Response> {
	const now = nowSeconds();
	if (request.method === 'DELETE') {
		const row = await env.DB.prepare('SELECT avatar_key FROM users WHERE id=?1').bind(user.id).first<{ avatar_key: string | null }>();
		const previous = row?.avatar_key ?? null;
		await env.DB.prepare('UPDATE users SET avatar_key=NULL,updated_at=?1 WHERE id=?2').bind(now, user.id).run();
		if (previous && previous.startsWith(`avatars/${user.id}/`)) {
			await env.MEDIA_BUCKET.delete(previous).catch(() => {});
		}
		await audit(env, user.id, 'profile.avatar.delete', user.id);
		return json({ avatarUrl: null });
	}

	if (request.method !== 'PUT') throw new HttpError(405, '方法不支持。');

	const bytes = await readBoundedBody(request, MAX_AVATAR_BYTES);
	const format = detectAvatarFormat(bytes);
	if (!format) {
		throw new HttpError(415, '仅支持 PNG、JPEG、WebP 格式的图片。', 'AVATAR_FORMAT_INVALID');
	}

	const quotaKey = `avatar:${user.id}:${Math.floor(now / 86400)}`;
	const reserved = await env.DB.prepare(
		'INSERT INTO auth_limits(key,count,expires_at) VALUES(?1,1,?2) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<?3 RETURNING count',
	).bind(quotaKey, now + 86400, AVATAR_DAILY_LIMIT).first();
	if (!reserved) {
		throw new HttpError(429, '今日头像更换次数已达上限，请明天再试。');
	}

	const previousRow = await env.DB.prepare('SELECT avatar_key FROM users WHERE id=?1').bind(user.id).first<{ avatar_key: string | null }>();
	const previousKey = previousRow?.avatar_key ?? null;
	const newKey = `avatars/${user.id}/${crypto.randomUUID()}.${format.ext}`;

	try {
		await env.MEDIA_BUCKET.put(newKey, bytes, {
			httpMetadata: {
				contentType: format.mime,
				cacheControl: 'public, max-age=31536000, immutable',
			},
		});
	} catch {
		await env.DB.prepare('UPDATE auth_limits SET count=max(0,count-1) WHERE key=?1').bind(quotaKey).run();
		throw new HttpError(503, '头像上传失败，请稍后重试。');
	}

	try {
		await env.DB.prepare('UPDATE users SET avatar_key=?1,updated_at=?2 WHERE id=?3').bind(newKey, now, user.id).run();
	} catch {
		await env.MEDIA_BUCKET.delete(newKey).catch(() => {});
		await env.DB.prepare('UPDATE auth_limits SET count=max(0,count-1) WHERE key=?1').bind(quotaKey).run();
		throw new HttpError(503, '头像保存失败，请稍后重试。');
	}

	if (previousKey && previousKey !== newKey && previousKey.startsWith(`avatars/${user.id}/`)) {
		await env.MEDIA_BUCKET.delete(previousKey).catch(() => {});
	}

	await audit(env, user.id, 'profile.avatar.update', user.id);
	return json({ avatarUrl: avatarUrlFor(newKey) }, 200);
}
