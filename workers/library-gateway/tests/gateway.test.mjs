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
const sessionCookie = name => '__Secure-telysta-library=' + ({viewer:'a',member:'b',unavailable:'c',forged:'d'}[name] || 'e').repeat(64);
const GIB=1024**3;
async function fixture(t){
 const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:'library-test',modules:true,scriptPath:fileURLToPath(new URL('../.tmp/test-build/index.js',import.meta.url)),compatibilityDate:'2026-11-14',r2Buckets:['LIBRARY_BUCKET'],durableObjects:{ANONYMOUS_DOWNLOADS:{className:'AnonymousDownloads',useSQLite:true}},bindings:{CATALOG_KEY:'fixture-v1',ALLOWED_ORIGINS:origin,ANONYMOUS_QUOTA_SECRET:quotaSecret},serviceBindings:{AUTH_SERVICE:{name:'account-test',entrypoint:'AuthService'}}},{name:'account-test',modules:true,compatibilityDate:'2026-11-14',script:`import {WorkerEntrypoint} from 'cloudflare:workers'; export class AuthService extends WorkerEntrypoint { async session(cookie){ if(cookie===${JSON.stringify(sessionCookie('unavailable'))}) throw new Error('Unavailable'); return {user:[${JSON.stringify(sessionCookie('viewer'))},${JSON.stringify(sessionCookie('member'))}].includes(cookie)?{id:'fixture'}:null,restricted:cookie===${JSON.stringify(sessionCookie('member'))}}; } } export default {fetch(){return new Response('fixture')}};`}]}));
 t.after(()=>mf.dispose());const bucket=await mf.getR2Bucket('LIBRARY_BUCKET','library-test'),content=new TextEncoder().encode('0123456789abcdefghijklmnopqrstuvwxyz');
 for(const book of books){for(const file of book.files)await bucket.put(decodeURIComponent(new URL(file.href).pathname.slice(1)),content,{httpMetadata:{contentType:'application/pdf'}});if(book.cover)await bucket.put(decodeURIComponent(new URL(book.cover).pathname.slice(1)),content,{httpMetadata:{contentType:'image/webp'}});}
 return{mf,content,bucket};
}
test('匿名和普通用户目录不包含受保护资料，未知对象不透传',async t=>{
 const{mf}=await fixture(t);
 for(const cookie of ['', sessionCookie('viewer'), '__Host-telysta-session=' + 'b'.repeat(64), '__Host-telysta-refresh=' + 'b'.repeat(64)]){
  const data=await(await mf.dispatchFetch(base+'/api/catalog',{headers:{Cookie:cookie}})).json();assert.equal(data.length,1);assert.equal(data[0].id,publicBook.id);
  for(const method of ['GET','HEAD'])assert.equal((await mf.dispatchFetch(base+new URL(privateBook.files[0].href).pathname,{method,headers:{Cookie:cookie,Range:'bytes=0-4'}})).status,401);
 }
 assert.equal((await mf.dispatchFetch(base+'/gateway/catalog-v1.json')).status,404);
 assert.equal((await mf.dispatchFetch(base+'/books/not-listed.pdf')).status,404);
});
test('正式用户权限来自内部认证服务，受保护Range保持字节且不缓存',async t=>{
 const{mf,content}=await fixture(t),headers={Cookie:sessionCookie('member'),Origin:origin,Range:'bytes=2-8'};
 const data=await(await mf.dispatchFetch(base+'/api/catalog',{headers})).json();assert.equal(data.length,2);
 const url=base+new URL(privateBook.files[0].href).pathname;
 const response=await mf.dispatchFetch(url,{headers});assert.equal(response.status,206);assert.equal(await response.text(),'2345678');assert.equal(response.headers.get('Content-Range'),`bytes 2-8/${content.length}`);assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Access-Control-Allow-Credentials'),'true');
 const anonymous=await mf.dispatchFetch(url,{headers:{Range:'bytes=2-8','If-None-Match':response.headers.get('ETag')}});
 assert.equal(anonymous.status,401);
 assert.equal(anonymous.headers.get('Content-Range'),null);
 assert.equal(anonymous.headers.get('Cache-Control'),'no-store');
});
test('认证服务失败时保持受保护状态，旧公共密码接口不再授予权限',async t=>{
 const{mf}=await fixture(t);const response=await mf.dispatchFetch(base+'/api/catalog',{headers:{Cookie:sessionCookie('unavailable')}});assert.equal((await response.json()).length,1);
 assert.equal((await mf.dispatchFetch(base+'/api/unlock',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({password:'legacy-password'})})).status,405);
});
test('异源请求被拒绝，公开文件支持Range与416',async t=>{
 const{mf}=await fixture(t),path=new URL(publicBook.files[0].href).pathname;
 assert.equal((await mf.dispatchFetch(base+path,{headers:{Origin:'https://evil.example'}})).status,403);
 assert.equal((await mf.dispatchFetch(base+path,{headers:{Range:'bytes=5000-'}})).status,416);
 const suffix=await mf.dispatchFetch(base+path,{headers:{Range:'bytes=-3','CF-Connecting-IP':'192.0.2.1'}});assert.equal(suffix.status,206);assert.equal(await suffix.text(),'xyz');
});

test('匿名每天十个不同文件，续传/重复下载不扣次，换IP独立计数',async t=>{
 const{mf}=await fixture(t),paths=publicBook.files.map(file=>new URL(file.href).pathname),ip='192.0.2.10';
 const get=(path,extra={})=>mf.dispatchFetch(base+path,{headers:{'CF-Connecting-IP':ip,...extra}});
 const batch=await Promise.all(paths.slice(0,12).map(path=>get(path)));
 assert.equal(batch.filter(r=>r.status===200).length,10);assert.equal(batch.filter(r=>r.status===429).length,2);
 for(const r of batch)await r.arrayBuffer();
 const used=paths[batch.findIndex(r=>r.status===200)],blocked=paths[batch.findIndex(r=>r.status===429)];
 const retry=await get(used,{Range:'bytes=0-4'});assert.equal(retry.status,206);assert.equal(await retry.text(),'01234');assert.equal(retry.headers.get('X-Download-Remaining'),'0');
 assert.equal(retry.headers.get('Cache-Control'),'private, no-store');
 const limited=await get(blocked);assert.equal(limited.status,429);assert.equal(limited.headers.get('Content-Length'),null);assert.equal(limited.headers.get('Content-Range'),null);assert(Number(limited.headers.get('Retry-After'))>0);assert.equal((await limited.json()).code,'anonymous_download_limit');
 const reset=new Date(Number(limited.headers.get('X-Download-Reset'))*1000+8*3600000);assert.equal(reset.getUTCHours(),0);assert.equal(reset.getUTCMinutes(),0);
 assert.equal((await get(blocked,{'CF-Connecting-IP':'192.0.2.11'})).status,200);
 // Arbitrary forwarding headers and an invalid session do not bypass the real edge IP quota.
 assert.equal((await get(blocked,{'X-Forwarded-For':'192.0.2.99',Cookie:sessionCookie('forged')})).status,429);
 // A valid ordinary account is distinct from permission to read protected material.
 assert.equal((await get(blocked,{Cookie:sessionCookie('viewer')})).status,200);
 assert.equal((await mf.dispatchFetch(base+new URL(privateBook.files[0].href).pathname,{headers:{'CF-Connecting-IP':ip,Cookie:sessionCookie('viewer')}})).status,401);
});
test('HEAD、304、416、封面和不存在对象不消耗下载额度',async t=>{
 const{mf}=await fixture(t),paths=publicBook.files.map(file=>new URL(file.href).pathname),headers={'CF-Connecting-IP':'2001:db8::10'};
 const head=await mf.dispatchFetch(base+paths[0],{method:'HEAD',headers});assert.equal(head.status,200);
 for(const path of paths){
  assert.equal((await mf.dispatchFetch(base+path,{method:'HEAD',headers})).status,200);
  assert.equal((await mf.dispatchFetch(base+path,{headers:{...headers,'If-None-Match':head.headers.get('ETag')}})).status,304);
  assert.equal((await mf.dispatchFetch(base+path,{headers:{...headers,Range:'bytes=5000-'}})).status,416);
 }
 for(let i=0;i<12;i++){assert.equal((await mf.dispatchFetch(base+new URL(publicBook.cover).pathname,{headers})).status,200);assert.equal((await mf.dispatchFetch(base+'/books/missing.epub',{headers})).status,404);}
 const response=await mf.dispatchFetch(base+paths[0],{headers});assert.equal(response.status,200);assert.equal(response.headers.get('X-Download-Remaining'),'9');
 assert.equal((await mf.dispatchFetch(base+paths[1],{headers:{'CF-Connecting-IP':'x'.repeat(65)}})).status,503);
});
test('每日额度由同一个Durable Object持久计数，另一天独立',async t=>{
 const{mf}=await fixture(t),ns=await mf.getDurableObjectNamespace('ANONYMOUS_DOWNLOADS','library-test'),until=Date.now()+60000;
 const stub=ns.getByName('isolated-quota');
 for(let i=0;i<10;i++)assert.equal((await stub.acquire('books/test/'+i,until,1,false)).allowed,true);
 assert.equal((await ns.getByName('isolated-quota').acquire('books/test/eleven',until,1,false)).allowed,false);
 assert.equal((await ns.getByName('next-day-quota').acquire('books/test/eleven',until,1,false)).remaining,9);
});

test('同一文件的重复下载和 Range 计入字节额度，账号与匿名分开',async t=>{
 const {mf}=await fixture(t);
 const path=new URL(publicBook.files[0].href).pathname;
 const key=decodeURIComponent(path.slice(1));
 const ip='192.0.2.55';
 const day=Math.floor((Date.now()+8*3600000)/86400000);
 const resetAt=(day+1)*86400000-8*3600000;
 const ns=await mf.getDurableObjectNamespace('ANONYMOUS_DOWNLOADS','library-test');
 const quota=(identity)=>ns.getByName(createHmac('sha256',quotaSecret).update(identity).digest('hex'));
 await quota(day+':'+ip).acquire(key,resetAt,GIB-5,false);
 const request=(query,headers={})=>mf.dispatchFetch(base+path+query,{headers:{'CF-Connecting-IP':ip,...headers}});
 const ranges=await Promise.all([request('',{Range:'bytes=0-4'}),request('?download=1',{Range:'bytes=0-4'})]);
 assert.deepEqual(ranges.map(r=>r.status).sort(),[206,429]);
 const partial=ranges.find(r=>r.status===206), blocked=ranges.find(r=>r.status===429);
 assert.equal(await partial.text(),'01234');
 assert.equal(blocked.headers.get('Content-Range'),null);
 assert.equal(blocked.headers.get('Content-Disposition'),null);
 assert(Number(blocked.headers.get('Retry-After'))>0);
 assert.equal((await blocked.json()).code,'library_transfer_limit');
 assert.equal((await request('')).status,429);

 const cookie={Cookie:sessionCookie('viewer')};
 assert.equal((await request('',cookie)).status,200);
 await quota(day+':account:fixture').acquire(key,resetAt,4*GIB-36,true);
 const accountBlocked=await request('',{...cookie,'CF-Connecting-IP':'192.0.2.56'});
 assert.equal(accountBlocked.status,429);
 assert.equal((await accountBlocked.json()).code,'library_transfer_limit');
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
 const ip={'CF-Connecting-IP':'192.0.2.40'};
 const first=Buffer.from('%PDF-1.4\noriginal fixture\n%%EOF\n');
 const second=Buffer.from('%PDF-1.4\nreplacement fixture\n%%EOF\n');
 await bucket.put(key,first);
 const open=await mf.dispatchFetch(base+path,{headers:{...ip,Range:'bytes=0-7'}});
 assert.equal(open.status,206);
 assert.equal(open.headers.get('Content-Range'),`bytes 0-7/${first.length}`);
 assert.equal(open.headers.get('Content-Type'),'application/pdf');
 assert.equal(await open.text(),'%PDF-1.4');
 const etag=open.headers.get('ETag');
 const repeat=await mf.dispatchFetch(base+path,{headers:{...ip,'If-Range':etag,Range:'bytes=-6'}});
 assert.equal(repeat.status,206);
 assert.equal(await repeat.text(),'%%EOF\n');
 await bucket.put(key,second);
 const update=await mf.dispatchFetch(base+path+'?download=1',{headers:{...ip,'If-Range':etag,Range:'bytes=0-7'}});
 assert.equal(update.status,200);
 assert.notEqual(update.headers.get('ETag'),etag);
 assert.match(update.headers.get('Content-Disposition'),/^attachment;/);
 assert.equal(update.headers.get('Cache-Control'),'private, no-store');
 assert.deepEqual(Buffer.from(await update.arrayBuffer()),second);
});
