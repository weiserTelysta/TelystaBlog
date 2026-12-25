import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import { browserTestOrigin } from '../../scripts/browser-test-address.mjs';
const require=createRequire(path.resolve('workers/console/package.json'));
const {Miniflare,convertV4MiniflareOptions}=require('miniflare');
async function applySessionCookies(context, headers, requestUrl) {
 const url = new URL(requestUrl);
 for (const raw of headers.getSetCookie()) {
  const [pair, ...attributes] = raw.split('; ');
  const delimiter = pair.indexOf('=');
  const name = pair.slice(0, delimiter), value = pair.slice(delimiter + 1);
  const attr = new Map(attributes.map(part => {
   const [key, setting] = part.split('=');
   return [key.toLowerCase(), setting];
  }));
  const domain = attr.get('domain');
  const age = Number(attr.get('max-age'));
  const target = domain ? { domain: '.' + domain.replace(/^\./, ''), path: attr.get('path') || '/' } : { url: url.origin + '/' };
  if (age === 0) {
   await context.clearCookies({ name, domain: target.domain || url.hostname, path: '/' });
  } else {
   await context.addCookies([{
    name, value, ...target, httpOnly: attr.has('httponly'), secure: attr.has('secure'),
    sameSite: attr.get('samesite'),
    ...(Number.isFinite(age) ? { expires: Math.floor(Date.now() / 1000) + age } : {}),
   }]);
  }
 }
}
export async function createPlatformFixture({publicationEnabled=false}={}){
 const seededContexts = new WeakSet();
 const assetFiles={'/Compact-Reverse.svg':'Compact-Reverse.svg','/Emblem-Reverse.svg':'Emblem-Reverse.svg','/':'index.html','/index.html':'index.html','/app.js':'app.js','/app.css':'app.css','/style.css':'style.css','/tokens.css':'tokens.css','/cinzel.woff2':'cinzel.woff2','/brand.png':'brand.png','/wordmark.woff2':'wordmark.woff2','/flower.svg':'flower.svg','/icon.png':'icon.png','/rococo-filigree.webp':'rococo-filigree.webp'};
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[
  {name:'library-fixture',routes:['library-files.telysta.com/*'],modules:true,scriptPath:path.resolve('workers/library-gateway/.tmp/test-build/index.js'),compatibilityDate:'2026-11-14',r2Buckets:['LIBRARY_BUCKET'],durableObjects:{ANONYMOUS_DOWNLOADS:{className:'AnonymousDownloads',useSQLite:true}},bindings:{ANONYMOUS_QUOTA_SECRET:'browser-test-only-key',CATALOG_KEY:'fixture-browser',ALLOWED_ORIGINS:'https://telysta.com'},serviceBindings:{AUTH_SERVICE:{name:'console-fixture',entrypoint:'AuthService'}}},
  {name:'console-fixture',routes:['telysta.com/console*','telysta.com/telysta-console*'],modules:true,scriptPath:path.resolve('workers/console/.tmp/test-build/index.js'),compatibilityDate:'2026-11-14',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['LIBRARY_BUCKET','MEDIA_BUCKET','ARTICLE_IMAGES'],bindings:{CONSOLE_ORIGIN:'https://telysta.com',SITE_ORIGIN:'https://telysta.com',BASE_PATH:'/console',ADMIN_PATH:'/telysta-console',COOKIE_DOMAIN:'telysta.com',SMTP_HOST:'smtp.fixture',SMTP_USER:'weiser@telysta.com',SMTP_PASSWORD:'fixture-only',AUTH_PEPPER:'browser-fixture-auth-pepper-more-than-32-bytes',PUBLISH_ENABLED:String(publicationEnabled),
   TURNSTILE_PUBLICATION_SITE_KEY:publicationEnabled?'fixture-site-key':'',TURNSTILE_PUBLICATION_SECRET:publicationEnabled?'fixture-server-secret':''},
   outboundService:publicationEnabled ? async request => {
    const endpoint=new URL(request.url);
    if(endpoint.href!=='https://challenges.cloudflare.com/turnstile/v0/siteverify'||request.method!=='POST')return new Response(null,{status:404});
    const input=new URLSearchParams(await request.text());
    const response=input.get('response');
    return Response.json({
     success:input.get('secret')==='fixture-server-secret' && ['fixture-challenge','fixture-wrong-host','fixture-wrong-action'].includes(response),
     hostname:response==='fixture-wrong-host'?'other.example.com':'telysta.com',
     action:response==='fixture-wrong-action'?'login':'publication',
    });
   } : undefined,ratelimits:{REACTION_LIMITER:{namespace_id:'831415121',simple:{limit:100,period:60}},AUTH_LIMITER:{namespace_id:'831415120',simple:{limit:100,period:60}}},serviceBindings:{ASSETS:async request=>{
   const pathname=new URL(request.url).pathname;
   const file=assetFiles[pathname]||(/^\/chunks\/[\w-]+\.js$/.test(pathname)?pathname.slice(1):null);
   if(!file)return new Response('Not found',{status:404});
   const mime={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
   try{return new Response(await fs.readFile(path.resolve('workers/console/.assets',file)),{headers:{'Content-Type':mime[path.extname(file)]||'text/html'}});}
   catch(error){if(error.code!=='ENOENT')throw error;return new Response('Not found',{status:404});}
  }}}
 ]}));
 const db=await mf.getD1Database('DB','console-fixture');
 for(const name of (await fs.readdir('workers/console/migrations')).filter(name=>name.endsWith('.sql')).sort())await db.exec((await fs.readFile(path.resolve('workers/console/migrations',name),'utf8')).replace(/^\s*--.*$/gm,'').replace(/\n/g,' '));
 await db.exec('CREATE TABLE test_outbox(email TEXT,code TEXT)');
 return{mf,db,async attach(context,{beforeDispatch}={}){
  const handle=async route=>{
   const req=route.request(),headers=await req.allHeaders();
   if(seededContexts.has(context)&&!headers.cookie){
    // WebKit omits cookies from intercepted requests even when the cookie
    // was installed in this context. Use only the opt-in fixture session.
    const cookies=await context.cookies(req.url());
    if(cookies.length)headers.cookie=cookies.map(({name,value})=>name+'='+value).join('; ');
   }
   await beforeDispatch?.(req);
   const response=await mf.dispatchFetch(req.url(),{method:req.method(),headers,body:req.postDataBuffer()||undefined});
   // Drain the Miniflare stream before asynchronous browser cookie operations.
   const payload=Buffer.from(await response.arrayBuffer());
   // route.fulfill accepts one value per header name. Preserve each cookie independently.
   await applySessionCookies(context, response.headers, req.url());
   const responseHeaders=Object.fromEntries(response.headers);
   delete responseHeaders['set-cookie'];
   await route.fulfill({status:response.status,headers:responseHeaders,body:payload}).catch(error=>{
    if(!/already handled|has been closed|Target closed/i.test(String(error)))throw error;
   });
  };
  await context.route('https://telysta.com/**',async route=>{const url=new URL(route.request().url());if(/^\/(?:telysta-)?console(?:\/|$)/.test(url.pathname)){await handle(route);return;}const response=await route.fetch({url:browserTestOrigin+url.pathname+url.search});await route.fulfill({response});});
  await context.route('https://library-files.telysta.com/**',handle);
 },useFixtureCookies(context){
  seededContexts.add(context);
 },async ownerLink(){
  const token=randomBytes(32).toString('hex');await db.prepare("INSERT INTO owner_initialization(id,token_hash,expires_at) VALUES('owner',?1,?2) ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,used_at=NULL").bind(createHash('sha256').update(token).digest('hex'),Math.floor(Date.now()/1000)+300).run();return 'https://telysta.com/telysta-console/#setup='+token;
 },async login(page,email){
  const password='Browser fixture library passphrase 2026!';
  const existing=await db.prepare('SELECT password_hash FROM users WHERE email=?1').bind(email).first();
  const owner=email==='weiser@telysta.com';
  if(owner&&!existing?.password_hash){
   const token=randomBytes(32).toString('hex');await db.prepare("INSERT INTO owner_initialization(id,token_hash,expires_at) VALUES('owner',?1,?2) ON CONFLICT(id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,used_at=NULL").bind(createHash('sha256').update(token).digest('hex'),Math.floor(Date.now()/1000)+300).run();
   await page.goto('https://telysta.com/telysta-console/#setup='+token);await page.getByLabel('用户名',{exact:true}).fill('telysta');await page.getByLabel('密码',{exact:true}).fill(password);await page.getByLabel('确认密码',{exact:true}).fill(password);await page.getByRole('button',{name:'保存并进入控制台'}).click();return;
  }
  if(existing?.password_hash){await page.getByLabel('用户名或邮箱').fill(email);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录',exact:true}).click();return;}
  await page.goto('https://telysta.com/console/?view='+(existing?'reset':'register'));
  if(!existing){
   await page.getByLabel('用户名',{exact:true}).fill('reader_'+randomBytes(6).toString('hex'));
   await page.getByLabel('邮箱',{exact:true}).fill(email);
   await page.getByLabel('密码',{exact:true}).fill(password);
   await page.getByLabel('确认密码',{exact:true}).fill(password);
   await page.getByRole('button',{name:'获取验证码',exact:true}).click();
   await page.locator('#login-status').getByText('验证码已发送，五分钟内有效。').waitFor();
   const{code}=await db.prepare('SELECT code FROM test_outbox WHERE email=?1 ORDER BY rowid DESC LIMIT 1').bind(email).first();
   await page.getByLabel('六位验证码').fill(code);
   await page.locator('#sign-in').click();
  }else{
   await page.getByLabel('邮箱',{exact:true}).fill(email);
   await page.getByRole('button',{name:'获取验证码',exact:true}).click();
   await page.locator('#login-status').getByText('验证码已发送，五分钟内有效。').waitFor();
   const{code}=await db.prepare('SELECT code FROM test_outbox WHERE email=?1 ORDER BY rowid DESC LIMIT 1').bind(email).first();
   await page.getByLabel('六位验证码').fill(code);
   await page.locator('#sign-in').click();
   await page.getByLabel('新密码',{exact:true}).waitFor();
   if(await page.getByLabel('用户名',{exact:true}).isVisible())await page.getByLabel('用户名',{exact:true}).fill('reader_'+randomBytes(6).toString('hex'));
   await page.getByLabel('新密码',{exact:true}).fill(password);
   await page.getByLabel('确认新密码',{exact:true}).fill(password);
   await page.locator('#sign-in').click();
   await page.locator('#identifier').waitFor();
   await page.getByLabel('密码',{exact:true}).fill(password);
   await page.getByRole('button',{name:'登录',exact:true}).click();
  }
 },async startOwnerSession(context){
  // Shell tests start from a real local Worker session without depending on
  // WebKit preserving authentication cookies set by an intercepted POST.
  const url=new URL(await this.ownerLink());
  const token=url.hash.slice('#setup='.length);
  const response=await mf.dispatchFetch(new URL('./api/auth/owner-setup',url).href,{
   method:'POST',headers:{Origin:url.origin,'Content-Type':'application/json'},
   body:JSON.stringify({token,username:'fixture_owner',password:'Browser fixture owner passphrase 2026!'})
  });
  if(!response.ok)throw new Error('Local owner fixture could not start a session ('+response.status+')');
  await applySessionCookies(context, response.headers, url.href);
  seededContexts.add(context);
 }};
}
