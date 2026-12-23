import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
const books=JSON.parse(await readFile(new URL('./catalog.fixture.json',import.meta.url),'utf8'));
const publicBook=books.find(book=>book.access==='public'),privateBook=books.find(book=>book.access==='protected');
const origin='https://telysta.com',base='https://library.test';
const quotaSecret='test-only-secret-not-a-production-key';
const sessionCookie = name => '__Secure-telysta-library=' + ({viewer:'a',reader:'f',member:'b',unavailable:'c',forged:'d'}[name] || 'e').repeat(64);
const GIB=1024**3;
async function fixture(t){
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'library-test',modules:true,scriptPath:fileURLToPath(new URL('../.tmp/test-build/index.js',import.meta.url)),compatibilityDate:'2026-11-14',r2Buckets:['LIBRARY_BUCKET'],durableObjects:{ANONYMOUS_DOWNLOADS:{className:'AnonymousDownloads',useSQLite:true}},bindings:{CATALOG_KEY:'fixture-v1',ALLOWED_ORIGINS:origin,ANONYMOUS_QUOTA_SECRET:quotaSecret},serviceBindings:{AUTH_SERVICE:{name:'account-test',entrypoint:'AuthService'}}},{name:'account-test',modules:true,compatibilityDate:'2026-11-14',script:`import {WorkerEntrypoint} from 'cloudflare:workers'; export class AuthService extends WorkerEntrypoint { async session(cookie){ if(cookie===${JSON.stringify(sessionCookie('unavailable'))}) throw new Error('Unavailable'); const accounts={${JSON.stringify(sessionCookie('viewer'))}:{id:'viewer-1',library:false,restricted:false},${JSON.stringify(sessionCookie('reader'))}:{id:'reader-1',library:true,restricted:false},${JSON.stringify(sessionCookie('member'))}:{id:'member-1',library:true,restricted:true}}; const entry=accounts[cookie]; return {user:entry?{id:entry.id}:null,library:Boolean(entry?.library),restricted:Boolean(entry?.restricted)}; } } export default {fetch(){return new Response('fixture')}};`}]}));
 t.after(()=>mf.dispose());const bucket=await mf.getR2Bucket('LIBRARY_BUCKET','library-test'),content=new TextEncoder().encode('0123456789abcdefghijklmnopqrstuvwxyz');
 for(const book of books){for(const file of book.files)await bucket.put(decodeURIComponent(new URL(file.href).pathname.slice(1)),content,{httpMetadata:{contentType:'application/pdf'}});if(book.cover)await bucket.put(decodeURIComponent(new URL(book.cover).pathname.slice(1)),content,{httpMetadata:{contentType:'image/webp'}});}
 return{mf,content,bucket};
}
test('匿名与普通用户无法读取或下载任何书籍原文件，受保护目录和未知对象不透传',async t=>{
 const{mf}=await fixture(t);
 const publicPath=new URL(publicBook.files[0].href).pathname;
 const privatePath=new URL(privateBook.files[0].href).pathname;
 for(const cookie of ['', '__Host-telysta-session=' + 'b'.repeat(64), '__Host-telysta-refresh=' + 'b'.repeat(64), sessionCookie('forged')]){
  const session=await(await mf.dispatchFetch(base+'/api/session',{headers:{Cookie:cookie}})).json();
  assert.equal(session.authenticated,false);assert.equal(session.library,false);assert.equal(session.signedIn,false);
  const data=await(await mf.dispatchFetch(base+'/api/catalog',{headers:{Cookie:cookie}})).json();assert.equal(data.length,1);assert.equal(data[0].id,publicBook.id);
  for(const method of ['GET','HEAD']){
   assert.equal((await mf.dispatchFetch(base+privatePath,{method,headers:{Cookie:cookie,Range:'bytes=0-4'}})).status,401);
   const pubRes=await mf.dispatchFetch(base+publicPath+'?download=1',{method,headers:{Cookie:cookie,Range:'bytes=0-4'}});
   assert.equal(pubRes.status,401);assert.equal(pubRes.headers.get('Content-Disposition'),null);assert.equal(pubRes.headers.get('Cache-Control'),'no-store');
   if(method==='GET')assert.equal((await pubRes.json()).code,'library_auth_required');
  }
 }
 // Signed-in ordinary viewer still cannot read or download public or protected books.
 const viewerSession=await(await mf.dispatchFetch(base+'/api/session',{headers:{Cookie:sessionCookie('viewer')}})).json();
 assert.equal(viewerSession.signedIn,true);assert.equal(viewerSession.library,false);assert.equal(viewerSession.authenticated,false);
 for(const suffix of ['', '?download=1']){
  const denied=await mf.dispatchFetch(base+publicPath+suffix,{headers:{Cookie:sessionCookie('viewer')}});
  assert.equal(denied.status,403);assert.equal(denied.headers.get('Content-Disposition'),null);assert.equal((await denied.json()).code,'library_permission_required');
  assert.equal((await mf.dispatchFetch(base+publicPath+suffix,{method:'HEAD',headers:{Cookie:sessionCookie('viewer')}})).status,403);
 }
 assert.equal((await mf.dispatchFetch(base+privatePath,{headers:{Cookie:sessionCookie('viewer')}})).status,401);
 assert.equal((await mf.dispatchFetch(base+'/gateway/catalog-v1.json')).status,404);
 assert.equal((await mf.dispatchFetch(base+'/books/not-listed.pdf')).status,404);
});
test('正式用户可在线阅读与下载公开书籍，且不能访问受保护私密书目；受邀权限可访问全部',async t=>{
 const{mf,content}=await fixture(t);
 const publicPath=new URL(publicBook.files[0].href).pathname;
 const privatePath=new URL(privateBook.files[0].href).pathname;
 const readerHeaders={Cookie:sessionCookie('reader'),Origin:origin,Range:'bytes=2-8'};
 const readerSession=await(await mf.dispatchFetch(base+'/api/session',{headers:readerHeaders})).json();
 assert.equal(readerSession.signedIn,true);assert.equal(readerSession.library,true);assert.equal(readerSession.authenticated,false);
 const readerCatalog=await(await mf.dispatchFetch(base+'/api/catalog',{headers:readerHeaders})).json();assert.equal(readerCatalog.length,1);
 const publicResp=await mf.dispatchFetch(base+publicPath,{headers:readerHeaders});
 assert.equal(publicResp.status,206);assert.equal(await publicResp.text(),'2345678');assert.equal(publicResp.headers.get('Cache-Control'),'private, no-store');
 const downloadResp=await mf.dispatchFetch(base+publicPath+'?download=1',{headers:{Cookie:sessionCookie('reader'),Origin:origin}});
 assert.equal(downloadResp.status,200);assert.match(downloadResp.headers.get('Content-Disposition'),/^attachment;/);
 assert.equal((await mf.dispatchFetch(base+privatePath,{headers:readerHeaders})).status,401);

 const memberHeaders={Cookie:sessionCookie('member'),Origin:origin,Range:'bytes=2-8'};
 const data=await(await mf.dispatchFetch(base+'/api/catalog',{headers:memberHeaders})).json();assert.equal(data.length,2);
 const response=await mf.dispatchFetch(base+privatePath,{headers:memberHeaders});assert.equal(response.status,206);assert.equal(await response.text(),'2345678');assert.equal(response.headers.get('Content-Range'),`bytes 2-8/${content.length}`);assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Access-Control-Allow-Credentials'),'true');
 const anonymous=await mf.dispatchFetch(base+privatePath,{headers:{Range:'bytes=2-8','If-None-Match':response.headers.get('ETag')}});
 assert.equal(anonymous.status,401);
 assert.equal(anonymous.headers.get('Content-Range'),null);
 assert.equal(anonymous.headers.get('Cache-Control'),'no-store');
});
test('认证服务失败时保持保护状态，公开与受保护原文件均拒绝，旧公共密码接口不再授予权限',async t=>{
 const{mf}=await fixture(t);const response=await mf.dispatchFetch(base+'/api/catalog',{headers:{Cookie:sessionCookie('unavailable')}});assert.equal((await response.json()).length,1);
 assert.equal((await mf.dispatchFetch(base+new URL(publicBook.files[0].href).pathname,{headers:{Cookie:sessionCookie('unavailable')}})).status,401);
 assert.equal((await mf.dispatchFetch(base+'/api/unlock',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({password:'legacy-password'})})).status,405);
});
test('异源请求被拒绝，已授权文件支持Range与416',async t=>{
 const{mf}=await fixture(t),path=new URL(publicBook.files[0].href).pathname,auth={Cookie:sessionCookie('reader')};
 assert.equal((await mf.dispatchFetch(base+path,{headers:{...auth,Origin:'https://evil.example'}})).status,403);
 assert.equal((await mf.dispatchFetch(base+path,{headers:{...auth,Range:'bytes=5000-'}})).status,416);
 const suffix=await mf.dispatchFetch(base+path,{headers:{...auth,Range:'bytes=-3','CF-Connecting-IP':'192.0.2.1'}});assert.equal(suffix.status,206);assert.equal(await suffix.text(),'xyz');
});

test('HEAD、304、416、封面和不存在对象不消耗下载额度',async t=>{
 const{mf}=await fixture(t),paths=publicBook.files.map(file=>new URL(file.href).pathname),headers={'CF-Connecting-IP':'2001:db8::10',Cookie:sessionCookie('reader')};
 const head=await mf.dispatchFetch(base+paths[0],{method:'HEAD',headers});assert.equal(head.status,200);
 for(const path of paths){
  assert.equal((await mf.dispatchFetch(base+path,{method:'HEAD',headers})).status,200);
  assert.equal((await mf.dispatchFetch(base+path,{headers:{...headers,'If-None-Match':head.headers.get('ETag')}})).status,304);
  assert.equal((await mf.dispatchFetch(base+path,{headers:{...headers,Range:'bytes=5000-'}})).status,416);
 }
 for(let i=0;i<12;i++){assert.equal((await mf.dispatchFetch(base+new URL(publicBook.cover).pathname,{headers:{'CF-Connecting-IP':'2001:db8::10'}})).status,200);assert.equal((await mf.dispatchFetch(base+'/books/missing.epub',{headers})).status,404);}
 const response=await mf.dispatchFetch(base+paths[0],{headers});assert.equal(response.status,200);
});
test('每日额度由同一个Durable Object持久计数，另一天独立',async t=>{
 const{mf}=await fixture(t),ns=await mf.getDurableObjectNamespace('ANONYMOUS_DOWNLOADS','library-test'),until=Date.now()+60000;
 const stub=ns.getByName('isolated-quota');
 for(let i=0;i<10;i++)assert.equal((await stub.acquire('books/test/'+i,until,1,false)).allowed,true);
 assert.equal((await ns.getByName('isolated-quota').acquire('books/test/eleven',until,1,false)).allowed,false);
 assert.equal((await ns.getByName('next-day-quota').acquire('books/test/eleven',until,1,false)).remaining,9);
});

test('同一文件的重复下载和 Range 计入账号每日字节额度',async t=>{
 const {mf}=await fixture(t);
 const path=new URL(publicBook.files[0].href).pathname;
 const key=decodeURIComponent(path.slice(1));
 const ip='192.0.2.55';
 const day=Math.floor((Date.now()+8*3600000)/86400000);
 const resetAt=(day+1)*86400000-8*3600000;
 const ns=await mf.getDurableObjectNamespace('ANONYMOUS_DOWNLOADS','library-test');
 const quota=(identity)=>ns.getByName(createHmac('sha256',quotaSecret).update(identity).digest('hex'));
 const cookie={Cookie:sessionCookie('reader')};
 const request=(query,headers={})=>mf.dispatchFetch(base+path+query,{headers:{'CF-Connecting-IP':ip,...cookie,...headers}});
 await quota(day+':account:reader-1').acquire(key,resetAt,4*GIB-5,true);
 const ranges=await Promise.all([request('',{Range:'bytes=0-4'}),request('?download=1',{Range:'bytes=0-4'})]);
 assert.deepEqual(ranges.map(r=>r.status).sort(),[206,429]);
 const partial=ranges.find(r=>r.status===206), blocked=ranges.find(r=>r.status===429);
 assert.equal(await partial.text(),'01234');
 assert.equal(blocked.headers.get('Content-Range'),null);
 assert.equal(blocked.headers.get('Content-Disposition'),null);
 assert(Number(blocked.headers.get('Retry-After'))>0);
 assert.equal((await blocked.json()).code,'library_transfer_limit');
 assert.equal((await request('',{'CF-Connecting-IP':'192.0.2.56'})).status,429);
});

test('文件域公开抓取规则，探针路径只返回不可索引的 404',async t=>{
 const {mf}=await fixture(t);
 const rules=await mf.dispatchFetch(base+'/robots.txt');
 assert.equal(rules.status,200);
 assert.match(await rules.text(),/Disallow: \/books\//);
 const probe=await mf.dispatchFetch(base+'/api/catalog-export');
 assert.equal(probe.status,404);
 assert.equal(probe.headers.get('X-Robots-Tag'),'noindex');
 assert.equal(await probe.text(),'Not found');
 const catalog=await mf.dispatchFetch(base+'/api/catalog');
 assert.equal(catalog.status,200);
 assert.equal((await catalog.json()).length,1);
});

test('封面普通 GET、带条件 GET、HEAD 与 Range 保持相同元数据', async t => {
 const {mf,content}=await fixture(t);
 const url=base+new URL(publicBook.cover).pathname;
 const full=await mf.dispatchFetch(url);
 assert.equal(full.status,200);
 assert.equal(full.headers.get('Cache-Control'),'public, max-age=31536000, immutable');
 assert.equal(full.headers.get('Content-Type'),'image/webp');
 assert.equal(full.headers.get('Content-Length'),String(content.length));
 assert.deepEqual(new Uint8Array(await full.arrayBuffer()),content);
 const etag=full.headers.get('ETag');
 const head=await mf.dispatchFetch(url,{method:'HEAD'});
 assert.equal(head.headers.get('ETag'),etag);
 assert.equal((await mf.dispatchFetch(url,{headers:{'If-None-Match':etag}})).status,304);
 const part=await mf.dispatchFetch(url,{headers:{Range:'bytes=2-4'}});
 assert.equal(part.status,206);
 assert.equal(await part.text(),'234');
});

test('PDF 编码路径、续传、对象替换和下载使用同一文件版本', async t => {
 const {mf,bucket}=await fixture(t);
 const path=new URL(publicBook.files.find(f=>f.format==='PDF').href).pathname;
 const key=decodeURIComponent(path.slice(1));
 const auth={'CF-Connecting-IP':'192.0.2.40',Cookie:sessionCookie('reader')};
 const first=Buffer.from('%PDF-1.4\noriginal fixture\n%%EOF\n');
 const second=Buffer.from('%PDF-1.4\nreplacement fixture\n%%EOF\n');
 await bucket.put(key,first);
 const open=await mf.dispatchFetch(base+path,{headers:{...auth,Range:'bytes=0-7'}});
 assert.equal(open.status,206);
 assert.equal(open.headers.get('Content-Range'),`bytes 0-7/${first.length}`);
 assert.equal(open.headers.get('Content-Type'),'application/pdf');
 assert.equal(await open.text(),'%PDF-1.4');
 const etag=open.headers.get('ETag');
 const repeat=await mf.dispatchFetch(base+path,{headers:{...auth,'If-Range':etag,Range:'bytes=-6'}});
 assert.equal(repeat.status,206);
 assert.equal(await repeat.text(),'%%EOF\n');
 await bucket.put(key,second);
 const update=await mf.dispatchFetch(base+path+'?download=1',{headers:{...auth,'If-Range':etag,Range:'bytes=0-7'}});
 assert.equal(update.status,200);
 assert.notEqual(update.headers.get('ETag'),etag);
 assert.match(update.headers.get('Content-Disposition'),/^attachment;/);
 assert.equal(update.headers.get('Cache-Control'),'private, no-store');
 assert.deepEqual(Buffer.from(await update.arrayBuffer()),second);
});
