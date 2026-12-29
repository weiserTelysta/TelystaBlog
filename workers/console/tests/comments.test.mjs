import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.mjs';
async function documents(db){
 for(const [id,kind,access] of [['post_public','post','public'],['ebook_public','ebook','public'],['ebook_protected','ebook','protected']])await db.prepare("INSERT INTO documents(id,kind,title,source,access,state,updated_at,imported_at) VALUES(?1,?2,'Fixture discussion','{}',?3,'published',0,0)").bind(id,kind,access).run();
}
const endpoint='/api/comments?kind=ebook&id=public';
test('公开讨论匿名可读，已验证普通账户直接发表；作者使用用户名，不泄露邮箱',async t=>{
 const{db,request,login}=await fixture(t);await documents(db);
 assert.equal((await request(endpoint)).status,200);assert.equal((await request(endpoint,'POST',{body:'hello'})).status,401);
 const reader=await login('comments@example.com');const attack="<img src=x onerror=alert(1)> '; DROP TABLE users; --";
 const posted=await request(endpoint,'POST',{body:attack},reader.cookie);assert.equal(posted.status,201);const{id}=await posted.json();
 const data=await(await request(endpoint)).json();assert.equal(data.records.length,1);assert.equal(data.records[0].body,attack);assert.equal(data.records[0].authorName,reader.body.user.username);assert(!JSON.stringify(data).includes('comments@example.com'));assert.equal(data.viewer,null);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM users WHERE email=?1').bind('comments@example.com').first()).n,1);
 const reply=await request(endpoint,'POST',{body:'Reply',parentId:id},reader.cookie);assert.equal(reply.status,201);
 const after=await(await request(endpoint)).json();assert.equal(after.records.find(c=>c.parentId===id).parentAuthorName,reader.body.user.username);
 const replyId=(await reply.json()).id;
 const secondReader=await login('second-replier@example.com');
 const nested=await request(endpoint,'POST',{body:'Nested reply',parentId:replyId},secondReader.cookie);
 assert.equal(nested.status,201);
 const nestedId=(await nested.json()).id;
 const withNested=await(await request(endpoint)).json();
 const nestedRow=withNested.records.find(c=>c.id===nestedId);
 assert.equal(nestedRow.parentId,id);
 assert.equal(nestedRow.replyToId,replyId);
 assert.equal(nestedRow.replyToAuthorName,reader.body.user.username);
 await db.prepare('UPDATE users SET email_verified_at=NULL WHERE id=?1').bind(reader.body.user.id).run();
 assert.equal((await request(endpoint,'POST',{body:'Unverified'},reader.cookie)).status,401);
});
test('滚动一分钟原子限制十条，账户独立，过期窗口恢复',async t=>{
 const{db,request,login}=await fixture(t);await documents(db);const a=await login('a@example.com'),b=await login('b@example.com');
 const responses=await Promise.all(Array.from({length:14},(_,i)=>request(endpoint,'POST',{body:'Comment '+i},a.cookie)));
 assert.equal(responses.filter(r=>r.status===201).length,10);assert.equal(responses.filter(r=>r.status===429).length,4);
 assert.equal((await request(endpoint,'POST',{body:'Separate account'},b.cookie)).status,201);
 await db.prepare('UPDATE comment_limits SET timestamps=?1 WHERE user_id=?2').bind(JSON.stringify(Array(10).fill(Math.floor(Date.now()/1000)-61)),a.body.user.id).run();
 assert.equal((await request(endpoint,'POST',{body:'Window expired'},a.cookie)).status,201);
});
test('权限按主题检查，普通角色无私有权限，站主和明确授权者可访问',async t=>{
 const{db,request,login}=await fixture(t);await documents(db);const reader=await login('access@example.com'),owner=await login('weiser@telysta.com'),privateEndpoint='/api/comments?kind=ebook&id=protected';
 assert.equal((await request(privateEndpoint)).status,404);
 await db.prepare("UPDATE users SET role='superuser',restricted_access=0 WHERE id=?1").bind(reader.body.user.id).run();
 assert.equal((await request(privateEndpoint,'POST',{body:'No grant'},reader.cookie)).status,404);
 assert.equal((await request(privateEndpoint,'POST',{body:'Owner'},owner.cookie)).status,201);
 await db.prepare('UPDATE users SET restricted_access=1 WHERE id=?1').bind(reader.body.user.id).run();
 assert.equal((await request(privateEndpoint,'GET',undefined,reader.cookie)).status,200);
 await db.prepare('UPDATE users SET restricted_access=0 WHERE id=?1').bind(reader.body.user.id).run();
 assert.equal((await request(privateEndpoint,'GET',undefined,reader.cookie)).status,404);
 assert.equal((await(await request('/api/comments/manage','GET',undefined,reader.cookie)).json()).total,0);
});
test('自己的编辑删除、管理员隐藏恢复删除，以及审核审计失败回滚',async t=>{
 const{db,request,login}=await fixture(t);await documents(db);const a=await login('author@example.com'),other=await login('other@example.com'),owner=await login('weiser@telysta.com');
 const{id}=await(await request(endpoint,'POST',{body:'Original'},a.cookie)).json();const path='/api/comments/'+id;
 assert.equal((await request(path,'PATCH',{body:'Attack'},other.cookie)).status,403);assert.equal((await request(path,'DELETE',undefined,other.cookie)).status,403);
 assert.equal((await request(path,'PATCH',{body:'Edited'},a.cookie)).status,200);
 assert.equal((await request(path,'PATCH',{state:'hidden'},owner.cookie)).status,200);assert.equal((await(await request(endpoint)).json()).records.length,0);
 assert.equal((await request(path,'PATCH',{state:'visible'},owner.cookie)).status,200);
 await db.exec("CREATE TRIGGER fail_comment_audit BEFORE INSERT ON audit_events WHEN NEW.action='comments.delete' BEGIN SELECT RAISE(ABORT,'Audit unavailable'); END;");
 assert.equal((await request(path,'DELETE',undefined,owner.cookie)).status,503);
 assert.equal((await db.prepare('SELECT state FROM comments WHERE id=?1').bind(id).first()).state,'visible');
 await db.exec('DROP TRIGGER fail_comment_audit');assert.equal((await request(path,'DELETE',undefined,owner.cookie)).status,200);
 assert.equal((await(await request(endpoint)).json()).records.length,0);
 assert.equal((await db.prepare('SELECT body FROM comments WHERE id=?1').bind(id).first()).body,'');
});
test('评论分页在同秒时间戳下保持稳定，不重复，不泄露草稿与跨主题回复',async t=>{
 const{db,request,login}=await fixture(t);await documents(db);const a=await login('cursor@example.com');
 for(let i=0;i<23;i++)await db.prepare("INSERT INTO comments(id,document_id,author_id,body,state,created_at,updated_at) VALUES(?1,'ebook_public',?2,?3,'visible',100,100)").bind(crypto.randomUUID(),a.body.user.id,'Row '+i).run();
 const first=await(await request(endpoint)).json();assert.equal(first.records.length,20);
 const next=await(await request(endpoint+'&before='+first.nextCursor)).json();assert.equal(next.records.length,3);assert.equal(new Set([...first.records,...next.records].map(x=>x.id)).size,23);
 assert.equal((await request('/api/comments?kind=post&id=public','POST',{body:'Wrong thread',parentId:first.records[0].id},a.cookie)).status,400);
 await db.exec("INSERT INTO documents(id,kind,title,source,state,updated_at,imported_at) VALUES('post_draft','post','Private draft','secret','draft',0,0)");
 assert.equal((await request('/api/comments?kind=post&id=draft')).status,404);
 assert.equal((await request('/api/comments?kind=post&id=%27%20OR%201=1')).status,400);
 assert.equal((await request(endpoint,'POST',{body:'Origin attack'},a.cookie,{Origin:'https://evil.example'})).status,403);
});

test('评论纳入站主备份，按内容类型隔离，未授权账户不能导出',async t=>{
 const{db,request,login}=await fixture(t);await documents(db);const a=await login('backup@example.com'),owner=await login('weiser@telysta.com');
 await request(endpoint,'POST',{body:'Ebook discussion'},a.cookie);await request('/api/comments?kind=post&id=public','POST',{body:'Article discussion'},a.cookie);
 assert.equal((await request('/api/export?type=comments','GET',undefined,a.cookie)).status,403);
 for(const[type,count]of[['all',2],['comments',2],['ebook',1],['post',1]]){const r=await request('/api/export?type='+type,'GET',undefined,owner.cookie);assert.equal(r.status,200);const d=await r.json();assert.equal(d.comments.length,count);assert.equal(d.completed,true);assert.equal(d.sessions,undefined);}
});

test('选文随主评论保存在站内讨论，普通评论和编辑原样可用', async t => {
 const { db, request, login } = await fixture(t);
 await documents(db);
 const reader = await login('quote@example.com');
 const url = '/api/comments?kind=post&id=public';
 const quote = { revision: 'f'.repeat(64), block: 3, start: 2, exact: '原来的句子。下一句。', prefix: '读者', suffix: '再次出现。' };
 assert.equal((await request(url, 'POST', { body: '读后感', quote })).status, 401);
 assert.equal((await request(url, 'POST', { body: '太短', quote: { ...quote, exact: '字' } }, reader.cookie)).status, 400);
 const result = await request(url, 'POST', { body: '读后感', quote }, reader.cookie);
 assert.equal(result.status, 201);
 const { id } = await result.json();
 assert.deepEqual((await (await request(url)).json()).records[0].quote, quote);
 assert.equal((await request('/api/comments/' + id, 'PATCH', { body: '修订读后感' }, reader.cookie)).status, 200);
 assert.equal((await request(url, 'POST', { body: '回复', parentId: id, quote }, reader.cookie)).status, 400);
 assert.deepEqual((await (await request(url)).json()).records[0].quote, quote);
 assert.equal((await request('/api/comments/' + id, 'DELETE', undefined, reader.cookie)).status, 200);
 assert.equal((await db.prepare('SELECT quote_selector FROM comments WHERE id = ?1').bind(id).first()).quote_selector, null);
});

test('短访问令牌过期但刷新令牌有效时，讨论接口提示 refreshAvailable 且发言返回 SESSION_REQUIRED', async t => {
 const { db, request, login } = await fixture(t);
 await documents(db);
 await login('refresh-comment@example.com');
 const signin = await request('/api/auth/login', 'POST', {
  identifier: 'refresh-comment@example.com',
  password: 'Fixture library passphrase 2026!',
  remember: true,
 });
 assert.equal(signin.status, 200);
 const cookies = signin.headers.getSetCookie().map(line => line.split(';')[0]);
 const refreshOnly = cookies.find(part => part.startsWith('__Host-telysta-refresh='));
 assert.ok(refreshOnly);
 const url = '/api/comments?kind=post&id=public';

 // Anonymous visitor gets refreshAvailable: false
 const anon = await (await request(url)).json();
 assert.equal(anon.viewer, null);
 assert.equal(anon.refreshAvailable, false);

 // Logged-in user with expired short access cookie but valid refresh cookie gets refreshAvailable: true
 const stale = await (await request(url, 'GET', undefined, refreshOnly)).json();
 assert.equal(stale.viewer, null);
 assert.equal(stale.refreshAvailable, true);

 // Attempting to post with expired short token returns 401 SESSION_REQUIRED (public & protected threads)
 const denied = await request(url, 'POST', { body: '测试续期' }, refreshOnly);
 assert.equal(denied.status, 401);
 assert.equal((await denied.json()).code, 'SESSION_REQUIRED');
 const deniedProtected = await request('/api/comments?kind=ebook&id=protected', 'POST', { body: '受保护续期' }, refreshOnly);
 assert.equal(deniedProtected.status, 401);
 assert.equal((await deniedProtected.json()).code, 'SESSION_REQUIRED');
});

test('文献档案支持选句讨论，拒绝含换行符的跨段伪造选文，文段称赞含防刷上限', async t => {
 const { db, request, login } = await fixture(t);
 await documents(db);
 const reader = await login('archive-reader@example.com');
 const archiveUrl = '/api/comments?kind=resource&id=quintessence';
 const validQuote = { revision: 'a'.repeat(64), block: 1, start: 0, exact: '元素法典是一套民间技术文献。', prefix: '', suffix: '' };
 const multilineQuote = { ...validQuote, exact: '第一段\n第二段' };

 assert.equal((await request('/api/comments?kind=resource&id=unknown')).status, 404);
 assert.equal((await request(archiveUrl)).status, 200);
 assert.equal((await request(archiveUrl, 'POST', { body: '跨段伪造', quote: multilineQuote }, reader.cookie)).status, 400);

 const posted = await request(archiveUrl, 'POST', { body: '珍贵的历史切片。', quote: validQuote }, reader.cookie);
 assert.equal(posted.status, 201);
 const list = await (await request(archiveUrl)).json();
 assert.equal(list.records.length, 1);
 assert.deepEqual(list.records[0].quote, validQuote);

 // Passage applause API: anonymous dedup, toggle, and per-block anti-abuse cap (8)
 const applauseUrl = '/api/passage-reactions?kind=resource&id=quintessence';
 const tokenA = { 'X-Telysta-Reaction': 'a'.repeat(64) };
 const tokenB = { 'X-Telysta-Reaction': 'b'.repeat(64) };
 assert.equal((await request(applauseUrl, 'PUT', { quote: multilineQuote, liked: true }, undefined, tokenA)).status, 400);
 const firstLike = await request(applauseUrl, 'PUT', { quote: validQuote, liked: true }, undefined, tokenA);
 assert.equal(firstLike.status, 200);
 assert.equal((await firstLike.json()).count, 1);
 const secondLike = await request(applauseUrl, 'PUT', { quote: validQuote, liked: true }, undefined, tokenB);
 assert.equal((await secondLike.json()).count, 2);
 const fetched = await (await request(applauseUrl, 'GET', undefined, undefined, tokenA)).json();
 assert.equal(fetched.records.length, 1);
 assert.equal(fetched.records[0].liked, true);
 assert.equal(fetched.records[0].count, 2);
 const unlike = await request(applauseUrl, 'PUT', { quote: validQuote, liked: false }, undefined, tokenA);
 assert.equal((await unlike.json()).count, 1);

 // Fill remaining 7 distinct passages in block 1 -> 8 total allowed, 9th rejected with 429
 for (let i = 1; i <= 7; i++) {
  const q = { ...validQuote, start: i * 10, exact: `同段选句编号${i}` };
  assert.equal((await request(applauseUrl, 'PUT', { quote: q, liked: true }, undefined, tokenA)).status, 200);
 }
 const ninth = await request(applauseUrl, 'PUT', { quote: { ...validQuote, start: 90, exact: '超出单段上限的第九句' }, liked: true }, undefined, tokenA);
 assert.equal(ninth.status, 429);
});
