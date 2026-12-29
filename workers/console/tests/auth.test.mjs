import { test } from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
const base='https://telysta.com/console',origin='https://telysta.com';

test('已有验证码账户保留普通身份，管理员邮箱固定，Cookie安全且数据库不保存验证码或明文会话',async t=>{
 const{db,request,login}=await fixture(t);const viewer=await login('reader@example.com');assert.equal(viewer.body.user.role,'viewer');assert.equal(viewer.body.library,false);assert.equal(viewer.body.restricted,false);
 const stored=await db.prepare('SELECT digest FROM email_codes WHERE email=?1').bind('reader@example.com').first();assert.notEqual(stored.digest,viewer.code);assert.equal(stored.digest.length,64);
 const sessions=await db.prepare('SELECT token_hash FROM sessions').all();assert.ok(sessions.results.every(row=>!viewer.cookie.includes(row.token_hash)));
 const admin=await login('WEISER@TELYSTA.COM');assert.equal(admin.body.user.role,'admin');assert.equal(admin.body.library,true);assert.equal(admin.body.restricted,true);
 assert.equal((await request('/api/users','GET',undefined,viewer.cookie)).status,403);assert.equal((await request('/api/users','GET',undefined,admin.cookie)).status,200);
});
test('验证码用途和冷却生效，旧验证码登录入口已经关闭',async t=>{
 const{request,login}=await fixture(t);const session=await login('one@example.com');
 assert.equal((await request('/api/auth/verify','POST',{email:'one@example.com',code:session.code})).status,410);
 assert.equal((await request('/api/auth/code','POST',{email:'one@example.com',purpose:'reset'})).status,429);
 assert.equal((await request('/api/auth/code','POST',{email:'two@example.com',purpose:'login'})).status,400);
});
test('角色只能由管理员修改，升级立即生效不踢下线，降级／停用／撤销私密权限退出旧会话，超级用户无用户授权权',async t=>{
 const{db,request,login}=await fixture(t);const admin=await login('weiser@telysta.com'),viewer=await login('member@example.com');
 assert.equal((await request('/api/users/'+viewer.body.user.id,'PATCH',{role:'admin',status:'active'},admin.cookie)).status,400);
 assert.equal((await request('/api/users/'+admin.body.user.id,'PATCH',{role:'viewer',status:'suspended'},admin.cookie)).status,403);
 const upgraded=await request('/api/users/'+viewer.body.user.id,'PATCH',{role:'member',status:'active',restrictedAccess:false},admin.cookie);
 assert.equal(upgraded.status,200);
 const upgradedBody=await upgraded.json();
 assert.equal(upgradedBody.sessionsRevoked,false);
 assert.equal(upgradedBody.user.role,'member');
 // Upgrading keeps the user's live session and immediately grants library access.
 const upgradedSession=await (await request('/api/auth/session','GET',undefined,viewer.cookie)).json();
 assert.equal(upgradedSession.user.role,'member');assert.equal(upgradedSession.library,true);assert.equal(upgradedSession.restricted,false);
 const grantedPrivate=await request('/api/users/'+viewer.body.user.id,'PATCH',{role:'member',status:'active',restrictedAccess:true},admin.cookie);
 assert.equal(grantedPrivate.status,200);assert.equal((await grantedPrivate.json()).sessionsRevoked,false);
 const privateSession=await (await request('/api/auth/session','GET',undefined,viewer.cookie)).json();
 assert.equal(privateSession.restricted,true);
 // Revoking restricted access forces session revocation.
 const revokedPrivate=await request('/api/users/'+viewer.body.user.id,'PATCH',{role:'member',status:'active',restrictedAccess:false},admin.cookie);
 assert.equal(revokedPrivate.status,200);assert.equal((await revokedPrivate.json()).sessionsRevoked,true);
 assert.equal((await (await request('/api/auth/session','GET',undefined,viewer.cookie)).json()).user,null);
 await db.prepare('UPDATE email_codes SET sent_at=0 WHERE email=?1').bind('member@example.com').run();const member=await login('member@example.com');
 await db.prepare("UPDATE users SET role='superuser' WHERE email=?1").bind('member@example.com').run();assert.equal((await request('/api/users','GET',undefined,member.cookie)).status,403);
 // Downgrading role forces session revocation.
 const downgraded=await request('/api/users/'+member.body.user.id,'PATCH',{role:'viewer',status:'active'},admin.cookie);
 assert.equal(downgraded.status,200);assert.equal((await downgraded.json()).sessionsRevoked,true);
 assert.equal((await (await request('/api/auth/session','GET',undefined,member.cookie)).json()).user,null);
 await db.prepare('UPDATE email_codes SET sent_at=0 WHERE email=?1').bind('member@example.com').run();const relogged=await login('member@example.com');
 await request('/api/users/'+relogged.body.user.id,'PATCH',{role:'member',status:'suspended'},admin.cookie);assert.equal((await request('/api/dashboard','GET',undefined,relogged.cookie)).status,401);
});
test('异源和无Origin写入被拒绝，退出后会话失效',async t=>{
 const{mf,request,login}=await fixture(t);
 assert.equal((await request('/api/auth/code','POST',{email:'a@example.com'},undefined,{Origin:'https://evil.example'})).status,403);
 assert.equal((await mf.dispatchFetch(base+'/api/auth/code',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await request('/api/auth/code','POST',{email:'x\r\nBcc: attacker@example.com'})).status,400);
 const session=await login('race@example.com');assert.ok(session.cookie);await request('/api/auth/logout','POST',{},session.cookie);
 assert.equal((await(await request('/api/auth/session','GET',undefined,session.cookie)).json()).user,null);
});
test('云端保存检查版本冲突，保留旧版，普通用户不能写入内容',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com'),viewer=await login('writer@example.com');
 await db.prepare("INSERT INTO documents(id,kind,title,source,updated_at,imported_at) VALUES('post_WEISER012345abcdef','post','Title',?1,0,0)").bind('---\nuuid: 012345abcdef\n---\nOriginal').run();
 const change={title:'Updated',source:'---\nuuid: 012345abcdef\n---\nNew text',access:'public',revision:1};
 assert.equal((await request('/api/documents/post_WEISER012345abcdef','PUT',change,viewer.cookie)).status,403);
 assert.equal((await request('/api/documents/post_WEISER012345abcdef','PUT',change,admin.cookie)).status,200);
 assert.equal((await request('/api/documents/post_WEISER012345abcdef','PUT',change,admin.cookie)).status,409);
 assert.equal((await db.prepare('SELECT source FROM document_revisions WHERE document_id=?1').bind('post_WEISER012345abcdef').first()).source,'---\nuuid: 012345abcdef\n---\nOriginal');
});
test('资源上传仅限管理员，普通用户和正式用户无上传权，保留所有者且审核不等于公开',async t=>{
 const{db,mf,request,login}=await fixture(t),first=await login('first@example.com'),other=await login('other@example.com'),viewer=await login('viewer@example.com'),member=await login('member-noupload@example.com');
 await db.exec("UPDATE users SET role='member' WHERE email='member-noupload@example.com'");
 await db.exec("UPDATE users SET role='superuser' WHERE email IN ('first@example.com','other@example.com')");
 const content=new TextEncoder().encode('%PDF-1.7\n'+'.'.repeat(100));
 const upload=async cookie=>mf.dispatchFetch(base+'/api/uploads?filename=example.pdf',{method:'PUT',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/pdf','Content-Length':String(content.length)},body:content});
 assert.equal((await upload(viewer.cookie)).status,403);
 assert.equal((await upload(member.cookie)).status,403);
 assert.equal((await request('/api/uploads','GET',undefined,member.cookie)).status,403);
 const created=await upload(first.cookie);assert.equal(created.status,201);const{id}=await created.json();
 assert.equal((await request('/api/uploads/'+id+'/content','GET',undefined,member.cookie)).status,403);
 assert.equal((await request('/api/uploads/'+id+'/content','GET',undefined,first.cookie)).status,200);
 assert.equal((await request('/api/uploads/'+id,'PATCH',{metadata:{title:'My book',authors:['Author'],description:'Description',clcClass:'I',clcCode:'I247.5',publisher:'人民文学出版社',publicationYear:'2021',access:'protected',bookId:'WEISER0123456789ab',format:'PDF'}},first.cookie)).status,200);
 assert.equal((await request('/api/uploads/'+id,'PATCH',{review:'approved'},first.cookie)).status,403);
 assert.equal((await request('/api/uploads/'+id,'PATCH',{review:'approved'},other.cookie)).status,200);
 const record=await db.prepare('SELECT object_key,review_state,metadata FROM uploads WHERE id=?1').bind(id).first();assert.ok(record.object_key.startsWith('incoming/'));assert.equal(record.review_state,'approved');
 const parsedMeta=JSON.parse(record.metadata);assert.equal(parsedMeta.clcClass,'I');assert.equal(parsedMeta.clcCode,'I247.5');assert.equal(parsedMeta.access,'protected');assert.equal(parsedMeta.bookId,'WEISER0123456789ab');
});
test('管理员可创建固定编号草稿，普通用户无法创建或借此修改角色',async t=>{
 const{request,login}=await fixture(t),admin=await login('weiser@telysta.com'),viewer=await login('reader@example.com');
 assert.equal((await request('/api/documents','POST',{kind:'post',title:'A draft'},viewer.cookie)).status,403);
 const response=await request('/api/documents','POST',{kind:'post',title:'A draft'},admin.cookie);assert.equal(response.status,201);const{id}=await response.json();assert.match(id,/^post_WEISER[a-f0-9]{12}$/);
 const record=await(await request('/api/documents/'+id,'GET',undefined,admin.cookie)).json();assert.equal(record.state,'draft');assert.ok(record.source.includes('draft: true'));assert.ok(record.source.includes('uuid: '+JSON.stringify(id.slice('post_WEISER'.length))));
});

test('管理员按类型备份完整原文，普通用户不能导出，备份不含验证码或会话',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com'),viewer=await login('reader@example.com');
 await db.exec("INSERT INTO documents(id,kind,title,source,updated_at,imported_at) VALUES('backup_post','post','Title','Full markdown',0,0),('backup_book','ebook','Book','Metadata',0,0)");
 assert.equal((await request('/api/export?type=post','GET',undefined,viewer.cookie)).status,403);
 const result=await(await request('/api/export?type=post','GET',undefined,admin.cookie)).json();assert.equal(result.documents.length,1);assert.equal(result.documents[0].source,'Full markdown');
 const backup=await(await request('/api/export?type=all','GET',undefined,admin.cookie)).json();assert.ok(backup.users.length===2&&backup.documents.length===2);assert.equal(backup.sessions,undefined);assert.equal(backup.email_codes,undefined);
});

test('管理员可撤销他人单个或全部Session，普通用户只能管理自己的会话',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com'),viewer=await login('reader@example.com');
 const own=await(await request('/api/sessions','GET',undefined,viewer.cookie)).json();assert.equal(own.length,1);assert.equal(own[0].current,true);assert.equal(own[0].token_hash,undefined);
 assert.equal((await request('/api/users/'+admin.body.user.id+'/sessions','GET',undefined,viewer.cookie)).status,403);
 const other=await(await request('/api/users/'+viewer.body.user.id+'/sessions','GET',undefined,admin.cookie)).json();assert.equal(other.length,1);
 assert.equal((await request('/api/sessions/'+other[0].id,'DELETE',undefined,admin.cookie)).status,200);assert.equal((await(await request('/api/auth/session','GET',undefined,viewer.cookie)).json()).user,null);
 await db.prepare('UPDATE email_codes SET sent_at=0 WHERE email=?1').bind('reader@example.com').run();const again=await login('reader@example.com');
 const revoked=await(await request('/api/users/'+again.body.user.id+'/sessions','DELETE',undefined,admin.cookie)).json();assert.equal(revoked.revoked,1);assert.equal((await request('/api/dashboard','GET',undefined,again.cookie)).status,401);
});

test('云端编辑不能删除或改写永久编号，书目访问状态与JSON同步',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com');
 await db.exec("INSERT INTO documents(id,kind,title,source,updated_at,imported_at) VALUES('ebook_WEISER012345abcdef','ebook','Book','{}',0,0)");
 assert.equal((await request('/api/documents/ebook_WEISER012345abcdef','PUT',{title:'Book',source:JSON.stringify({id:'changed'}),access:'public',revision:1},admin.cookie)).status,400);
 assert.equal((await request('/api/documents/ebook_WEISER012345abcdef','PUT',{title:'Book',source:JSON.stringify({id:'WEISER012345abcdef',access:'public'}),access:'protected',revision:1},admin.cookie)).status,200);
 const record=await(await request('/api/documents/ebook_WEISER012345abcdef','GET',undefined,admin.cookie)).json();assert.equal(JSON.parse(record.source).access,'protected');
});

test('并发申请验证码只计一封，SMTP失败退回邮箱与全站发送额度',async t=>{
 const{db,request}=await fixture(t);
 const results=await Promise.all(Array.from({length:5},()=>request('/api/auth/code','POST',{email:'race-code@example.com'})));assert.equal(results.filter(r=>r.status===200).length,1);assert.ok(results.every(r=>[200,429].includes(r.status)));
 assert.equal((await db.prepare('SELECT count(*) AS count FROM test_outbox').first()).count,1);
 const limits=await db.prepare('SELECT count FROM auth_limits').all();assert.ok(limits.results.every(row=>row.count===1));
 assert.equal((await request('/api/auth/code','POST',{email:'smtp-fail@example.com'})).status,503);
 assert.equal((await db.prepare('SELECT count(*) AS count FROM email_codes WHERE email=?1').bind('smtp-fail@example.com').first()).count,0);
 const charged=await db.prepare('SELECT count FROM auth_limits WHERE key LIKE ?1').bind('email:smtp-fail@example.com:%').all();assert.ok(charged.results.every(row=>row.count===0));
 const global=await db.prepare("SELECT count FROM auth_limits WHERE key LIKE 'global:%'").first();assert.equal(global.count,1);
});

test('审核不能由超级用户自行通过，管理员自审必须明确确认且单独留痕',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com'),reviewer=await login('reviewer@example.com');
 await db.prepare("UPDATE users SET role='superuser' WHERE id=?1").bind(reviewer.body.user.id).run();
 const id='11111111-1111-4111-8111-111111111111';
 await db.prepare("INSERT INTO uploads(id,owner_id,kind,filename,object_key,content_type,bytes,state,created_at,updated_at) VALUES(?1,?2,'ebook','fixture.pdf','incoming/fixture.pdf','application/pdf',100,'ready',0,0)").bind(id,reviewer.body.user.id).run();
 assert.equal((await request('/api/uploads/'+id,'PATCH',{review:'approved',overrideSelfReview:true},reviewer.cookie)).status,403);
 await db.prepare('UPDATE uploads SET owner_id=?1 WHERE id=?2').bind(admin.body.user.id,id).run();
 assert.equal((await request('/api/uploads/'+id,'PATCH',{review:'approved'},admin.cookie)).status,403);
 assert.equal((await request('/api/uploads/'+id,'PATCH',{review:'approved',overrideSelfReview:true},admin.cookie)).status,200);
 assert.equal((await db.prepare("SELECT count(*) AS count FROM audit_events WHERE action='uploads.review.self-override'").first()).count,1);
});

test('R2写入失败退回额度并保留失败记录，额度满时不建立孤立记录',async t=>{
 const{db,mf,login}=await fixture(t),uploader=await login('uploader@example.com');
 await db.prepare("UPDATE users SET role='superuser' WHERE id=?1").bind(uploader.body.user.id).run();
 const data=new TextEncoder().encode('%PDF-1.7\n'+'.'.repeat(100));
 const failed=await mf.dispatchFetch(base+'/api/uploads?filename=truncated.pdf',{method:'PUT',headers:{Origin:origin,Cookie:uploader.cookie,'Content-Length':String(data.length),'X-Test-R2-Failure':'1'},body:data});
 assert.equal(failed.status,503);
 const quota=await db.prepare('SELECT bytes,count FROM upload_limits').first();assert.equal(quota.count,0);assert.equal(quota.bytes,0);
 assert.equal((await db.prepare("SELECT count(*) AS count FROM uploads WHERE state='failed'").first()).count,1);
 await db.exec('UPDATE upload_limits SET count=20');
 assert.equal((await mf.dispatchFetch(base+'/api/uploads?filename=full.pdf',{method:'PUT',headers:{Origin:origin,Cookie:uploader.cookie,'Content-Length':String(data.length)},body:data})).status,429);
 assert.equal((await db.prepare('SELECT count(*) AS count FROM uploads').first()).count,1);
});

test('按类型流式备份跨页完整导出并带完成标记，不混入其他类型',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com');
 await db.batch(Array.from({length:27},(_,i)=>db.prepare("INSERT INTO documents(id,kind,title,source,updated_at,imported_at) VALUES(?1,'post','Title',?2,0,0)").bind('page_'+i,'Source '+i)));
 const response=await request('/api/export?type=post','GET',undefined,admin.cookie),backup=await response.json();
 assert.equal(backup.documents.length,27);assert.equal(new Set(backup.documents.map(row=>row.id)).size,27);assert.equal(backup.completed,true);assert.equal(backup.binaryFilesIncluded,false);assert.ok(backup.documents.every(row=>row._cursor===undefined));
});

test('统一入口提供首次设置状态且不暴露站主邮箱与用户名，固定邮箱不可由公共注册或匿名初始化接管',async t=>{
 const{mf,request,login,ownerSetup}=await fixture(t),adminBase=origin+'/telysta-console';
 const context=await(await request('/api/auth/session')).json();
 assert.equal(context.user,null);assert.equal(context.entry.email,undefined);assert.equal(context.entry.username,undefined);assert.equal(context.entry.setupRequired,true);
 assert.equal((await ownerSetup({username:'telysta',password:'Owner passphrase for test 2026!'})).status,403);
 assert.equal((await request('/api/auth/owner-setup','POST',{username:'telysta',password:'Owner passphrase for test 2026!'})).status,403);
 assert.equal((await request('/api/auth/register','POST',{email:'weiser@telysta.com',username:'takeover',password:'Owner passphrase for test 2026!',code:'123456'})).status,403);
 const ordinary=await login('reader@example.com');
 const legacyHop=await mf.dispatchFetch(adminBase+'/',{headers:{Cookie:ordinary.cookie},redirect:'manual'});
 assert.equal(legacyHop.status,308);
 assert.equal(legacyHop.headers.get('Location'),origin+'/console/');
});
test('注册参数不能提升权限，只有固定超级管理员能授予正式或审核管理员身份',async t=>{
 const{db,request,login}=await fixture(t),owner=await login('weiser@telysta.com'),reviewer=await login('moderator@example.com'),target=await login('new@example.com');
 await request('/api/auth/code','POST',{email:'forged@example.com',role:'admin'});
 const{code}=await db.prepare('SELECT code FROM test_outbox WHERE email=?1').bind('forged@example.com').first();
 assert.equal((await request('/api/auth/verify','POST',{email:'forged@example.com',code,role:'admin',status:'active'})).status,410);assert.equal(await db.prepare('SELECT id FROM users WHERE email=?1').bind('forged@example.com').first(),null);
 await db.prepare("UPDATE users SET role='superuser' WHERE id=?1").bind(reviewer.body.user.id).run();
 for(const role of ['member','superuser','admin']){
  assert.equal((await request('/api/users/'+target.body.user.id,'PATCH',{role,status:'active'},target.cookie)).status,403);
  assert.equal((await request('/api/users/'+target.body.user.id,'PATCH',{role,status:'active'},reviewer.cookie)).status,403);
 }
 assert.equal((await request('/api/users/'+target.body.user.id,'PATCH',{role:'superuser',status:'active'},owner.cookie)).status,200);
 assert.equal((await db.prepare('SELECT role FROM users WHERE id=?1').bind(target.body.user.id).first()).role,'superuser');
});

test('版本记录只向超级管理员开放，读取旧文不会覆盖当前草稿',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com'),viewer=await login('reader@example.com'),id='post_WEISER012345abcdef';
 const source='---\nuuid: 012345abcdef\n---\nOriginal';
 await db.prepare("INSERT INTO documents(id,kind,title,source,updated_at,imported_at) VALUES(?1,'post','Title',?2,0,0)").bind(id,source).run();
 await request('/api/documents/'+id,'PUT',{title:'Edited',source:source+'\nNew',access:'public',revision:1},admin.cookie);
 const endpoint='/api/documents/'+id+'/revisions';
 assert.equal((await request(endpoint,'GET',undefined,viewer.cookie)).status,403);
 const list=await(await request(endpoint,'GET',undefined,admin.cookie)).json();assert.equal(list.currentRevision,2);assert.equal(list.records.length,1);assert.equal(list.records[0].source,undefined);
 const old=await(await request(endpoint+'/1','GET',undefined,admin.cookie)).json();assert.equal(old.source,source);
 assert.equal((await request(endpoint+'/99','GET',undefined,admin.cookie)).status,404);
 assert.equal((await request(endpoint+'?before=not-a-number','GET',undefined,admin.cookie)).status,400);
 assert.equal((await db.prepare('SELECT revision FROM documents WHERE id=?1').bind(id).first()).revision,2);
});

test('统一入口 /console/ 内联 0ms Bootstrap 并按管理员身份动态放行 CSP，旧 /telysta-console/ 永久 308 重定向',async t=>{
 const{mf,db,login}=await fixture(t,{bindings:{PUBLISH_ENABLED:'true',TURNSTILE_PUBLICATION_SITE_KEY:'site-key',TURNSTILE_PUBLICATION_SECRET:'secret'}});
 const admin=await login('weiser@telysta.com'),reader=await login('reader@example.com');
 // Legacy /telysta-console/ permanently redirects to /console/ preserving query params
 const legacyHop=await mf.dispatchFetch(origin+'/telysta-console/?view=login',{headers:{Cookie:admin.cookie},redirect:'manual'});
 assert.equal(legacyHop.status,308);
 assert.equal(legacyHop.headers.get('Location'),origin+'/console/?view=login');
 // Admin visiting /console/ gets 200 directly with inline bootstrap, no-store, data-boot, and Turnstile CSP
 const adminDoc=await mf.dispatchFetch(origin+'/console/',{headers:{Cookie:admin.cookie},redirect:'manual'});
 assert.equal(adminDoc.status,200);
 assert.equal(adminDoc.headers.get('Cache-Control'),'private, no-store');
 assert.match(adminDoc.headers.get('Content-Security-Policy')||'',/challenges\.cloudflare\.com/);
 const adminHtml=await adminDoc.text();
 assert.match(adminHtml,/<body data-boot="checking">/);
 const adminBoot=JSON.parse(adminHtml.match(/<script id="console-bootstrap" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(adminBoot.user.role,'admin');
 assert.equal(adminBoot.adminCsp,true);
 // Reader visiting /console/ gets bootstrap without Turnstile CSP
 const readerDoc=await mf.dispatchFetch(origin+'/console/',{headers:{Cookie:reader.cookie},redirect:'manual'});
 assert.equal(readerDoc.status,200);
 assert.doesNotMatch(readerDoc.headers.get('Content-Security-Policy')||'',/challenges\.cloudflare\.com/);
 const readerBoot=JSON.parse((await readerDoc.text()).match(/<script id="console-bootstrap" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(readerBoot.user.role,'viewer');
 // Expired short access token with valid refresh token marks refreshAvailable=true & data-boot="checking"
 const adminLogin=await mf.dispatchFetch(origin+'/console/api/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({identifier:'weiser@telysta.com',password:'Fixture library passphrase 2026!'})});
 const refreshCookie=adminLogin.headers.getSetCookie().find(c=>c.startsWith('__Host-telysta-refresh=')).split(';')[0];
 await db.prepare('UPDATE sessions SET expires_at=0').run();
 const refreshDoc=await mf.dispatchFetch(origin+'/console/',{headers:{Cookie:refreshCookie},redirect:'manual'});
 assert.equal(refreshDoc.status,200);
 const refreshHtml=await refreshDoc.text();
 assert.match(refreshHtml,/<body data-boot="checking">/);
 const refreshBoot=JSON.parse(refreshHtml.match(/<script id="console-bootstrap" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(refreshBoot.user,null);
 assert.equal(refreshBoot.refreshAvailable,true);
});

test('调整用户权限自动发送邮件通知且发信失败不回滚权限；SMTP 拒收返回 400 EMAIL_REJECTED',async t=>{
 const{db,request,login}=await fixture(t),admin=await login('weiser@telysta.com'),target=await login('notify-me@example.com'),failing=await login('notice-fail@example.com');
 const upgrade=await request('/api/users/'+target.body.user.id,'PATCH',{role:'member',restrictedAccess:true},admin.cookie);
 assert.equal(upgrade.status,200);
 const upgradeBody=await upgrade.json();
 assert.equal(upgradeBody.notified,true);
 const notice=await db.prepare("SELECT code FROM test_outbox WHERE email='notify-me@example.com' ORDER BY rowid DESC LIMIT 1").first();
 assert.equal(notice.code,'access-notice:member:active:1');
 // SMTP failure on notification must not fail or revert the role change
 const failUpgrade=await request('/api/users/'+failing.body.user.id,'PATCH',{role:'member'},admin.cookie);
 assert.equal(failUpgrade.status,200);
 const failBody=await failUpgrade.json();
 assert.equal(failBody.notified,false);
 assert.equal(failBody.user.role,'member');
 // SMTP 550 RCPT TO rejection returns clear 400 EMAIL_REJECTED and rolls back quota
 const rejected=await request('/api/auth/code','POST',{email:'smtp-reject@example.com',purpose:'register'});
 assert.equal(rejected.status,400);
 assert.equal((await rejected.json()).code,'EMAIL_REJECTED');
 assert.equal((await db.prepare("SELECT count(*) AS count FROM email_codes WHERE email='smtp-reject@example.com'").first()).count,0);
});
