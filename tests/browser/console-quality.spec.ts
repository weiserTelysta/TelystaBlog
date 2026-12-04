import { expect, test, type Page } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';

const site = 'https://telysta.com';

async function fixtureFor(page: Page) {
	const fixture = await createPlatformFixture();
	const context = page.context();
	await fixture.attach(context);
	fixture.useFixtureCookies(context);
	return { ...fixture, async close() {
		await context.unrouteAll({ behavior: 'wait' });
		await fixture.mf.dispose();
	} };
}

test('Console 登录保留慢网状态、失败重试、可见焦点和 200% 文字', async ({ page }, info) => {
	const fixture = await fixtureFor(page);
	let release!: () => void;
	const pending = new Promise<void>(resolve => { release = resolve; });
	try {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.route('**/console/brand.png', route => route.abort());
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
		const identifier = page.getByLabel('用户名或邮箱', { exact: true });
		const size = await identifier.evaluate(node => parseFloat(getComputedStyle(node).fontSize));
		await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
		await expect.poll(() => identifier.evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeCloseTo(size * 2);
		await identifier.focus();
		await page.keyboard.press('Tab');
		const password = page.getByLabel('密码', { exact: true });
		await expect(password).toBeFocused();
		await expect(password).toHaveCSS('outline-style', 'solid');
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

		const trigger = page.getByRole('button', { name: '打开导航', exact: true });
		await trigger.focus();
		await page.keyboard.press('Enter');
		const drawer = page.getByRole('dialog', { name: '账户导航', exact: true });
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
		await page.goto(site + '/telysta-console/');
		await expect(page.locator('#workspace')).toContainText('没有匹配的内容');
		await page.getByRole('button', { name: '新建文章' }).click();
		await page.getByLabel('文章标题', { exact: true }).fill('工作台测试');
		await page.getByRole('button', { name: '创建草稿' }).click();
		await page.getByLabel('标题', { exact: true }).fill('尚未保存');
		await page.getByRole('link', { name: '账户设置', exact: true }).click();
		const confirm = page.getByRole('dialog', { name: '确认操作' });
		await expect(confirm).toContainText('尚有未保存的修改');
		await confirm.getByRole('button', { name: '取消', exact: true }).click();
		await expect(page.getByLabel('标题', { exact: true })).toHaveValue('尚未保存');
		await page.getByRole('button', { name: '保存草稿', exact: true }).click();
		await expect(page.locator('#notice')).toContainText('草稿已保存');
		await page.route('**/telysta-console/api/documents?*', async route => {
			await pending;
			try {
				await route.fulfill({ json: { records: [], total: { count: 0 } } });
			} catch (error) {
				if (!(error instanceof Error) || !error.message.includes('Route is already handled')) throw error;
			}
		}, { times: 1 });
		await page.getByRole('link', { name: '画廊', exact: true }).click();
		await expect(page.locator('.content-list')).toHaveAttribute('aria-busy', 'true');
		await page.getByRole('link', { name: '账户设置', exact: true }).click();
		release();
		await expect(page.locator('#workspace').getByRole('heading', { name: '账户设置' })).toBeVisible();
		await expect(page.locator('#workspace .content-list')).toHaveCount(0);
		await page.screenshot({ path: info.outputPath('workspace.png') });
	} finally {
		release();
		await fixture.close();
	}
});
