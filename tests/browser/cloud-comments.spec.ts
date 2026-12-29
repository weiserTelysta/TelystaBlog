import { test, expect } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';
const book='WEISER82d055db40bc';
const post='WEISER1cb3c69c6556';

for (const { path, width } of [
 { path: `/blog/${post}/`, width: 1440 },
 { path: `/ebooks/${book}/`, width: 320 },
]) {
 test(`公开讨论在匿名接口返回 401 或不可用时仍可登录 ${path}`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let status = 401;
  await page.route('**/console/api/comments?**', route => status === 401
   ? route.fulfill({ status, json: { error: '请先登录。' } })
   : route.fulfill({ status, body: 'Unavailable' }));
  await page.goto(path);
  const discussion = page.locator('#discussion');
  const jump = page.getByRole('link', { name: '查看讨论' });
  await jump.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#discussion$/);
  await expect(discussion.getByRole('heading', { name: '讨论' })).toBeInViewport();
  const login = discussion.getByRole('link', { name: '登录参与' });
  expect(new URL(await login.getAttribute('href') ?? '', 'https://telysta.com').searchParams.get('returnTo')).toBe(`${path}#discussion`);
  await expect(discussion.locator('[data-comments-status]')).toBeEmpty();
  await expect(discussion.getByRole('heading').locator('.discussion-icon__petal')).toHaveCount(1);
  await expect(login).toHaveCSS('text-decoration-line', 'none');
  await expect(discussion.locator('form')).toBeVisible();
  await expect(discussion.getByRole('button', { name: '登录并发表' })).toBeVisible();
  await discussion.locator('[data-comments-input]').focus();
  await page.keyboard.press('Tab');
  await expect(login).toBeFocused();
  await expect(login).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await discussion.screenshot({ path: info.outputPath(`guest-discussion-${width}.png`) });

  status = 503;
  await discussion.getByRole('button', { name: '刷新' }).click();
  await expect(discussion.locator('[data-comments-status]')).toContainText('讨论暂时无法加载');
  await expect(login).toBeVisible();
 });
}

test('关闭脚本时，文章的登录回跳链接仍在页面上', async ({ browser, baseURL }) => {
 const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
 try {
  const page = await context.newPage();
  await page.goto(`/blog/${post}/#discussion`);
  const discussion = page.locator('#discussion');
  const login = discussion.getByRole('link', { name: '登录参与' });
  await expect(login).toBeVisible();
  expect(new URL(await login.getAttribute('href') ?? '', 'https://telysta.com').searchParams.get('returnTo')).toBe(`/blog/${post}/#discussion`);
  await expect(discussion.getByRole('button', { name: '刷新' })).toHaveCount(0);
 } finally {
  await context.close();
 }
});

test('匿名读者加载较早的主评论后，回复会归入原讨论', async ({ page }) => {
 const parent = { id: 'parent', authorName: '读者甲', body: '这是一条主评论', parentId: null, parentAuthorName: null, createdAt: 1780000000, updatedAt: 1780000000, canEdit: false, canDelete: false };
 const reply = { ...parent, id: 'reply', authorName: '读者乙', body: '这是同一条讨论的回复', parentId: parent.id, parentAuthorName: parent.authorName, createdAt: 1780000001 };
 await page.route('**/console/api/comments?**', route => {
  const older = new URL(route.request().url()).searchParams.has('before');
  return route.fulfill({ json: { records: [older ? parent : reply], nextCursor: older ? null : 'older', viewer: null } });
 });
 await page.goto(`/blog/${post}/#discussion`);
 const discussion = page.locator('#discussion');
 await expect(discussion.getByText(reply.body)).toBeVisible();
 await expect(discussion.getByText('回复 读者甲')).toBeVisible();
 await expect(discussion.getByRole('textbox')).toBeVisible();
 await discussion.getByRole('button', { name: '更早的评论' }).click();
 const thread = discussion.locator('.cloud-comment-thread').filter({ hasText: parent.body });
 await expect(thread.locator('.cloud-comment-thread__replies')).toContainText(reply.body);
 await expect(discussion.getByText(reply.body)).toHaveCount(1);
});

test('未获授权时，受限书页不显示讨论入口或内容', async ({ page }) => {
 await page.route('**/console/api/comments?**', route => route.fulfill({ status: 404, json: { error: '此讨论暂时不可访问。' } }));
 await page.goto('/ebooks/WEISER2c9bb8942cfd/#discussion');
 await expect(page.locator('#discussion')).toBeAttached();
 await expect(page.locator('#discussion')).toBeHidden();
 await expect(page.getByRole('link', { name: '查看讨论' })).toHaveCount(0);
});

for(const width of [390,1440])test('云端讨论匿名登录入口、键盘焦点、文本安全及双语管理：'+width,async({page,context},info)=>{
 test.setTimeout(60000);const fixture=await createPlatformFixture();const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
 try{
  await fixture.attach(context);await page.setViewportSize({width,height:1000});await page.emulateMedia({reducedMotion:'reduce'});
  await fixture.db.prepare("INSERT INTO documents(id,kind,title,source,state,access,updated_at,imported_at) VALUES(?1,'ebook','Fixture book','{}','published','public',0,0)").bind('ebook_'+book).run();
  await page.goto('https://telysta.com/ebooks/'+book+'/');const discussion=page.locator('[data-cloud-comments]');
  await expect(discussion.getByRole('link',{name:'登录参与'})).toBeVisible();await expect(discussion.locator('form')).toBeVisible();
  await expect(discussion.getByRole('button',{name:'登录并发表'})).toBeVisible();
  const loginHref=await discussion.getByRole('link',{name:'登录参与'}).getAttribute('href');expect(loginHref).toContain('returnTo=');
  await fixture.login(page,'discussion@example.com');await expect(page.locator('#account')).toBeVisible();
  await page.goto('https://telysta.com/ebooks/'+book+'/#discussion');await expect(discussion.locator('form')).toBeVisible();await expect(discussion.getByRole('link',{name:'登录参与'})).toBeHidden();
  const text=discussion.getByRole('textbox',{name:'写评论',exact:true});await text.fill('<img src=x onerror=alert(1)> 阅读中的一个问题');await discussion.getByRole('button',{name:'发表评论',exact:true}).click();await expect(discussion.locator('article')).toHaveCount(1);
  expect(await discussion.locator('article img').count()).toBe(0);
  const replyButton = discussion.getByRole('button',{name:'回复',exact:true});
  const replies = discussion.locator('.cloud-comment-thread__replies');
  await text.fill('另一个还没写完的问题');
  await replyButton.click();
  const replyInput = replies.getByRole('textbox', { name: /^回复 / });
  await expect(replyInput).toBeFocused();
  await expect(replyInput).toHaveValue('');
  await replyInput.fill('我也读到了这里。');
  await discussion.getByRole('button',{name:'取消回复',exact:true}).click();
  await expect(replyButton).toBeFocused();
  await expect(text).toHaveValue('另一个还没写完的问题');
  await replyButton.click();
  await expect(replyInput).toHaveValue('我也读到了这里。');
  await replies.getByRole('button',{name:'发表评论',exact:true}).click();
  await expect(replies.locator('article')).toContainText('我也读到了这里。');
  // Verify 2nd-level reply button works and renders "回复 <author>"
  const secondLevelReplyBtn = replies.locator('article').first().getByRole('button', { name: '回复', exact: true });
  await expect(secondLevelReplyBtn).toBeVisible();
  await secondLevelReplyBtn.click();
  const secondLevelInput = replies.getByRole('textbox', { name: /^回复 / });
  await secondLevelInput.fill('二级回复也能无缝续聊。');
  await replies.getByRole('button', { name: '发表评论', exact: true }).click();
  await expect(replies.locator('article').filter({ hasText: '二级回复也能无缝续聊。' })).toContainText('回复 ');
  await expect(text).toHaveValue('另一个还没写完的问题');
  const mainComment = discussion.locator('article').filter({ hasText: '阅读中的一个问题' });
  await mainComment.getByRole('button',{name:'编辑',exact:true}).click();await mainComment.getByRole('button',{name:'取消',exact:true}).click();await expect(mainComment.getByRole('button',{name:'编辑',exact:true})).toBeFocused();
  await mainComment.getByRole('button',{name:'删除',exact:true}).click();await mainComment.getByRole('button',{name:'取消',exact:true}).click();await expect(mainComment.getByRole('button',{name:'删除',exact:true})).toBeFocused();
  await discussion.screenshot({path:info.outputPath('discussion-'+width+'.png')});
  await context.clearCookies();
  await page.reload();
  await expect(replies).toContainText('我也读到了这里。');
  await expect(discussion.getByRole('textbox')).toBeVisible();
  await discussion.screenshot({path:info.outputPath('anonymous-thread-'+width+'.png')});
  // Guest write-first -> click "登录并发表" -> modal login -> auto-submit!
  await discussion.getByRole('textbox', { name: '写评论', exact: true }).fill('先写后登自动发表测试。');
  await discussion.getByRole('button', { name: '登录并发表', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '参与讨论' });
  const frame = dialog.frameLocator('iframe');
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL('https://telysta.com/ebooks/'+book+'/#discussion');
  await frame.getByLabel('用户名或邮箱').fill('discussion@example.com');
  await frame.getByLabel('密码',{exact:true}).fill('Browser fixture library passphrase 2026!');
  await frame.getByRole('button',{name:'登录',exact:true}).click();
  await expect(dialog).not.toBeVisible();
  await expect(page).toHaveURL('https://telysta.com/ebooks/'+book+'/#discussion');
  await expect(discussion.locator('article').filter({ hasText: '先写后登自动发表测试。' })).toBeVisible();
  await expect(discussion.locator('form')).toBeVisible();
  await context.clearCookies();await fixture.login(page,'weiser@telysta.com');await expect(page.locator('#account')).toBeVisible();
  const navOpen = page.getByRole('button',{name:'打开导航',exact:true});
  const navClose = page.getByRole('button',{name:'关闭导航',exact:true});
  if(await navOpen.isVisible())await navOpen.click();
  await page.getByRole('link',{name:'评论管理',exact:true}).click();await expect(page.locator('#workspace')).toContainText('阅读中的一个问题');
  if(await navOpen.isVisible())await navOpen.click();
  await expect(page.getByRole('link',{name:'评论管理',exact:true})).toBeVisible();
  if(await navClose.isVisible())await navClose.click();
  await page.locator('#console-language').click();await expect(page.getByRole('button',{name:'Hide',exact:true}).first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('moderation-'+width+'.png')});
  await page.getByRole('button',{name:'Hide',exact:true}).first().click();await expect(page.getByRole('button',{name:'Restore',exact:true})).toBeVisible();expect(errors).toEqual([]);
 }finally{await context.unrouteAll({behavior:'wait'});await fixture.mf.dispose();}
});

test('短令牌过期后讨论自动续期：首屏续期、发表 401 自动重试且瞬时故障保留草稿', async ({ page }) => {
 const viewer = { id: 'user-refresh', displayName: '续期读者', avatarUrl: null };
 let sessionFresh = false;
 let refreshStatus = 200;
 let postedBody = '';
 await page.route('**/console/api/auth/session', route => route.fulfill({
  json: sessionFresh ? { user: viewer, restricted: false, refreshAvailable: false } : { user: null, restricted: false, refreshAvailable: true },
 }));
 await page.route('**/console/api/auth/refresh', route => {
  if (refreshStatus !== 200) return route.fulfill({ status: refreshStatus, json: { error: '服务暂时不可用' } });
  sessionFresh = true;
  return route.fulfill({ status: 200, json: { user: viewer, restricted: false } });
 });
 await page.route('**/console/api/comments?**', async route => {
  const req = route.request();
  if (req.method() === 'POST') {
   if (!sessionFresh) return route.fulfill({ status: 401, json: { error: '请先登录。', code: 'SESSION_REQUIRED' } });
   postedBody = req.postDataJSON().body;
   return route.fulfill({ status: 201, json: { ok: true, id: 'c-new' } });
  }
  const records = postedBody ? [{ id: 'c-new', authorName: viewer.displayName, body: postedBody, parentId: null, parentAuthorName: null, createdAt: 1780000010, updatedAt: 1780000010, canEdit: true, canDelete: true }] : [];
  return route.fulfill({
   json: { records, nextCursor: null, viewer: sessionFresh ? viewer : null, refreshAvailable: !sessionFresh },
  });
 });

 await page.goto(`/blog/${post}/#discussion`);
 const discussion = page.locator('#discussion');
 const textbox = discussion.getByRole('textbox', { name: '写评论', exact: true });
 // Initial load saw refreshAvailable: true -> automatically refreshed into signed-in state.
 await expect(textbox).toBeVisible();

 // Simulate short token expiring while user drafts, and a transient 503 on refresh: draft MUST remain intact.
 sessionFresh = false;
 refreshStatus = 503;
 await textbox.fill('写了一半的珍贵草稿');
 await discussion.getByRole('button', { name: '发表评论', exact: true }).click();
 await expect(textbox).toBeVisible();
 await expect(textbox).toHaveValue('写了一半的珍贵草稿');
 await expect(discussion.locator('[data-comments-form-status]')).toContainText('暂时无法');

 // Once refresh recovers, submitting again auto-refreshes after 401 and posts seamlessly.
 refreshStatus = 200;
 await discussion.getByRole('button', { name: '发表评论', exact: true }).click();
 await expect(discussion.getByText('写了一半的珍贵草稿')).toBeVisible();
 await expect(textbox).toHaveValue('');
});
