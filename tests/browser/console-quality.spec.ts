import { expect, test, type Page, type Request } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';

const site = 'https://telysta.com';

async function openAccountMenu(page: Page) {
	const nav = page.locator('#account-menu');
	if (!(await nav.isVisible())) {
		await page.locator('#menu-trigger').click();
		await expect(nav).toBeVisible();
	}
	return nav;
}

async function fixtureFor(page: Page, beforeDispatch?: (request: Request) => Promise<void>) {
	const fixture = await createPlatformFixture();
	const context = page.context();
	await fixture.attach(context, { beforeDispatch });
	fixture.useFixtureCookies(context);
	return { ...fixture, async close() {
		await context.unrouteAll({ behavior: 'wait' });
		await fixture.mf.dispose();
	} };
}

function pauseFirstSave() {
	let start!: () => void;
	let release!: () => void;
	let paused = false;
	const started = new Promise<void>(resolve => { start = resolve; });
	const permission = new Promise<void>(resolve => { release = resolve; });
	return {
		started,
		release,
		async beforeDispatch(request: Request) {
			if (paused || request.method() !== 'PATCH' || !request.url().endsWith('/editor')) return;
			paused = true;
			start();
			await permission;
		},
	};
}

test('Links 表单可重试，提交后进入站主友链收件区', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	try {
		await page.setViewportSize({ width: 390, height: 844 });
		const draftIds: string[] = [];
		await page.route(site + '/console/api/link-exchange', async route => {
			if (route.request().method() !== 'POST') return route.fallback();
			draftIds.push(route.request().postDataJSON().id);
			if (draftIds.length === 1) return route.fulfill({ status: 503, json: { error: '测试网络故障，请重试。' } });
			return route.fallback();
		});
		await page.goto(site + '/links/');
		const trigger = page.getByRole('button', { name: '交换友情链接' });
		await trigger.click();
		const dialog = page.getByRole('dialog', { name: '交换友情链接' });
		await dialog.getByLabel('站点名称').fill('独立书斋');
		await dialog.getByLabel('站点网址').fill('https://example.org/');
		await dialog.getByLabel('站点简介').fill('独立站的测试简介。');
		await dialog.getByLabel('头像地址（选填）').fill('https://example.org/avatar.png');
		await dialog.getByLabel('联系邮箱').fill('hello@example.org');
		await page.screenshot({ path: info.outputPath('link-request-mobile.png') });
		await dialog.getByRole('button', { name: '提交申请' }).click();
		await expect(dialog.getByRole('status')).toHaveText('测试网络故障，请重试。');
		await expect(dialog.getByLabel('站点名称')).toHaveValue('独立书斋');
		await dialog.getByRole('button', { name: '提交申请' }).click();
		await expect(dialog.getByRole('status')).toHaveText('已收到你的友链申请。');
		expect(draftIds).toHaveLength(2);
		expect(draftIds[0]).toBe(draftIds[1]);
		await dialog.getByRole('button', { name: '关闭' }).click();
		await expect(trigger).toBeFocused();

		await fixture.startOwnerSession(page.context());
		await page.goto(site + '/console/#link-exchange');
		await expect(page.getByRole('heading', { name: '友链申请' })).toBeVisible();
		const record = page.locator('.records > li').filter({ hasText: '独立书斋' });
		await expect(record.getByRole('link', { name: '独立书斋' })).toHaveAttribute('href', 'https://example.org/');
		await expect(record.getByRole('link', { name: 'hello@example.org' })).toHaveAttribute('href', 'mailto:hello@example.org');
		await expect(record.getByRole('link', { name: '邮件回复' })).toBeVisible();
		await record.getByRole('button', { name: '通过' }).click();
		await expect(record.getByRole('button', { name: '恢复待处理' })).toBeVisible();
		await page.reload();
		await expect(record.getByRole('button', { name: '恢复待处理' })).toBeVisible();
		await page.screenshot({ path: info.outputPath('link-request-console.png') });
	} finally {
		await fixture.close();
	}
});

test('登录页与工作台使用相同的站点字标和独立打包字体', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	try {
		await page.goto(site + '/console/');
		const loginBrand = page.locator('body > .site-header .site-header__brand');
		await expect(loginBrand).toBeVisible();
		await expect(loginBrand.locator('img,.telysta-lockup__art')).toHaveCount(0);
		await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', './icon.png?v=iii10');
		await page.locator('#main').focus();
		await expect(page.locator('#main')).toHaveCSS('outline-style', 'none');
		await expect(page.getByRole('link', { name: '创建账户', exact: true })).toHaveAttribute('href', '/console/?view=register');
		const legacyAdminRedirect = await fixture.mf.dispatchFetch(site + '/telysta-console/', { redirect: 'manual' });
		expect(legacyAdminRedirect.status).toBe(308);
		expect(legacyAdminRedirect.headers.get('location')).toBe(site + '/console/');
		const wordmark = await loginBrand.evaluate(async node => {
			const [font] = await document.fonts.load('26px "Telysta Wordmark"', 'Telysta');
			return { fontReady: font?.status === 'loaded', family: getComputedStyle(node).fontFamily };
		});
		expect(wordmark.fontReady).toBe(true);
		await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', './flower.svg?v=iii10');
		await page.screenshot({ path: info.outputPath('login-brand.png') });
		await fixture.login(page, 'reader@example.com');
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const workspace = page.locator('#workspace');
		await expect(workspace.getByRole('heading', { level: 1 })).toBeVisible();
		const geometry = async () => {
			const [main, heading] = await Promise.all([
				page.locator('.console-main').boundingBox(),
				workspace.locator('h1').boundingBox(),
			]);
			return { main, heading };
		};
		const trigger = page.locator('#menu-trigger');
		const workspaceBrand = page.locator('.console-sidebar .sidebar-wordmark');
		await expect(workspaceBrand).toBeVisible();
		await expect(page.locator('.console-sidebar .telysta-lockup__art')).toHaveCount(0);
		await expect(page.locator('.sidebar-heading .site-header__brand')).toHaveAttribute('href', '/');
		await expect(workspaceBrand).toHaveCSS('font-family', /Telysta Wordmark/);
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		const texture = await fixture.mf.dispatchFetch(site + '/console/rococo-filigree.webp');
		expect(texture.headers.get('content-type')).toBe('image/webp');
		expect((await texture.arrayBuffer()).byteLength).toBeGreaterThan(0);
		await page.screenshot({ path: info.outputPath('workspace-brand.png') });
		// Collapse sidebar on desktop and verify state persists across reload.
		await trigger.click();
		await expect(workspaceBrand).not.toBeVisible();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await page.reload();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await openAccountMenu(page);
		await expect(workspaceBrand).toBeVisible();
	} finally {
		await fixture.close();
	}
});

test('讨论弹窗在原文章内登录与注册，账户嵌入限定为同源入口', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	try {
		await page.setViewportSize({ width: 390, height: 844 });
		const article = site + '/blog/WEISER1cb3c69c6556/#discussion';
		await fixture.db.prepare(
			"INSERT INTO documents(id,kind,title,source,state,access,updated_at,imported_at) VALUES(?1,'post','Fixture article','{}','published','public',0,0)",
		).bind('post_WEISER1cb3c69c6556').run();
		await page.goto(article);
		const dialog = page.getByRole('dialog', { name: '参与讨论' });
		const frame = dialog.frameLocator('iframe');
		const registration = page.locator('#discussion').getByRole('link', { name: '注册', exact: true });
		const login = page.getByRole('link', { name: '登录参与' });
		await login.click();
		await expect(dialog).toHaveCSS('border-radius', '12px');
		await expect(frame.getByRole('heading', { name: '登录', exact: true })).toBeVisible();
		await page.screenshot({ path: info.outputPath('discussion-login.png') });
		await frame.getByLabel('用户名或邮箱').press('Escape');
		await expect(dialog).not.toBeVisible();
		await expect(login).toBeFocused();
		await registration.click();
		await expect(frame.getByRole('heading', { name: '创建账户', exact: true })).toBeVisible();
		await expect(page).toHaveURL(article);
		await expect(frame.getByLabel('邮箱', { exact: true })).toBeVisible();
		await dialog.getByRole('button', { name: '关闭', exact: true }).click();
		await expect(registration).toBeFocused();
		await registration.press('Enter');
		await expect(frame.getByRole('heading', { name: '创建账户', exact: true })).toBeVisible();
		await frame.getByLabel('用户名', { exact: true }).fill('discussion_popup_reader');
		await frame.getByLabel('邮箱', { exact: true }).fill('discussion-popup@example.com');
		await frame.getByLabel('密码', { exact: true }).fill('Browser fixture discussion passphrase 2026!');
		await frame.getByLabel('确认密码', { exact: true }).fill('Browser fixture discussion passphrase 2026!');
		await frame.getByRole('button', { name: '获取验证码', exact: true }).click();
		await expect(frame.locator('#login-status')).toContainText('验证码已发送');
		const message = await fixture.db.prepare('SELECT code FROM test_outbox WHERE email=?1').bind('discussion-popup@example.com').first();
		await frame.getByLabel('六位验证码').fill(message!.code as string);
		await frame.locator('#sign-in').click();
		await expect(dialog).not.toBeVisible();
		await expect(page).toHaveURL(article);
		await expect(page.locator('[data-comments-input]')).toBeFocused();
		const modalResponse = await fixture.mf.dispatchFetch(site + '/console/?discussion-auth=1');
		expect(modalResponse.headers.get('x-frame-options')).toBe('SAMEORIGIN');
		expect(modalResponse.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
		for (const route of ['/console/', '/console/api/auth/session?discussion-auth=1']) {
			const response = await fixture.mf.dispatchFetch(site + route);
			expect(response.headers.get('x-frame-options')).toBe('DENY');
		}
		const legacyRedirect = await fixture.mf.dispatchFetch(site + '/telysta-console/?discussion-auth=1', { redirect: 'manual' });
		expect(legacyRedirect.status).toBe(308);
	} finally {
		await fixture.close();
	}
});

test('Console 登录保留慢网状态、失败重试、可见焦点和 200% 文字', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	let release!: () => void;
	const pending = new Promise<void>(resolve => { release = resolve; });
	try {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.route('**/console/brand.png', route => route.abort());
		await page.route('**/console/', async route => {
			if (route.request().resourceType() !== 'document') { await route.fallback(); return; }
			const response = await route.fetch();
			const html = (await response.text()).replace(/<script id="console-bootstrap"[\s\S]*?<\/script>/, '');
			await route.fulfill({ response, body: html });
		}, { times: 1 });
		await page.route('**/console/api/auth/session', async route => {
			await pending;
			await route.fulfill({ status: 503, json: { error: 'Fixture unavailable' } });
		}, { times: 1 });
		await page.goto(site + '/console/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('#loading')).toBeVisible();
		await expect(page.getByRole('link', { name: 'Telysta', exact: true })).toBeVisible();
		await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
		await expect(page.locator('#account-starfield')).toHaveCount(0);
		release();
		await expect(page.locator('#login-status')).toContainText('暂时无法读取登录状态');
		await page.getByRole('button', { name: '重试', exact: true }).click();
		await expect(page.getByRole('button', { name: '重试', exact: true })).not.toBeVisible();
		await expect(page.locator('#remember-text')).toHaveText('保持登录');
		const identifier = page.getByLabel('用户名或邮箱', { exact: true });
		const size = await identifier.evaluate(node => parseFloat(getComputedStyle(node).fontSize));
		await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
		await expect.poll(() => identifier.evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeCloseTo(size * 2);
		await identifier.focus();
		await page.keyboard.press('Tab');
		const password = page.getByLabel('密码', { exact: true });
		await expect(password).toBeFocused();
		// Focus indicator lives cleanly on the wrapper (.password-field:focus-within) so it never overlaps the eye toggle button
		await expect(password).toHaveCSS('outline-style', 'none');
		await expect(page.locator('#password-field .password-field')).toHaveCSS('border-bottom-color', 'rgb(188, 16, 54)');
		await expect(page.locator('#login-form')).toHaveAttribute('method', 'post');
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		await page.screenshot({ path: info.outputPath('login-200-percent.png') });
	} finally {
		release();
		await fixture.close();
	}
});

test('Console 账户保存失败保留输入，重试成功且会话过期可恢复焦点', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	try {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await fixture.login(page, 'reader@example.com');
		const nickname = page.getByLabel('昵称', { exact: true });
		await nickname.fill('取自测试会话');
		const save = page.getByRole('button', { name: '保存昵称' });
		await page.route('**/console/api/profile', route => route.fulfill({
			status: 503, json: { error: '暂时保存失败' },
		}), { times: 1 });
		await save.click();
		await expect(page.locator('.profile-panel .form-status')).toContainText('暂时保存失败');
		await expect(nickname).toHaveValue('取自测试会话');
		await save.click();
		await expect(page.locator('.profile-panel .form-status')).toContainText('昵称已保存。');
		await expect(page.locator('#identity')).toContainText('取自测试会话');

		// Verify profile.js password change & avatar controls work end-to-end
		await expect(page.getByRole('button', { name: '上传并裁切头像' })).toBeVisible();
		await page.getByLabel('当前密码', { exact: true }).fill('Browser fixture library passphrase 2026!');
		await page.getByLabel('新密码', { exact: true }).fill('Updated profile passphrase 2026!');
		await page.getByLabel('确认新密码', { exact: true }).fill('Updated profile passphrase 2026!');
		await page.getByRole('button', { name: '修改密码', exact: true }).click();
		await expect(page.locator('.profile-panel .form-status')).toContainText('密码已修改，其他设备已退出。');

		const trigger = page.getByRole('button', { name: '打开导航', exact: true });
		await trigger.focus();
		await page.keyboard.press('Enter');
		const drawer = page.locator('#account-menu');
		await expect(drawer).toBeVisible();
		await expect(drawer.getByRole('button', { name: '关闭导航' })).toBeFocused();
		await expect(drawer).toHaveCSS('animation-name', 'none');
		await expect(drawer.getByRole('link', { name: '站点设置' })).toHaveCount(0);
		await page.keyboard.press('Escape');
		await expect(trigger).toBeFocused();
		await page.screenshot({ path: info.outputPath('account-mobile.png') });

		const protectedStatus = await fixture.mf.dispatchFetch(site + '/console/api/documents?kind=post', {
			headers: { Cookie: (await page.context().cookies(site)).map(cookie => cookie.name + '=' + cookie.value).join('; ') },
		});
		expect(protectedStatus.status).toBe(403);
		await fixture.db.exec('DELETE FROM sessions');
		await save.click();
		await expect(page.locator('#login-status')).toContainText('登录已过期');
		await expect(page.getByLabel('用户名或邮箱', { exact: true })).toBeFocused();
	} finally {
		await fixture.close();
	}
});

test('Console 工作台空状态、未保存保护与延迟请求不覆盖当前任务', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	let release!: () => void;
	const pending = new Promise<void>(resolve => { release = resolve; });
	try {
		await fixture.startOwnerSession(page.context());
		await page.goto(site + '/console/');
		await expect(page.locator('#workspace')).toContainText('没有匹配的内容');
		await page.getByRole('button', { name: '新建文章' }).click();
		await page.getByLabel('文章标题', { exact: true }).fill('工作台测试');
		await page.getByRole('button', { name: '创建草稿' }).click();
		await page.getByLabel('标题', { exact: true }).fill('尚未保存');
		await (await openAccountMenu(page)).getByRole('link', { name: '账户设置', exact: true }).click();
		const confirm = page.getByRole('dialog', { name: '确认操作' });
		await expect(confirm).toContainText('尚有未保存的修改');
		await confirm.getByRole('button', { name: '取消', exact: true }).click();
		await expect(page.getByRole('dialog', { name: '账户导航' })).not.toBeVisible();
		await expect(page.getByLabel('标题', { exact: true })).toHaveValue('尚未保存');
		await page.getByRole('button', { name: '保存草稿', exact: true }).click();
		await expect(page.locator('.editor-save-status')).toContainText('草稿已保存');
		await page.route('**/console/api/documents?*', async route => {
			await pending;
			try {
				await route.fulfill({ json: { records: [], total: { count: 0 } } });
			} catch (error) {
				if (!(error instanceof Error) || !error.message.includes('Route is already handled')) throw error;
			}
		}, { times: 1 });
		await (await openAccountMenu(page)).getByRole('link', { name: '书室', exact: true }).click();
		await expect(page.locator('.content-list')).toHaveAttribute('aria-busy', 'true');
		await (await openAccountMenu(page)).getByRole('link', { name: '账户设置', exact: true }).click();
		release();
		await expect(page.locator('#workspace').getByRole('heading', { name: '账户设置' })).toBeVisible();
		await expect(page.locator('#workspace .content-list')).toHaveCount(0);
		await expect(page.locator('#navigation').getByRole('link', { name: '画廊', exact: true })).toHaveCount(0);
		await expect(page.locator('#navigation').getByRole('link', { name: '简谱', exact: true })).toHaveCount(0);
		await expect(page.locator('#navigation').getByRole('link', { name: '上传资料', exact: true })).toHaveCount(0);
		await page.screenshot({ path: info.outputPath('workspace.png') });
	} finally {
		release();
		await fixture.close();
	}
});

test('Console 草稿保存途中继续输入时保留后续修改和表单焦点', async ({ page }) => {
	const pause = pauseFirstSave();
	const fixture = await fixtureFor(page, pause.beforeDispatch);
	try {
		await fixture.startOwnerSession(page.context());
		await page.goto(site + '/console/');
		await page.getByRole('button', { name: '新建文章' }).click();
		await page.getByLabel('文章标题', { exact: true }).fill('写作初稿');
		await page.getByRole('button', { name: '创建草稿' }).click();
		const title = page.getByLabel('标题', { exact: true });
		await title.fill('已提交的标题');
		const save = page.getByRole('button', { name: '保存草稿', exact: true });
		await save.click();
		await pause.started;
		await title.fill('提交后继续写的标题');
		pause.release();
		await expect(page.locator('.editor-save-status')).toContainText('之后的修改仍未保存');
		await expect(title).toHaveValue('提交后继续写的标题');
		await expect(title).toBeFocused();
		await (await openAccountMenu(page)).getByRole('link', { name: '账户设置', exact: true }).click();
		await page.getByRole('dialog', { name: '确认操作' }).getByRole('button', { name: '取消', exact: true }).click();
		await save.click();
		await expect(page.locator('.editor-save-status')).toContainText('草稿已保存');
		const persisted = await fixture.db.prepare("SELECT source FROM documents WHERE kind='post'").first();
		expect(persisted?.source).toContain('提交后继续写的标题');
	} finally {
		pause.release();
		await fixture.close();
	}
});

test('Console 设置保存完成后保留同一字段在请求期间的新值', async ({ page }) => {
	const pause = pauseFirstSave();
	const fixture = await fixtureFor(page, pause.beforeDispatch);
	try {
		await fixture.db.prepare("INSERT INTO documents(id,kind,title,source_path,source,updated_at,imported_at) VALUES('config_fixture','config','home.ts','src/config/pages/home.ts',?1,0,0)").bind(
			'const untouched = () => 42;\nexport const HOME_SECTIONS = [{id:"about",title:"见我",description:"Intro",href:"/about/"}];\nexport const HOME_ARCHIVE_INTRO = "Intro text";\nexport const HOME_SOCIAL_LINKS = [];\nexport const HOME_QR_CONTACTS = [];',
		).run();
		await fixture.startOwnerSession(page.context());
		await page.goto(site + '/console/');
		await (await openAccountMenu(page)).getByRole('link', { name: '站点设置', exact: true }).click();
		await page.getByRole('button', { name: '首页内容与导航', exact: true }).click();
		const title = page.getByLabel('标题', { exact: true });
		await title.fill('提交的设置');
		const save = page.getByRole('button', { name: '保存草稿', exact: true });
		await save.click();
		await pause.started;
		await title.fill('稍后写入的设置');
		pause.release();
		await expect(page.locator('#notice')).toContainText('之后的修改仍未保存');
		await expect(title).toHaveValue('稍后写入的设置');
		await save.click();
		await expect(page.locator('#notice')).toContainText('设置草稿已保存');
		const persisted = await fixture.db.prepare("SELECT source FROM documents WHERE id='config_fixture'").first();
		expect(persisted?.source).toContain('稍后写入的设置');
	} finally {
		pause.release();
		await fixture.close();
	}
});

test('Console 书室内置电子书上传与待入库队列、发布与同步卡片化及首页一键发布', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	try {
		await fixture.startOwnerSession(page.context());
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto(site + '/console/');

		// 1. Ebook library built-in upload & queue tab
		await (await openAccountMenu(page)).getByRole('link', { name: '书室', exact: true }).click();
		await expect(page.getByRole('button', { name: '上传电子书' })).toBeVisible();
		await page.getByRole('button', { name: '上传电子书' }).click();
		const uploadDialog = page.locator('dialog.ebook-upload-dialog');
		await expect(uploadDialog).toBeVisible();
		await uploadDialog.locator('input[type="file"]').setInputFiles({
			name: 'sample-book.pdf',
			mimeType: 'application/pdf',
			buffer: Buffer.from('%PDF-1.7\n' + '.'.repeat(128)),
		});
		await expect(uploadDialog.locator('.ebook-file-summary')).toContainText('预分配书号 WEISER');
		await uploadDialog.getByLabel('作者／编者', { exact: true }).fill('测试作者');
		await uploadDialog.getByLabel('中图法大类', { exact: true }).selectOption('I');
		await uploadDialog.getByRole('button', { name: '上传并登记编目' }).click();
		await expect(uploadDialog).toBeHidden();
		await expect(page.getByRole('button', { name: /待入库队列/ })).toHaveAttribute('aria-current', 'true');
		await expect(page.locator('.library-queue-list')).toContainText('sample-book');
		await expect(page.locator('.library-queue-list')).toContainText('WEISER');
		await page.screenshot({ path: info.outputPath('library-queue.png') });

		// 2. Sync status compact 3-column grid
		await (await openAccountMenu(page)).getByRole('link', { name: '发布与同步', exact: true }).click();
		await expect(page.locator('.sync-grid .sync-card').first()).toBeVisible();
		await page.screenshot({ path: info.outputPath('sync-grid.png') });

		// 3. Site display 1-click Save-and-Publish without forcing Save Draft first
		await (await openAccountMenu(page)).getByRole('link', { name: '首页消息与导航', exact: true }).click();
		await page.getByRole('button', { name: '新增消息' }).click();
		const msgDialog = page.locator('dialog.display-editor');
		await msgDialog.getByLabel('消息标题', { exact: true }).fill('测试一键发布');
		await msgDialog.getByLabel('站内地址', { exact: true }).fill('/library/');
		await msgDialog.getByRole('button', { name: '应用' }).click();
		const publishBtn = page.getByRole('button', { name: '发布更改' });
		await expect(publishBtn).toBeEnabled();
		await publishBtn.click();
		await expect(page.locator('dialog.publication-dialog')).toBeVisible();
		await page.locator('dialog.publication-dialog').getByRole('button', { name: '取消' }).click();
	} finally {
		await fixture.close();
	}
});
