import { DurableObject } from 'cloudflare:workers';

const DAY = 86_400_000;
const SHANGHAI = 8 * 3_600_000;
const GIB = 1024 ** 3;

export const ANONYMOUS_DOWNLOAD_LIMIT = 10;
export const ANONYMOUS_BYTE_LIMIT = GIB;
export const ACCOUNT_BYTE_LIMIT = 4 * GIB;

export function downloadDay(now = Date.now()) {
 const day = Math.floor((now + SHANGHAI) / DAY);
 return { day, resetAt: (day + 1) * DAY - SHANGHAI };
}

/** A private, globally coordinated object per quota identity and calendar day. */
export class AnonymousDownloads extends DurableObject<LibraryGatewayEnv> {
 async acquire(key: string, resetAt: number, bytes: number, signedIn: boolean) {
  const now = Date.now();
  if (
   !key.startsWith('books/') || !Number.isSafeInteger(resetAt) || resetAt <= now || resetAt > now + DAY ||
   !Number.isSafeInteger(bytes) || bytes < 0
  ) throw new Error('Invalid quota request');

  const storage = this.ctx.storage;
  const byteLimit = signedIn ? ACCOUNT_BYTE_LIMIT : ANONYMOUS_BYTE_LIMIT;
  if (await storage.getAlarm() !== resetAt) await storage.setAlarm(resetAt);
  return storage.transactionSync(() => {
   const usedBytes = storage.kv.get<number>('bytes') ?? 0;
   let fileCount = 0;
   let newFile = false;
   if (!signedIn) {
    const sql = storage.sql;
    // Keep the existing table so an upgrade does not reset today's distinct files.
    sql.exec('CREATE TABLE IF NOT EXISTS downloads (asset TEXT PRIMARY KEY)');
    newFile = sql.exec('SELECT asset FROM downloads WHERE asset=?', key).toArray().length === 0;
    fileCount = sql.exec<{ count: number }>('SELECT count(*) AS count FROM downloads').one().count;
   }
   if (newFile && fileCount >= ANONYMOUS_DOWNLOAD_LIMIT) {
    return { allowed: false, kind: 'file' as const, remaining: 0, resetAt };
   }
   if (bytes > byteLimit - usedBytes) {
    return { allowed: false, kind: 'bytes' as const, remaining: ANONYMOUS_DOWNLOAD_LIMIT - fileCount, resetAt };
   }
   if (newFile) {
    storage.sql.exec('INSERT INTO downloads(asset) VALUES (?)', key);
    fileCount++;
   }
   storage.kv.put('bytes', usedBytes + bytes);
   return { allowed: true, remaining: ANONYMOUS_DOWNLOAD_LIMIT - fileCount, resetAt };
  });
 }

 async alarm() { await this.ctx.storage.deleteAll(); }
}

export async function reserveDownload(request: Request, env: LibraryGatewayEnv, key: string, bytes: number, accountId: string | null) {
 // Trust only Cloudflare's edge-supplied address, never forwarding headers supplied by callers.
 const ip = request.headers.get('CF-Connecting-IP')?.trim().toLowerCase();
 if ((!accountId && (!ip || ip.length > 64)) || !env.ANONYMOUS_QUOTA_SECRET) throw new Error('Download quota is unavailable');
 const { day, resetAt } = downloadDay();
 const identity = accountId ? `${day}:account:${accountId}` : `${day}:${ip}`;
 const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.ANONYMOUS_QUOTA_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
 const digest = new Uint8Array(await crypto.subtle.sign('HMAC', secret, new TextEncoder().encode(identity)));
 const name = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
 return env.ANONYMOUS_DOWNLOADS.getByName(name).acquire(key, resetAt, bytes, accountId !== null);
}
