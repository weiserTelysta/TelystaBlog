import { handleArticleImage } from './articleImages';
import { readSyncStatus } from './syncStatus';
import { manageDisplay } from './siteDisplay';
import { HttpError, body, json } from './http';
import { audit, nowSeconds, sessionToken, tokenHash } from './auth';
import { can, type User } from './permissions';
import { BLOG_CATEGORY_IDS } from '../../../src/config/content/blogCategories';
import { normalizePostSlug, postDirectoryForCategory } from '../../../shared/contracts/postPaths.mjs';
import { validatedSource } from './validation';
import { exportBackup } from './backup';
import { describeDocument, editorOptions, patchDocument, type DocumentRecord } from './documentEditor';
import { CONFIG_DEFINITIONS } from './configEditor';
import { editSeries, readSeries, seriesRecord } from './seriesEditor';
import { checkPostPublication, preparePostPublication, webPostPublication } from './postPublication';
import { managePublicationVerification } from './publicationVerification';
import { manageGitConflict } from './postGitSync';
const KINDS = ['post','ebook','gallery','score','config'];
function requireOwner(user: User) { if (!can(user, 'site:manage')) throw new HttpError(403, '需要超级管理员权限。'); }
export async function handleManagement(request: Request, env: ConsoleEnv, user: User, url: URL) {
 const path = url.pathname;
 const media = /^\/api\/documents\/post_(WEISER[a-f0-9]{12})\/images(?:\/([^/]+))?$/.exec(path);
 if (media) {
  requireOwner(user);
  return handleArticleImage(request,env,media[1],media[2]);
 }
 if(path==='/api/management/sync' && request.method==='GET'){
  requireOwner(user);
  return readSyncStatus(env);
 }
 if (path === '/api/management/site-display') {
  requireOwner(user);
  return manageDisplay(request, env, user);
 }
 const verification = /^\/api\/publication\/verification\/(send|confirm)$/.exec(path);
 if (verification) {
  requireOwner(user);
  return managePublicationVerification(request, env, user, verification[1]);
 }
 const postPublication = /^\/api\/documents\/(post_WEISER[a-f0-9]{12})\/publication(?:\/(check|start|status|git))?$/.exec(path);
 if (postPublication) {
  requireOwner(user);
  const [, id, action] = postPublication;
  if (!action) return preparePostPublication(request, env, user, id);
  if (action === 'check') return checkPostPublication(request, env, user, id);
  if (action === 'git') return manageGitConflict(request, env, user, id);
  return webPostPublication(request, env, user, id, action);
 }
 if (path === '/api/dashboard' && request.method === 'GET') {
  if (!can(user, 'site:manage')) return json({ role: user.role, uploads: await env.DB.prepare('SELECT count(*) AS count FROM uploads WHERE owner_id=?1 AND state=\'ready\'').bind(user.id).first() });
  const content = await env.DB.prepare('SELECT kind,count(*) AS count FROM documents GROUP BY kind').all();
  const users = await env.DB.prepare('SELECT role,count(*) AS count FROM users GROUP BY role').all();
  return json({ content: content.results, users: users.results });
 }
 if (path === '/api/series') {
  requireOwner(user);
  const record = await seriesRecord(env);
  if (!record) throw new HttpError(404, '请先导入站点的文章系列配置。', 'SERIES_CONFIG_MISSING');
  if (request.method === 'GET') {
   return json({ series: readSeries(record), categories: editorOptions().categories, revision: record.revision, documentId: record.id });
  }
  if (request.method !== 'PATCH') throw new HttpError(405, '方法不支持。');
  const input = await body(request, 100_000);
  if (input.revision !== record.revision) throw new HttpError(409, '系列已被更新，请重新读取。', 'VERSION_CONFLICT');
  const source = await editSeries(env, record, input);
  const revision = await saveDocument(request, env, user, record, source, record.title, record.access);
  return json({ series: readSeries({ ...record, source }), revision });
 }
 if (path === '/api/editor/options' && request.method === 'GET') {
  requireOwner(user);
  return json(editorOptions(readSeries(await seriesRecord(env))));
 }
 const editorMatch=/^\/api\/documents\/([A-Za-z0-9_-]{1,100})\/editor$/.exec(path);
 if(editorMatch){
  requireOwner(user);
  const record=await env.DB.prepare('SELECT * FROM documents WHERE id=?1').bind(editorMatch[1]).first<DocumentRecord>();
  if(!record)throw new HttpError(404,'内容不存在。');
  if(request.method==='GET')return json({record,editor:describeDocument(record)});
  if(request.method!=='PATCH')throw new HttpError(405,'方法不支持。');
  const input=await body(request,1_200_000);
  if(!Number.isSafeInteger(input.revision))throw new HttpError(400,'版本无效。');
  if(input.revision!==record.revision)throw new HttpError(409,'内容已被更新，请对照最新版本合并。','VERSION_CONFLICT');
  let base=record;
  if(input.restoreRevision!==undefined){
   if(!Number.isSafeInteger(input.restoreRevision)||Number(input.restoreRevision)<1)throw new HttpError(400,'历史版本无效。');
   const old=await env.DB.prepare('SELECT source FROM document_revisions WHERE document_id=?1 AND revision=?2').bind(record.id,input.restoreRevision).first<{source:string}>();
   if(!old)throw new HttpError(404,'历史版本不存在。');
   base={...record,source:old.source};
  }
  const series = record.kind === 'post' ? readSeries(await seriesRecord(env)) : undefined;
  const next=patchDocument(base,input,series);
  const source=validatedSource(record.kind,record.id,next.source,next.access as 'public'|'protected');
  const revision=await saveDocument(request,env,user,record,source,next.title,next.access);
  return json({ok:true,revision,record:{...record,...next,source,revision,state:'draft'},editor:describeDocument({...record,...next,source,revision})});
 }
 if (path === '/api/documents' && request.method === 'GET') {
  requireOwner(user); const kind = url.searchParams.get('kind') || 'post';
  if (!KINDS.includes(kind)) throw new HttpError(400, '内容类型无效。');
  const query = (url.searchParams.get('q') || '').slice(0,100), offset = Math.min(100000, Math.max(0, Number(url.searchParams.get('offset')) || 0));
  const limitParam = Number(url.searchParams.get('limit') || 100);
  const limit = Number.isSafeInteger(limitParam) ? Math.min(100, Math.max(5, limitParam)) : 100;
  if(kind==='post') {
   const filter=url.searchParams.get('filter')||'all';
   const view=`WITH articles AS (
    SELECT d.id,d.kind,d.title,d.source_path,d.access,d.state,d.revision,d.updated_at,j.state AS job,j.pr_number,
     (SELECT max(revision) FROM post_publication_jobs WHERE document_id=d.id AND state='live') AS live,
     CASE WHEN EXISTS(SELECT 1 FROM post_git_conflicts WHERE document_id=d.id)
       OR (j.state IN ('failed','conflict') AND j.revision=d.revision) THEN 'attention'
      WHEN j.state IN ('queued','checking','deploying') THEN 'running'
      WHEN d.state='draft' THEN 'draft' ELSE 'done' END AS phase
    FROM documents d LEFT JOIN post_publication_jobs j ON j.document_id=d.id AND j.revision=(
     SELECT max(revision) FROM post_publication_jobs WHERE document_id=d.id)
    WHERE d.kind='post' AND instr(d.title,?1)>0
   ) SELECT * FROM articles WHERE ?2='all' OR phase=?2`;
   const [records,total]=await env.DB.batch([
    env.DB.prepare(view+' ORDER BY updated_at DESC,id LIMIT ?3 OFFSET ?4').bind(query,filter,limit,offset),
    env.DB.prepare('SELECT count(*) AS count FROM ('+view+')').bind(query,filter)]);
   return json({records:records.results,total:total.results[0],limit});
  }
  const records = await env.DB.prepare('SELECT id,kind,title,source_path,access,state,revision,updated_at FROM documents WHERE kind=?1 AND instr(title,?2)>0 ORDER BY updated_at DESC,id LIMIT ?3 OFFSET ?4').bind(kind,query,limit,offset).all();
  const total = await env.DB.prepare('SELECT count(*) AS count FROM documents WHERE kind=?1 AND instr(title,?2)>0').bind(kind,query).first();
  return json({ records: kind==='config'?records.results.map(record=>({...record,settings:CONFIG_DEFINITIONS.filter(def=>def.file===record.source_path)})):records.results, total, limit });
 }
 if (path === '/api/documents' && request.method === 'POST') {
  requireOwner(user); const input = await body(request);
  if (input.kind !== 'post' || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 300) throw new HttpError(400, '请填写文章标题。');
  const category = typeof input.category === 'string' ? input.category : 'notes';
  if (!(BLOG_CATEGORY_IDS as readonly string[]).includes(category)) throw new HttpError(400, '分类不存在。');
  const uuid = crypto.randomUUID().replaceAll('-', '').slice(0, 12), id = 'post_WEISER' + uuid;
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
  const source = `---\nuuid: ${JSON.stringify(uuid)}\ntitle: ${JSON.stringify(input.title.trim())}\ndescription: 待补充摘要\npublishedAt: ${date}\nupdatedAt: ${date}\ncategory: ${category}\ndraft: true\ntags: []\n---\n\n# ${input.title.trim()}\n\n`;
  const slug = Array.from(normalizePostSlug(input.title)).slice(0,52).join('') || 'article';
  const stem = `src/content/weiser-posts/${postDirectoryForCategory(category)}/${date}-${slug}`;
  const exists = await env.DB.prepare('SELECT id FROM documents WHERE source_path=?1').bind(stem+'.md').first();
  const sourcePath = stem + (exists ? '-' + uuid : '') + '.md';
  await env.DB.prepare('INSERT INTO documents(id,kind,title,source_path,source,owner_id,updated_at,imported_at) VALUES(?1,\'post\',?2,?3,?4,?5,?6,?6)').bind(id,input.title.trim(),sourcePath,source,user.id,nowSeconds()).run();
  await audit(env,user.id,'documents.create',id); return json({ id },201);
 }
 const documentId = /^\/api\/documents\/([A-Za-z0-9_-]{1,100})$/.exec(path)?.[1];
 if (documentId && request.method === 'GET') {
  requireOwner(user);
  const record = await env.DB.prepare('SELECT * FROM documents WHERE id=?1').bind(documentId).first();
  if (!record) throw new HttpError(404, '内容不存在。'); return json(record);
 }
 if (documentId && request.method === 'PUT') {
  requireOwner(user); const input = await body(request, 1_200_000);
  if (typeof input.source !== 'string' || input.source.length > 1_000_000 || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 300 || !Number.isSafeInteger(input.revision)) throw new HttpError(400, '内容、标题或版本无效。');
  const access = input.access === 'protected' ? 'protected' : input.access === 'public' ? 'public' : null;
  if (!access) throw new HttpError(400, '可见范围无效。');
  const current = await env.DB.prepare('SELECT source,revision,kind FROM documents WHERE id=?1').bind(documentId).first<{ source: string; revision: number; kind: string }>();
  if (!current) throw new HttpError(404, '内容不存在。');
  if (current.revision !== input.revision) throw new HttpError(409, '内容已被其他编辑更新，请重新读取并合并。');
  const source = validatedSource(current.kind,documentId,input.source,access);
  const revision=await saveDocument(request,env,user,{id:documentId,revision:current.revision},source,input.title.trim(),access);
  return json({ok:true,revision});
 }
 if (path === '/api/export' && request.method === 'GET') {
  requireOwner(user);
  const type = url.searchParams.get('type') || 'all';
  if (![...KINDS,'users','uploads','audit','all','comments'].includes(type)) throw new HttpError(400, '备份类型无效。');
  return exportBackup(env,user.id,type,KINDS);
 }
 if (path === '/api/audit' && request.method === 'GET') {
  requireOwner(user);
  const pageParam = Number(url.searchParams.get('page') || 1);
  if (!Number.isSafeInteger(pageParam) || pageParam < 1 || pageParam > 4000) {
   throw new HttpError(400, '页码无效。');
  }
  const pageSizeParam = Number(url.searchParams.get('pageSize') || 15);
  const pageSize = Number.isSafeInteger(pageSizeParam) ? Math.min(50, Math.max(5, pageSizeParam)) : 15;
  const actionPrefix = (url.searchParams.get('action') || '').trim().slice(0, 64);
  const query = (url.searchParams.get('q') || '').trim().slice(0, 100);
  const where = `(?1='' OR a.action=?1 OR instr(a.action, ?1 || '.')=1)
   AND (?2='' OR instr(lower(a.action), lower(?2))>0 OR instr(lower(coalesce(a.target_id,'')), lower(?2))>0 OR instr(lower(coalesce(u.email,'')), lower(?2))>0 OR instr(lower(coalesce(u.display_name,'')), lower(?2))>0)`;
  const offset = (pageParam - 1) * pageSize;
  const [rows, countRow] = await env.DB.batch([
   env.DB.prepare(`SELECT a.id,a.action,a.target_id,a.created_at,u.email,u.display_name,u.username
    FROM audit_events a LEFT JOIN users u ON u.id=a.actor_id
    WHERE ${where}
    ORDER BY a.created_at DESC, a.id DESC LIMIT ?3 OFFSET ?4`).bind(actionPrefix, query, pageSize, offset),
   env.DB.prepare(`SELECT count(*) AS count FROM audit_events a LEFT JOIN users u ON u.id=a.actor_id WHERE ${where}`).bind(actionPrefix, query),
  ]);
  const total = Number((countRow.results[0] as { count: number } | undefined)?.count || 0);
  return json({ records: rows.results, total, page: pageParam, pageSize });
 }
 throw new HttpError(404, '未找到接口。');
}

async function saveDocument(request:Request,env:ConsoleEnv,user:User,record:Pick<DocumentRecord,'id'|'revision'>,source:string,title:string,access:string){
 if(!title.trim()||title.length>300||source.length>1_000_000)throw new HttpError(400,'内容或标题无效。');
 const token=sessionToken(request.headers.get('Cookie'));if(!token)throw new HttpError(401,'请重新登录。');
 const sessionHash=await tokenHash(token),now=nowSeconds();
 const permission="EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?5 AND s.user_id=?1 AND s.expires_at>?2 AND s.credential_version=u.credential_version AND u.status='active')";
 const changed=await env.DB.batch([
  env.DB.prepare(`INSERT INTO document_revisions(document_id,revision,source,actor_id,created_at) SELECT id,revision,source,?1,?2 FROM documents WHERE id=?3 AND revision=?4 AND ${permission}`).bind(user.id,now,record.id,record.revision,sessionHash),
  env.DB.prepare(`UPDATE documents SET source=?6,title=?7,access=?8,state='draft',revision=revision+1,updated_at=?2 WHERE id=?3 AND revision=?4 AND ${permission} RETURNING revision`).bind(user.id,now,record.id,record.revision,sessionHash,source,title.trim(),access),
  env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,target_id,created_at) SELECT ?1,?2,'documents.save',?3,?4 WHERE changes()=1").bind(crypto.randomUUID(),user.id,record.id,now),
 ]);
 if(!changed[1].results.length)throw new HttpError(409,'版本或登录状态已改变，输入未保存。','VERSION_CONFLICT');
 return (changed[1].results[0] as {revision:number}).revision;
}
