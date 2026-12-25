import { HttpError, json } from './http';
import { ADMIN_EMAIL, normalizeEmail, type User } from './permissions';
import { authenticatedResponse, authenticatedSession, authAudit, clearSessionCookies, nowSeconds, pruneUserSessions, randomToken, sessionInsert, tokenHash, USER_FIELDS } from './authTokens';
import { normalizeUsername } from '../../../shared/contracts/usernames';
import { challengeError, checkChallenge, liveChallenge } from './emailChallenges';
import { hashPassword, passwordInput, verifyPassword } from './passwords';
import { usernameInput } from './usernames';
import { isUserTotpEnabled, verifyAndConsumeUserSecondFactor } from './totp';

type Account = User & { password_hash: string | null; credential_version: number };
const SELECT = `SELECT ${USER_FIELDS},password_hash,(password_hash IS NOT NULL) AS has_password FROM users`;
const invalidLogin = () => new HttpError(401, '用户名、邮箱或密码不正确。', 'LOGIN_INVALID');
function emailInput(input: Record<string, unknown>, admin: boolean) {
 const email = normalizeEmail(input.email);
 if (!email) throw new HttpError(400, '请输入有效邮箱。', 'EMAIL_INVALID', 'email');
 if (admin && email !== ADMIN_EMAIL) throw invalidLogin();
 return email;
}
function only(input: Record<string, unknown>, fields: string[]) {
 if (Object.keys(input).some(field => !fields.includes(field))) throw new HttpError(400, '账户参数无效。');
}
async function account(env: ConsoleEnv, field: 'id'|'email', value: string) {
 return env.DB.prepare(`${SELECT} WHERE ${field}=?1`).bind(value).first<Account>();
}
export async function identityLimit(env: ConsoleEnv, identity: string, kind = 'login', maximum = 10) {
 const now = nowSeconds(), window = Math.floor(now / 60), key = `${kind}:${await tokenHash(identity)}:${window}`;
 const result = await env.DB.prepare('INSERT INTO auth_limits(key,count,expires_at) VALUES(?1,1,?2) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<?3 RETURNING count').bind(key, now+120, maximum).first();
 if (!result) throw new HttpError(429, '尝试较多，请稍后再试。');
}
export async function usernameAvailability(request: Request, env: ConsoleEnv, value: string, adminEntry=false) {
 await identityLimit(env, request.headers.get('CF-Connecting-IP') || 'unknown', 'username', 20);
 let username: string;
 try { username = usernameInput(value,adminEntry?ADMIN_EMAIL:undefined); } catch { return json({ available: false }); }
 const existing = await env.DB.prepare('SELECT id FROM users WHERE username=?1 AND NOT(?2=1 AND email=?3 AND password_hash IS NULL)').bind(username,adminEntry?1:0,ADMIN_EMAIL).first();
 return json({ available: !existing, normalized: username });
}
async function readAfterWrite(env: ConsoleEnv, id: string): Promise<Account> {
 const user = await account(env, 'id', id);
 if (!user) throw new HttpError(409, '账户状态已改变，请重试。');
 return user;
}
function consumeForHash(env: ConsoleEnv, email: string, challenge: string, hash: string, id: string, now: number) {
 return env.DB.prepare('UPDATE email_codes SET used_at=?1 WHERE email=?2 AND challenge_id=?3 AND EXISTS(SELECT 1 FROM users WHERE id=?4 AND password_hash=?5)').bind(now,email,challenge,id,hash);
}
export async function handleCredentials(request: Request, env: ConsoleEnv, path: string, input: Record<string, unknown>, adminEntry: boolean) {
 const now = nowSeconds();
 if (path === '/api/auth/register') {
  only(input, ['email','code','username','password']);
  const email = emailInput(input, adminEntry);
  if(email===ADMIN_EMAIL)throw new HttpError(403,'请在站主控制台设置账户。','OWNER_SETUP_REQUIRED');
  const username = usernameInput(input.username, email), password = passwordInput(input.password);
  const proof = await checkChallenge(env, email, input.code, 'register');
  const existing = await account(env, 'email', email);
  if (existing) throw new HttpError(409, '此邮箱已有账户，请登录或找回密码。', 'ACCOUNT_EXISTS', 'email');
  if (await env.DB.prepare('SELECT id FROM users WHERE username=?1').bind(username).first()) throw new HttpError(409, '这个用户名已被使用，请换一个。', 'USERNAME_TAKEN', 'username');
  const hash = await hashPassword(password, env.AUTH_PEPPER), id = crypto.randomUUID();
  const session = await sessionInsert(env, request, id, 0, now, hash);
  const result = await env.DB.batch([
   env.DB.prepare(`INSERT INTO users(id,email,username,password_hash,email_verified_at,role,status,created_at,updated_at,last_login_at)
    SELECT ?5,?1,?6,?7,?4,?8,'active',?4,?4,?4 WHERE ${liveChallenge}
    AND NOT EXISTS(SELECT 1 FROM users WHERE email=?1 OR username=?6) RETURNING id`)
    .bind(email, proof.challenge_id, 'register', now, id, username, hash, email === ADMIN_EMAIL ? 'admin' : 'viewer'),
   consumeForHash(env, email, proof.challenge_id, hash, id, now), session.statement,
   authAudit(env,id,'auth.register',{sessionHash:await tokenHash(session.token)}),
  ]);
  if (!result[0].results.length) throw new HttpError(409, '用户名、邮箱或验证码状态已改变，请检查后重试。');
  if (result[2].meta.changes !== 1) throw new HttpError(409, '登录状态已改变，请重新登录。');
  return authenticatedResponse(env, await readAfterWrite(env,id), session);
 }
 if (path === '/api/auth/login') {
  only(input, ['identifier','password','remember']);
  if (typeof input.identifier !== 'string' || !input.identifier.trim() || input.identifier.length > 254) throw invalidLogin();
  if (input.remember !== undefined && typeof input.remember !== 'boolean') throw new HttpError(400, '账户参数无效。');
  const persistent = input.remember !== false;
  const identifier = normalizeUsername(input.identifier), password = passwordInput(input.password, false);
  await identityLimit(env, identifier);
  const user = await env.DB.prepare(`${SELECT} WHERE email=?1 OR username=?1`).bind(identifier).first<Account>();
  const valid = await verifyPassword(password, user?.password_hash || null, env.AUTH_PEPPER);
  if (!valid || !user || user.status !== 'active' || user.email_verified_at == null || adminEntry && user.email !== ADMIN_EMAIL) throw invalidLogin();
  if (user.role === 'admin' && await isUserTotpEnabled(env, user.id)) {
   const challengeToken = randomToken();
   const challengeHash = await tokenHash(`totp:${challengeToken}`);
   await env.DB.prepare(
    'INSERT INTO totp_challenges(id,user_id,token_hash,persistent,credential_version,password_hash,attempts,expires_at,used_at,created_at) VALUES(?1,?2,?3,?4,?5,?6,0,?7,NULL,?8)'
   ).bind(crypto.randomUUID(), user.id, challengeHash, persistent ? 1 : 0, user.credential_version, user.password_hash!, now + 300, now).run();
   return json({ totpRequired: true, challengeToken, expiresIn: 300 });
  }
  const session = await sessionInsert(env, request, user.id, user.credential_version, null, user.password_hash!, undefined, persistent);
  // An old password verified immediately before a reset must not create a valid new session.
  const result = await env.DB.batch([
   session.statement,
   env.DB.prepare('UPDATE users SET last_login_at=?1 WHERE id=?2 AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=?3)').bind(now,user.id,await tokenHash(session.token)),
   authAudit(env,user.id,'auth.login.password',{sessionHash:await tokenHash(session.token)}),
  ]);
  if (result[0].meta.changes !== 1) throw invalidLogin();
  await pruneUserSessions(env, user.id);
  return authenticatedResponse(env, await readAfterWrite(env,user.id), session);
 }
 if (path === '/api/auth/login/totp') {
  only(input, ['challengeToken', 'code']);
  if (typeof input.challengeToken !== 'string' || !/^[a-f0-9]{64}$/.test(input.challengeToken)) {
   throw new HttpError(401, '验证已过期，请返回重新输入账号密码。', 'TOTP_CHALLENGE_EXPIRED');
  }
  const challengeHash = await tokenHash(`totp:${input.challengeToken}`);
  await identityLimit(env, `totp-login:${challengeHash}`, 'totp', 8);
  const challenge = await env.DB.prepare(
   'SELECT id,user_id,persistent,credential_version,password_hash,attempts,expires_at,used_at FROM totp_challenges WHERE token_hash=?1'
  ).bind(challengeHash).first<{
   id: string;
   user_id: string;
   persistent: number;
   credential_version: number;
   password_hash: string;
   attempts: number;
   expires_at: number;
   used_at: number | null;
  }>();
  if (!challenge || challenge.used_at !== null || challenge.expires_at <= now || challenge.attempts >= 5) {
   throw new HttpError(401, '验证已过期或尝试次数过多，请重新登录。', 'TOTP_CHALLENGE_EXPIRED');
  }
  const bump = await env.DB.prepare(
   'UPDATE totp_challenges SET attempts=attempts+1 WHERE id=?1 AND used_at IS NULL AND expires_at>?2 AND attempts<5 RETURNING id'
  ).bind(challenge.id, now).first();
  if (!bump) throw new HttpError(401, '验证已过期或尝试次数过多，请重新登录。', 'TOTP_CHALLENGE_EXPIRED');

  const user = await account(env, 'id', challenge.user_id);
  if (!user || user.status !== 'active' || user.credential_version !== challenge.credential_version || user.password_hash !== challenge.password_hash || (adminEntry && user.email !== ADMIN_EMAIL)) {
   throw new HttpError(401, '账户状态已改变，请重新登录。', 'TOTP_CHALLENGE_EXPIRED');
  }
  const verified = await verifyAndConsumeUserSecondFactor(env, user.id, input.code);
  if (!verified) throw new HttpError(401, '两步验证码或备用恢复码不正确，请重试。', 'TOTP_INVALID', 'totp');

  const persistent = challenge.persistent === 1;
  const session = await sessionInsert(env, request, user.id, user.credential_version, null, user.password_hash!, undefined, persistent);
  const sessionHash = await tokenHash(session.token);
  const result = await env.DB.batch([
   env.DB.prepare('UPDATE totp_challenges SET used_at=?1 WHERE id=?2 AND used_at IS NULL RETURNING id').bind(now, challenge.id),
   session.statement,
   env.DB.prepare('UPDATE users SET last_login_at=?1 WHERE id=?2 AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=?3)').bind(now, user.id, sessionHash),
   authAudit(env, user.id, verified.method === 'recovery' ? 'auth.login.recovery' : 'auth.login.totp', { sessionHash }),
  ]);
  if (!result[0].results.length || result[1].meta.changes !== 1) {
   throw new HttpError(401, '验证已失效，请重新登录。', 'TOTP_CHALLENGE_EXPIRED');
  }
  await pruneUserSessions(env, user.id);
  return authenticatedResponse(env, await readAfterWrite(env, user.id), session);
 }
 if (path === '/api/auth/setup') {
  throw new HttpError(410,'请使用密码重置完成账户设置。','PASSWORD_LOGIN_REQUIRED');
 }
 if (path === '/api/auth/reset/verify') {
  only(input, ['email', 'code']);
  const email = emailInput(input, adminEntry);
  const proof = await checkChallenge(env, email, input.code, 'reset');
  const old = await account(env, 'email', email);
  if (!old || old.status !== 'active') throw new HttpError(401, '此账户暂时无法恢复。');
  const resetToken = randomToken();
  const resetHash = await tokenHash(`reset:${resetToken}`);
  const updated = await env.DB.prepare(
   "UPDATE email_codes SET consumed_by=?1,digest='verified',expires_at=?2 WHERE email=?3 AND challenge_id=?4 AND purpose='reset' AND used_at IS NULL AND expires_at>?5 RETURNING challenge_id"
  ).bind(resetHash, now + 600, email, proof.challenge_id, now).first();
  if (!updated) throw challengeError();
  return json({ ok: true, resetToken, needsUsername: !old.username });
 }
 if (path === '/api/auth/reset') {
  only(input, ['email','code','resetToken','password','username']);
  const email = emailInput(input, adminEntry), password = passwordInput(input.password);
  let challengeId: string;
  let resetHash: string | null = null;
  if (typeof input.resetToken === 'string' && input.resetToken) {
   if (!/^[a-f0-9]{64}$/.test(input.resetToken)) throw challengeError();
   resetHash = await tokenHash(`reset:${input.resetToken}`);
   const verified = await env.DB.prepare(
    "SELECT challenge_id FROM email_codes WHERE email=?1 AND purpose='reset' AND consumed_by=?2 AND used_at IS NULL AND expires_at>?3"
   ).bind(email, resetHash, now).first<{ challenge_id: string }>();
   if (!verified) throw challengeError();
   challengeId = verified.challenge_id;
  } else {
   const proof = await checkChallenge(env, email, input.code, 'reset');
   challengeId = proof.challenge_id;
  }
  const old = await account(env, 'email', email);
  if (!old || old.status !== 'active') throw new HttpError(401, '此账户暂时无法恢复。');
  if (!old.username && !input.username) throw new HttpError(409, '请为旧账户设置用户名。', 'USERNAME_REQUIRED', 'username');
  const username = old.username || usernameInput(input.username, old.email);
  if (await env.DB.prepare('SELECT id FROM users WHERE username=?1 AND id<>?2').bind(username,old.id).first()) throw new HttpError(409, '这个用户名已被使用，请换一个。', 'USERNAME_TAKEN', 'username');
  const hash = await hashPassword(password, env.AUTH_PEPPER);
  const proofGuard = resetHash
   ? "EXISTS(SELECT 1 FROM email_codes WHERE email=?1 AND challenge_id=?2 AND purpose=?3 AND consumed_by=?9 AND used_at IS NULL AND expires_at>?4)"
   : liveChallenge;
  const updateStmt = resetHash
   ? env.DB.prepare(`UPDATE users SET username=?5,password_hash=?6,credential_version=credential_version+1,updated_at=?4,email_verified_at=?4
     WHERE email=?1 AND status='active' AND credential_version=?7 AND ${proofGuard}
     AND NOT EXISTS(SELECT 1 FROM users WHERE username=?5 AND id<>?8) RETURNING id`)
     .bind(email,challengeId,'reset',now,username,hash,old.credential_version,old.id,resetHash)
   : env.DB.prepare(`UPDATE users SET username=?5,password_hash=?6,credential_version=credential_version+1,updated_at=?4,email_verified_at=?4
     WHERE email=?1 AND status='active' AND credential_version=?7 AND ${proofGuard}
     AND NOT EXISTS(SELECT 1 FROM users WHERE username=?5 AND id<>?8) RETURNING id`)
     .bind(email,challengeId,'reset',now,username,hash,old.credential_version,old.id);
  const result = await env.DB.batch([
   updateStmt,
   consumeForHash(env,email,challengeId,hash,old.id,now),
   env.DB.prepare('DELETE FROM sessions WHERE user_id=?1 AND EXISTS(SELECT 1 FROM users WHERE id=?1 AND password_hash=?2)').bind(old.id,hash),
   authAudit(env,old.id,'auth.password.reset',{passwordHash:hash}),
  ]);
  if (!result[0].results.length) throw challengeError();
  return clearSessionCookies(env, json({ok:true}));
 }
 if (path === '/api/auth/password') {
  only(input, ['currentPassword','password']);
  const current = await authenticatedSession(env, request.headers.get('Cookie'));
  if (!current) throw new HttpError(401, '请先登录。', 'SESSION_REQUIRED');
  const { user } = current;
  const old = await account(env,'id',user.id), password = passwordInput(input.password);
  if (!old || !await verifyPassword(passwordInput(input.currentPassword,false),old.password_hash,env.AUTH_PEPPER)) throw new HttpError(401,'当前密码不正确。','CURRENT_PASSWORD_INVALID','currentPassword');
  const hash = await hashPassword(password,env.AUTH_PEPPER), version = old.credential_version+1;
  const next = await sessionInsert(env, request, user.id, version, null, hash, undefined, current.remember);
  const result = await env.DB.batch([
   env.DB.prepare('UPDATE users SET password_hash=?1,credential_version=?2,updated_at=?3 WHERE id=?4 AND credential_version=?5 AND password_hash=?6 AND status=\'active\' AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=?7 AND user_id=?4 AND expires_at>?3 AND credential_version=?5) RETURNING id').bind(hash,version,now,user.id,old.credential_version,old.password_hash,current.accessHash),
   env.DB.prepare('DELETE FROM sessions WHERE user_id=?1 AND EXISTS(SELECT 1 FROM users WHERE id=?1 AND password_hash=?2)').bind(user.id,hash),next.statement,
   authAudit(env,user.id,'auth.password.change',{sessionHash:await tokenHash(next.token)}),
  ]);
  if (!result[0].results.length || result[2].meta.changes !== 1) throw new HttpError(409,'账户状态已改变，请重新登录。');
  return authenticatedResponse(env,await readAfterWrite(env,user.id),next);
 }
 throw new HttpError(404,'未找到接口。');
}
