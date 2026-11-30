import bundledCatalog from './catalog.generated.json';
import { reserveDownload, ANONYMOUS_DOWNLOAD_LIMIT } from './downloadQuota';
export { AnonymousDownloads } from './downloadQuota';

const FILE_ROBOTS = [
  '# Use Telysta book detail pages for search and discovery.',
  'User-agent: *',
  'Disallow: /books/',
  'Disallow: /api/',
  '',
].join('\n');
type Book = {
  id: string; title: string; authors: string[]; access: 'public' | 'protected';
  href: string; cover?: string; files: { href: string; format: string; bytes?: number }[];
  [key: string]: unknown;
};
let catalogCache: { key: string; books: Book[]; assets: Map<string, boolean> } | undefined;
async function authenticated(request: Request, env: LibraryGatewayEnv) {
  const cookie = request.headers.get('Cookie');
  if (!cookie?.includes('__Secure-telysta-session=')) return { accountId: null, restricted: false };
  try {
    const session = await env.AUTH_SERVICE.session(cookie);
    return { accountId: session.user?.id ?? null, restricted: session.restricted === true };
  } catch { return { accountId: null, restricted: false }; }
}
function assetKey(href: string) {
  const url = new URL(href);
  if (url.origin !== 'https://library-files.telysta.com') throw new Error('Unexpected asset origin');
  const key = decodeURIComponent(url.pathname.slice(1));
  if (!/^(books|covers)\//.test(key) || key.includes('\\') || key.split('/').includes('..')) throw new Error('Unexpected asset key');
  return key;
}
async function catalog(env: LibraryGatewayEnv) {
  if (catalogCache?.key === env.CATALOG_KEY) return catalogCache;
  const books = bundledCatalog as Book[];
  if (!Array.isArray(books) || books.length > 10000) throw new Error('Invalid catalog');
  const assets = new Map<string, boolean>();
  for (const book of books) {
    if (!['public', 'protected'].includes(book.access) || !Array.isArray(book.files)) throw new Error('Invalid access policy');
    for (const file of book.files) {
      const key = assetKey(file.href), restricted = book.access === 'protected';
      // A shared object must remain protected if any record requires protection.
      assets.set(key, (assets.get(key) ?? false) || restricted);
    }
    if (book.cover) {
      const key = assetKey(book.cover);
      // A cover already used by a public book is a public image.
      assets.set(key, (assets.get(key) ?? true) && book.access === 'protected');
    }
  }
  catalogCache = { key: env.CATALOG_KEY, books, assets };
  return catalogCache;
}
function byteRange(value: string, size: number): { offset: number; length: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) { const length = Math.min(size, Number(match[2])); return length > 0 ? { offset: size - length, length } : null; }
  const offset = Number(match[1]), end = match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return Number.isSafeInteger(offset) && offset >= 0 && offset <= end ? { offset, length: end - offset + 1 } : null;
}

export default {
  async fetch(request, env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const allowed = env.ALLOWED_ORIGINS.split(',').map(value => value.trim());
    const headers = new Headers({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Vary': 'Origin, Cookie' });
    if (origin && !allowed.includes(origin)) return new Response('Forbidden', { status: 403, headers });
    if (origin) {
      headers.set('Access-Control-Allow-Origin', origin); headers.set('Access-Control-Allow-Credentials', 'true');
      headers.set('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, ETag, Retry-After, X-Download-Limit, X-Download-Remaining, X-Download-Reset');
    }
    const json = (body: unknown, status = 200) => { headers.delete('Content-Length'); headers.delete('Content-Range'); headers.set('Cache-Control', 'no-store'); headers.set('Content-Type', 'application/json; charset=utf-8'); return new Response(JSON.stringify(body), { status, headers }); };
    try {
      if (request.method === 'OPTIONS') {
        if (!origin) return new Response(null, { status: 403, headers });
        headers.set('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS'); headers.set('Access-Control-Allow-Headers', 'Content-Type, Range, If-Range, If-None-Match');
        return new Response(null, { status: 204, headers });
      }
      const url = new URL(request.url);
      if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405, headers });
      if (url.pathname === '/robots.txt') {
        headers.set('Content-Type', 'text/plain; charset=utf-8');
        headers.set('Cache-Control', 'public, max-age=300');
        return new Response(request.method === 'HEAD' ? null : FILE_ROBOTS, { headers });
      }
      if (url.pathname === '/api/catalog-export') {
        // Decoy only. Log a request identifier for correlation without logging credentials or source IPs.
        console.warn(JSON.stringify({ event: 'library_catalog_probe', ray: request.headers.get('CF-Ray') }));
        headers.set('X-Robots-Tag', 'noindex');
        return new Response(request.method === 'HEAD' ? null : 'Not found', { status: 404, headers });
      }
      const session = await authenticated(request, env), unlocked = session.restricted;
      if (url.pathname === '/api/session' && request.method === 'GET') return json({ authenticated: unlocked });
      const manifest = await catalog(env);
      if (url.pathname === '/api/catalog') return json(manifest.books.filter(book => unlocked || book.access === 'public'));
      let key; try { key = decodeURIComponent(url.pathname.slice(1)); } catch { return new Response(null, { status: 400, headers }); }
      const restricted = manifest.assets.get(key);
      if (restricted === undefined) return new Response('Not found', { status: 404, headers });
      const isBook = key.startsWith('books/');
      if (isBook) headers.set('X-Robots-Tag', 'noindex');
      if (restricted && !unlocked) return new Response('请先解锁书室。', { status: 401, headers });
      const rangeHeader = request.headers.get('Range'), ifRange = request.headers.get('If-Range');
      const ifNoneMatch = request.headers.get('If-None-Match');
      // A plain cover GET can take both metadata and the stream from the same R2 read.
      const directCoverRead = !isBook && request.method === 'GET' && rangeHeader === null && ifNoneMatch === null;
      const cover = directCoverRead ? await env.LIBRARY_BUCKET.get(key) : null;
      const head = directCoverRead ? cover : await env.LIBRARY_BUCKET.head(key);
      if (!head) return new Response('Not found', { status: 404, headers });
      head.writeHttpMetadata(headers); headers.set('ETag', head.httpEtag); headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', !restricted && key.startsWith('covers/') ? 'public, max-age=31536000, immutable' : 'private, no-store');
      headers.set('Content-Security-Policy', `frame-ancestors ${allowed.filter(value => value.startsWith('https://')).join(' ') || "'none'"}`);
      if (ifNoneMatch?.split(',').map(value => value.trim()).includes(head.httpEtag)) return new Response(null, { status: 304, headers });
      let range: ReturnType<typeof byteRange> = null;
      if (rangeHeader && (!ifRange || ifRange === head.httpEtag)) {
        range = byteRange(rangeHeader, head.size);
        if (!range) { headers.set('Content-Range', `bytes */${head.size}`); return new Response(null, { status: 416, headers }); }
        headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${head.size}`);
      }
      const bytes = range?.length ?? head.size;
      headers.set('Content-Length', String(bytes));
      if (url.searchParams.get('download') === '1') headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(key.split('/').at(-1)!)}`);
      else if (key.toLowerCase().endsWith('.pdf')) {
        headers.set('Content-Type', 'application/pdf');
        headers.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(key.split('/').at(-1)!)}`);
      }
      if (request.method === 'HEAD') return new Response(null, { status: range ? 206 : 200, headers });
      const object = cover ?? await env.LIBRARY_BUCKET.get(key, range ? { range } : undefined);
      if (!object) return new Response(null, { status: 404, headers });
      if (isBook) {
        try {
          if (object.etag !== head.etag) throw new Error('File changed while opening it');
          const quota = await reserveDownload(request, env, key, bytes, session.accountId);
          if (!session.accountId) {
            headers.set('X-Download-Limit', String(ANONYMOUS_DOWNLOAD_LIMIT));
            headers.set('X-Download-Remaining', String(quota.remaining));
          }
          headers.set('X-Download-Reset', String(Math.ceil(quota.resetAt / 1000)));
          if (!quota.allowed) {
            await object.body.cancel();
            headers.set('Retry-After', String(Math.max(1, Math.ceil((quota.resetAt - Date.now()) / 1000))));
            headers.delete('Content-Disposition');
            if (quota.kind === 'bytes') {
              console.warn(JSON.stringify({ event: 'library_transfer_limit', signedIn: !!session.accountId }));
              return json({ error: '今日书籍传输额度不足，北京时间零点恢复。 Daily transfer limit reached.', code: 'library_transfer_limit', resetAt: quota.resetAt }, 429);
            }
            return json({ error: '未登录访客每天最多获取10个不同文件，额度于北京时间零点恢复。 Anonymous daily download limit reached.', code: 'anonymous_download_limit', resetAt: quota.resetAt }, 429);
          }
        } catch (error) { await object.body.cancel(); throw error; }
      }
      return new Response(object.body, { status: range ? 206 : 200, headers });
    } catch {
      console.error(JSON.stringify({ event: 'library_gateway_error' }));
      return json({ error: '书室服务暂时不可用。' }, 503);
    }
  },
} satisfies ExportedHandler<LibraryGatewayEnv>;
