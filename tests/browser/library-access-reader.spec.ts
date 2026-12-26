import { test, expect } from '@playwright/test';
import JSZip from 'jszip';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';
const host = 'https://telysta.com';

test('书库会话只在相关页面加载，旧响应无法覆盖跨标签页的权限变化', async ({ page, baseURL }) => {
	const endpoint = 'https://library-files.telysta.com/api/session';
	const cors = { 'access-control-allow-origin': new URL(baseURL!).origin, 'access-control-allow-credentials': 'true' };
	let requests = 0;
	let release!: () => void;
	const pending = new Promise<void>(resolve => { release = resolve; });
	await page.route(endpoint, async route => {
		if (++requests === 1) {
			await pending;
			await route.fulfill({ headers: { ...cors, 'x-fixture-request': 'previous' }, json: { authenticated: true } });
		} else await route.fulfill({ headers: cors, json: { authenticated: false } });
	});
	try {
		await page.goto('/');
		await page.goto('/blog/');
		expect(requests).toBe(0);
		await page.goto('/ebooks/');
		await expect.poll(() => requests).toBe(1);
		await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'telysta.account.event' })));
		await expect.poll(() => page.evaluate(() => localStorage.getItem('telysta.library.state'))).toBe('locked');
		const previous = page.waitForResponse(response => response.headers()['x-fixture-request'] === 'previous');
		release();
		await (await previous).finished();
		await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
		expect(await page.evaluate(() => localStorage.getItem('telysta.library.state'))).toBe('locked');
	} finally {
		release();
	}
});

test('账户权限接通书架和受保护EPUB，沙箱清除脚本，退出会停止阅览', async ({ page }, testInfo) => {
 test.setTimeout(60_000);
 const remoteRequests: string[] = [];
 page.on('request', request => { if (request.url().startsWith('https://invalid.example/')) remoteRequests.push(request.url()); });
 const fixture = await createPlatformFixture();
 try {
  await fixture.attach(page.context());
  await fixture.db.prepare("INSERT INTO users(id,email,role,status,restricted_access,created_at,updated_at) VALUES(?1,'member@example.com','member','active',1,0,0)").bind(crypto.randomUUID()).run();
		const zip = new JSZip();
		zip.file('mimetype', 'application/epub+zip');
		zip.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
		zip.file('book.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">fixture</dc:identifier><dc:title>Fixture</dc:title><dc:language>en</dc:language></metadata><manifest><item id="svg-page" href="svg-cover.xhtml" media-type="application/xhtml+xml"/><item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml"/><item id="cover" href="cover.png" media-type="image/png"/><item id="css" href="book.css" media-type="text/css"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="one" href="one.xhtml" media-type="application/xhtml+xml"/><item id="two" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine toc="ncx"><itemref idref="cover-page"/><itemref idref="svg-page"/><itemref idref="one"/><itemref idref="two"/></spine></package>');
		zip.file('toc.ncx', '<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head/><docTitle><text>Fixture</text></docTitle><navMap><navPoint id="one" playOrder="1"><navLabel><text>First chapter</text></navLabel><content src="one.xhtml"/></navPoint><navPoint id="two" playOrder="2"><navLabel><text>Second chapter</text></navLabel><content src="two.xhtml"/></navPoint></navMap></ncx>');
		zip.file('cover.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6N8AAAAASUVORK5CYII=', 'base64'));
		zip.file('book.css', '.fixture-text { font-style: italic; }.chapter {margin-top:66px} .image-page {break-inside:avoid}');
        zip.file('cover.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><head><link rel="stylesheet" href="book.css"/></head><body><div class="chapter"><div class="image-page"><p><img src="cover.png" width="900" height="1200" style="height:100%"/></p></div></div></body></html>');
        zip.file('svg-cover.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><head/><body><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200" preserveAspectRatio="none"><image href="cover.png" width="900" height="1200"/></svg></body></html>');
		for (const [file, text] of [['one', 'First chapter content'], ['two', 'Second chapter content']]) zip.file(file + '.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${file}</title><link rel="stylesheet" href="book.css"/></head><body><h1>${text}</h1><p class="fixture-text">Readable fixture text.</p><img id="archive-cover" src="cover.png"/><img id="remote-tracker" src="https://invalid.example/tracker.png"/><img id="foreign-blob" src="blob:https://telysta.com/not-from-book"/><a id="unsafe-link" href="javascript:parent.readerScriptExecuted=true">Unsafe link</a><script>parent.readerScriptExecuted=true</script></body></html>`);

  const bucket = await fixture.mf.getR2Bucket('LIBRARY_BUCKET','library-fixture');
  await bucket.put('books/fixture/protected.epub', await zip.generateAsync({ type: 'uint8array' }), { httpMetadata: { contentType: 'application/epub+zip' } });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(host + '/ebooks/WEISER94f87086f630/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toHaveText('受保护书籍');
  await expect(page.getByRole('button', { name: '登录账户', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: '返回首页', exact: true }).click();
  await expect(page).toHaveURL(host + '/');
  await page.getByRole('link', { name: 'Telysta 序章' }).click();
  await expect(page).toHaveURL(host + '/prologue/');
  const collapsedSidebar = page.locator('html[data-sidebar="collapsed"] .sidebar');
  if (await collapsedSidebar.isVisible()) {
   await expect(collapsedSidebar.locator('[aria-expanded][data-sidebar-toggle]')).toHaveCount(0);
   await expect(collapsedSidebar.locator('a[href="/console/"]')).toHaveAttribute('data-astro-reload', '');
  }
  const accountEntry = page.getByRole('link', { name: '打开个人空间', exact: true });
  await accountEntry.or(page.getByRole('link', { name: 'Console', exact: true })).click();
  await expect(page).toHaveURL(/\/console\//);
  await fixture.login(page,'member@example.com');
  await expect(page.locator('#identity')).toContainText('正式用户');
  await page.goto(host+'/ebooks/');
  await expect(page.locator('.ebook-card h2')).toHaveCount(2);
  await expect(page.locator('.ebook-card h2').filter({hasText:'Protected fixture book'})).toHaveCount(1);
  await page.goto(host+'/library/');
  await expect(page.getByRole('link',{name:'受邀藏书入口'})).toHaveCount(0);
  await page.goto(host+'/library/invited/');
  await expect(page).toHaveURL(host+'/library/invited/');
  await expect(page.locator('[data-lib-list] li')).toHaveCount(1);
  await page.getByRole('link',{name:/Protected fixture book/}).click();
  await expect(page).toHaveURL(host + '/ebooks/WEISER94f87086f630/');
  await expect(page.locator('[data-book-content] h1')).toHaveText('Protected fixture book');
  await expect(page.getByRole('link',{name:'在线阅读 EPUB'})).toHaveAttribute('href',/\/ebooks\/read\/\?book=WEISER94f87086f630/);
  await fixture.db.prepare('UPDATE sessions SET expires_at=0').run();
  const refreshed = page.waitForResponse(response => response.url() === host + '/console/api/auth/refresh');
  await page.getByRole('link',{name:'在线阅读 EPUB'}).click();
  expect((await refreshed).status()).toBe(200);
  const cover=page.locator('[data-reader-surface] iframe').last().contentFrame();
  await expect(cover.locator('body')).toHaveAttribute('data-reader-image-page','');
  await expect.poll(()=>cover.locator('img').evaluate((img: HTMLImageElement)=>{const r=img.getBoundingClientRect();return img.naturalWidth>0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})).toBe(true);
  await page.getByRole('button',{name:'下一页',exact:true}).click();
  const svgCover=page.locator('[data-reader-surface] iframe').last().contentFrame();
  await expect(svgCover.locator('svg')).toHaveAttribute('preserveAspectRatio', 'xMidYMid meet');
  await expect(svgCover.locator('image')).toHaveAttribute('href', /^blob:https:\/\/telysta\.com\//);
  await expect.poll(()=>svgCover.locator('svg').evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})).toBe(true);
  await page.getByRole('button',{name:'下一页',exact:true}).click();
  const first=page.locator('[data-reader-surface] iframe').last().contentFrame();
  await expect(first.locator('body')).toContainText('First chapter content');
  await expect(page.locator('[data-reader-surface] iframe').first()).toHaveAttribute('sandbox','allow-same-origin');
  await expect(first.locator('script')).toHaveCount(0);
  await expect(first.locator('#archive-cover')).toHaveAttribute('src', /^blob:https:\/\/telysta\.com\//);
  await expect.poll(()=>first.locator('#archive-cover').evaluate((img: HTMLImageElement)=>img.naturalWidth)).toBe(1);
  await expect(first.locator('.fixture-text')).toHaveCSS('font-style','italic');
  await expect(first.locator('#remote-tracker')).not.toHaveAttribute('src');
  await expect(first.locator('#foreign-blob')).not.toHaveAttribute('src');
  await expect(first.locator('#unsafe-link')).not.toHaveAttribute('href');
  expect(remoteRequests).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as Record<string,unknown>).readerScriptExecuted)).toBeUndefined();
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   await expect.poll(async()=>page.locator('[data-reader-surface]').evaluate(node=>{const r=node.getBoundingClientRect();return Math.abs(r.bottom-innerHeight)<3&&r.width>=innerWidth-1&&r.height>innerHeight*.8})).toBe(true);
   expect(await page.locator('.sidebar, .mobile-header').count()).toBe(0);
   await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
   await expect(page.locator('.reader-back')).toHaveCSS('text-decoration-line', 'none');
   await expect.poll(async()=>page.locator('[data-reader-surface]').evaluate(node=>{const frame=node.querySelector('iframe');return !!frame&&Math.abs(frame.getBoundingClientRect().height-node.getBoundingClientRect().height)<3})).toBe(true);
   await page.screenshot({path:testInfo.outputPath('reader-'+width+'.png')});
  }
  await page.getByRole('button',{name:'书籍目录',exact:true}).click();
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'书籍目录',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'书籍目录',exact:true}).click();
  await page.getByRole('button',{name:'Second chapter',exact:true}).click();
  await expect(page.locator('[data-reader-surface] iframe').last().contentFrame().locator('body')).toContainText('Second chapter content');
  await page.getByRole('button',{name:'A+ · 放大阅读字号'}).click();
  const account=await page.context().newPage();await account.goto(host+'/console/');
  const logoutBtn = account.getByRole('button',{name:'退出登录'});
  if(!(await logoutBtn.isVisible())) await account.locator('#menu-trigger').click();
  await logoutBtn.click();
  await expect(page.locator('[data-reader-surface] iframe')).toHaveCount(0);
  await expect(page.locator('[data-reader-title]')).not.toHaveAttribute('title',/Protected fixture/);
  await expect(page.getByRole('link',{name:'登录账户',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'返回书室',exact:true})).toBeVisible();
 } finally { await fixture.mf.dispose(); }
});

test('普通用户无法阅读和下载公开书目，在控制台展示站主邮箱；升级正式用户后解锁且隔离受保护书目', async ({ page }, testInfo) => {
 test.setTimeout(60_000);
 const fixture = await createPlatformFixture();
 try {
  await fixture.attach(page.context());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(host + '/console/');
  await fixture.login(page, 'ordinary-reader@example.com');
  await expect(page.locator('#identity')).toContainText('普通用户');
  await expect(page.locator('.profile-access')).toContainText('未开通');
  await expect(page.locator('.profile-access__email')).toHaveAttribute('href', /^mailto:weiser@telysta\.com\?/);
  await page.screenshot({ path: testInfo.outputPath('console-viewer-profile.png') });

  await page.goto(host + '/ebooks/WEISER82d055db40bc/', { waitUntil: 'domcontentloaded' });
  const panel = page.locator('[data-public-book-access]');
  await expect(panel).toHaveAttribute('data-access-state', 'viewer');
  await expect(panel).toContainText('普通用户');
  await expect(panel.getByRole('link', { name: '致信站主申请开通' })).toHaveAttribute('href', /^mailto:weiser@telysta\.com\?/);
  await expect(page.locator('a[href*="download=1"]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('book-viewer-locked.png') });

  // Owner upgrades this user to member (public library access only, restricted_access stays 0).
  await fixture.db.prepare("UPDATE users SET role='member', restricted_access=0 WHERE email='ordinary-reader@example.com'").run();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(panel).toHaveAttribute('data-access-state', 'authorized');
  await expect(panel.getByRole('link', { name: /在线阅读 EPUB/ })).toBeVisible();
  await expect(panel.getByRole('link', { name: /下载.*（EPUB）/ })).toHaveAttribute('href', /[?&]download=1(?:&|$)/);
  await page.screenshot({ path: testInfo.outputPath('book-member-unlocked.png') });

  // Verify real EPUB download + online reading for a regular member (restricted_access=0),
  // including silent 15-minute token renewal on both download click and reader 401 retry.
  const memberZip = new JSZip();
  memberZip.file('mimetype', 'application/epub+zip');
  memberZip.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  memberZip.file('book.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">member-pub</dc:identifier><dc:title>Public fixture book</dc:title><dc:language>zh</dc:language></metadata><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine toc="ncx"><itemref idref="ch1"/></spine></package>');
  memberZip.file('toc.ncx', '<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head/><docTitle><text>Public fixture book</text></docTitle><navMap><navPoint id="ch1" playOrder="1"><navLabel><text>第一章</text></navLabel><content src="ch1.xhtml"/></navPoint></navMap></ncx>');
  memberZip.file('ch1.xhtml', '<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>第一章</title></head><body><h1>正式用户可读正文</h1><p>Member public book text.</p></body></html>');
  const memberEpubBytes = await memberZip.generateAsync({ type: 'uint8array' });
  const bucket = await fixture.mf.getR2Bucket('LIBRARY_BUCKET', 'library-fixture');
  await bucket.put('books/fixture/public.epub', memberEpubBytes, { httpMetadata: { contentType: 'application/epub+zip' } });

  // Rewrite detail page download link + search-index.json file href to the fixture R2 key.
  await page.evaluate(() => {
    const dl = document.querySelector<HTMLAnchorElement>('a[href*="download=1"]');
    if (dl) dl.href = 'https://library-files.telysta.com/books/fixture/public.epub?download=1';
  });
  await fixture.db.prepare('UPDATE sessions SET expires_at=0').run();
  const downloadRefresh = page.waitForResponse(response => response.url() === host + '/console/api/auth/refresh');
  const downloadPromise = page.waitForEvent('download');
  await panel.getByRole('link', { name: /下载.*（EPUB）/ }).click();
  expect((await downloadRefresh).status()).toBe(200);
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('public.epub');
  expect(await download.failure()).toBeNull();

  // Reader 401 retry specifically for a regular member (restricted_access=0):
  // let /api/session pass first, then expire the session right before the EPUB fetch triggers 401.
  await page.route(host + '/ebooks/search-index.json', async route => {
    await route.fulfill({
      json: [{
        id: 'WEISER82d055db40bc',
        title: 'Public fixture book',
        authors: ['Fixture author'],
        access: 'public',
        clcCode: 'B0',
        clcName: '哲学理论',
        categoryOnly: false,
        href: '/ebooks/WEISER82d055db40bc/',
        files: [{ format: 'EPUB', href: 'https://library-files.telysta.com/books/fixture/public.epub' }],
      }],
    });
  });
  let expiredBeforeFirstBookFetch = false;
  await page.route('https://library-files.telysta.com/books/fixture/public.epub', async route => {
    if (!expiredBeforeFirstBookFetch) {
      expiredBeforeFirstBookFetch = true;
      await fixture.db.prepare('UPDATE sessions SET expires_at=0').run();
    }
    await route.fallback();
  });
  const readerRefresh = page.waitForResponse(response => response.url() === host + '/console/api/auth/refresh');
  await panel.getByRole('link', { name: /在线阅读 EPUB/ }).click();
  expect((await readerRefresh).status()).toBe(200);
  const memberFrame = page.locator('[data-reader-surface] iframe').last().contentFrame();
  await expect(memberFrame.locator('body')).toContainText('正式用户可读正文');

  // Protected book remains strictly inaccessible to a member without restricted_access.
  await page.goto(host + '/ebooks/WEISER94f87086f630/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toHaveText('受保护书籍');
 } finally {
  await page.context().unrouteAll({ behavior: 'ignoreErrors' });
  await fixture.mf.dispose();
 }
});

test('站主在控制台用户管理中可查看分级说明、筛选角色并展示权限徽章', async ({ page }, testInfo) => {
 test.setTimeout(60_000);
 const fixture = await createPlatformFixture();
 try {
  await fixture.db.prepare("INSERT INTO users(id,email,username,display_name,role,status,restricted_access,email_verified_at,created_at,updated_at) VALUES(?1,'viewer-tier@example.com','viewer_one','普通读者','viewer','active',0,1,10,10),(?2,'member-tier@example.com','member_one','正式读者','member','active',0,1,20,20)").bind(crypto.randomUUID(), crypto.randomUUID()).run();
  await fixture.attach(page.context());
  await fixture.startOwnerSession(page.context());
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(host + '/telysta-console/');
  const usersLink = page.getByRole('link', { name: '用户与权限', exact: true });
  if (!(await usersLink.isVisible())) await page.locator('#menu-trigger').click();
  await usersLink.click();
  await expect(page.locator('.role-tiers-collapse')).toBeVisible();
  const userRows = page.locator('.console-table tbody tr');
  await expect(userRows).toHaveCount(3);
  await expect(page.locator('.console-table')).toContainText('公开书室');
  await expect(page.locator('.console-table')).toContainText('仅评论');
  // Instant inline role upgrade without reload + toast feedback.
  const viewerRow = userRows.filter({ hasText: 'viewer-tier@example.com' });
  await viewerRow.locator('.user-role-select').selectOption('member');
  await expect(viewerRow).toContainText('公开书室');
  await expect(page.locator('#notice')).toContainText('升级为');
  await page.screenshot({ path: testInfo.outputPath('console-users-tiers.png') });
  // Role filter pills work cleanly.
  await page.locator('.filter-pills').getByRole('button', { name: '正式用户', exact: true }).click();
  await expect(userRows).toHaveCount(2);
  await expect(page.locator('.console-table')).toContainText('viewer-tier@example.com');
 } finally {
  await page.context().unrouteAll({ behavior: 'wait' });
  await fixture.mf.dispose();
 }
});
