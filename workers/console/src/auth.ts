import { HttpError, body, json } from './http';
import { initializeOwner, ownerEntry } from './ownerSetup';
import { authenticatedSession, clearSessionCookies, nowSeconds, refreshToken, revokeCookieSession, rotateSession, sessionView } from './authTokens';
import { sendChallenge } from './emailChallenges';
import { handleCredentials, usernameAvailability } from './credentialAuth';
import { handleTotpManagement } from './totp';
export { SESSION_COOKIE, authenticatedSession, cookieSessionRole, sessionUser, sessionView, audit, nowSeconds, refreshToken, sessionToken, tokenHash, randomToken } from './authTokens';

export async function cleanupAuth(env: ConsoleEnv) {
 const now = nowSeconds();
 await env.DB.batch([
  env.DB.prepare('DELETE FROM email_codes WHERE expires_at<?1').bind(now-3600),
  env.DB.prepare('DELETE FROM sessions WHERE absolute_expires_at IS NULL OR absolute_expires_at<=?1').bind(now),
  env.DB.prepare('DELETE FROM auth_limits WHERE expires_at<?1').bind(now),
  env.DB.prepare('DELETE FROM upload_limits WHERE expires_at<?1').bind(now),
  env.DB.prepare('DELETE FROM totp_challenges WHERE expires_at<?1').bind(now-600),
 ]);
}
export async function handleAuth(request: Request, env: ConsoleEnv, path: string, adminEntry = false) {
 const cookies = request.headers.get('Cookie');
 if (path === '/api/auth/session' && request.method === 'GET') {
  const session = await authenticatedSession(env, cookies);
  return json({
   ...sessionView(session?.user ?? null),
   refreshAvailable: !!refreshToken(cookies) && (!session || session.accessExpiresAt <= nowSeconds() + 60),
   entry: adminEntry ? await ownerEntry(env) : {admin:false}
  });
 }
 if (path === '/api/auth/username' && request.method === 'GET') return usernameAvailability(request,env,new URL(request.url).searchParams.get('value') || '',adminEntry);
 if (path === '/api/auth/2fa' && request.method === 'GET') return handleTotpManagement(request, env, path);
 if (request.method !== 'POST') throw new HttpError(405, '方法不支持。');
 if (path === '/api/auth/refresh') {
  const hasRefresh = Boolean(refreshToken(cookies));
  if (hasRefresh) {
   const limited = await env.AUTH_LIMITER.limit({ key: 'refresh:' + (request.headers.get('CF-Connecting-IP') || 'unknown') });
   if (!limited.success) throw new HttpError(429, '尝试较多，请稍后重试。');
  }
  try {
   return await rotateSession(env, cookies);
  } catch (error) {
   if (hasRefresh && error instanceof HttpError && error.status === 401) {
    return clearSessionCookies(env, json({ error: error.message, ...(error.code ? { code: error.code } : {}) }, 401));
   }
   throw error;
  }
 }
 if (path === '/api/auth/logout') {
  await revokeCookieSession(env, cookies);
  return clearSessionCookies(env, json({ok:true}));
 }
 const limited = await env.AUTH_LIMITER.limit({key:request.headers.get('CF-Connecting-IP') || 'unknown'});
 if (!limited.success) throw new HttpError(429, '尝试较多，请稍后重试。');
 const input = await body(request);
 if (path === '/api/auth/owner-setup') { if(!adminEntry)throw new HttpError(404,'未找到接口。');return initializeOwner(request,env,input); }
 if (path === '/api/auth/code') return sendChallenge(request,env,input,adminEntry);
 if (path.startsWith('/api/auth/2fa/')) return handleTotpManagement(request, env, path, input);
 if (path !== '/api/auth/verify') return handleCredentials(request,env,path,input,adminEntry);
 throw new HttpError(410,'请使用用户名与密码登录。','PASSWORD_LOGIN_REQUIRED');
}
