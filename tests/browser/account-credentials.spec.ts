import { test, expect, type Page } from '@playwright/test';
import { createPlatformFixture } from '../helpers/platform-fixture.mjs';

const password = 'A browser library passphrase 2026!';

async function ensureSidebarOpen(page: Page) {
	const logout = page.getByRole('button', { name: '退出登录' });
	if (!(await logout.isVisible())) {
		await page.locator('#menu-trigger').click();
	}
}

async function enterCode(
	page: Page,
	fixture: Awaited<ReturnType<typeof createPlatformFixture>>,
	email: string
) {
	const sendBtn = page.locator('#send-code');
	await sendBtn.click();
	// Optimistic 60s countdown starts immediately on click and focuses the code input.
	await expect(sendBtn).toContainText('秒后重发');
	await expect(page.locator('#code')).toBeFocused();
	await expect(page.locator('#login-status')).toContainText('验证码已发送');
	const { code } = await fixture.db
		.prepare('SELECT code FROM test_outbox WHERE email=?1 ORDER BY rowid DESC LIMIT 1')
		.bind(email)
		.first();
	await page.getByLabel('六位验证码').fill(code);
}

for (const width of [390, 1440])
	test(`注册、密码登录、两步重置与账户设置的完整流程：${width}px`, async ({ page }, testInfo) => {
		test.setTimeout(90_000);
		const fixture = await createPlatformFixture();
		try {
			await fixture.attach(page.context());
			await page.setViewportSize({ width, height: 1000 });
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.goto('https://telysta.com/console/');
			await expect(page.locator('body > .site-header .site-header__brand')).toHaveAttribute('href', '/prologue/');
			await page.getByRole('link', { name: '创建账户', exact: true }).click();
			await expect(page).toHaveURL(/view=register/);
			await expect(page.locator('#login-title')).toHaveText('创建账户');
			await page.getByLabel('用户名', { exact: true }).fill('珰');
			await page.getByLabel('邮箱', { exact: true }).fill('reader@example.com');
			await page.getByLabel('密码', { exact: true }).fill(password);
			await page.getByLabel('确认密码', { exact: true }).fill(password);
			await expect(page.getByLabel('密码', { exact: true })).toHaveAttribute('autocomplete', 'new-password');
			await expect(page.locator('#username-status')).toContainText('用户名可用');
			await page.locator('#password-toggle').click();
			await expect(page.getByLabel('密码', { exact: true })).toHaveAttribute('type', 'text');
			await page.locator('#password-toggle').click();
			await enterCode(page, fixture, 'reader@example.com');
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
			await page.screenshot({ path: testInfo.outputPath(`registration-${width}.png`) });
			await page.getByRole('button', { name: '验证邮箱并创建账户' }).click();
			await expect(page.locator('#identity')).toContainText('珰');
			await ensureSidebarOpen(page);
			await expect(page.locator('.sidebar-heading .site-header__brand')).toHaveAttribute('href', '/prologue/');
			await page.getByRole('link', { name: '账户设置', exact: true }).click();
			await page.getByLabel('昵称', { exact: true }).fill('我的读书笔记');
			await page.getByRole('button', { name: '保存昵称' }).click();
			await expect(page.locator('#identity')).toContainText('我的读书笔记');
			await ensureSidebarOpen(page);
			await page.getByRole('button', { name: '退出登录' }).click();
			await expect(page.locator('#login')).toBeVisible();
			await page.getByLabel('用户名或邮箱').fill('珰');
			await page.getByLabel('密码', { exact: true }).fill(password);
			await page.getByRole('button', { name: '登录', exact: true }).click();
			await expect(page.locator('#identity')).toContainText('我的读书笔记');
			await ensureSidebarOpen(page);
			await page.getByRole('button', { name: '退出登录' }).click();
			await page.getByRole('link', { name: '找回密码', exact: true }).click();
			await expect(page.locator('#reset-steps')).toBeVisible();
			await page.getByLabel('邮箱', { exact: true }).fill('reader@example.com');
			await fixture.db.prepare('UPDATE email_codes SET sent_at=0 WHERE email=?1').bind('reader@example.com').run();
			await enterCode(page, fixture, 'reader@example.com');
			await page.getByRole('button', { name: '验证并继续', exact: true }).click();
			await expect(page.locator('#reset-summary')).toContainText('reader@example.com');
			await page.getByLabel('新密码', { exact: true }).fill(password + ' New');
			await page.getByLabel('确认新密码', { exact: true }).fill(password + ' Mismatch');
			await page.getByRole('button', { name: '重置密码', exact: true }).click();
			await expect(page.locator('#confirm-password-error')).toContainText('不一致');
			await page.getByLabel('确认新密码', { exact: true }).fill(password + ' New');
			await page.getByRole('button', { name: '重置密码', exact: true }).click();
			await expect(page.locator('#login-status')).toContainText('密码已重置');
			await page.getByLabel('密码', { exact: true }).fill(password + ' New');
			await page.getByRole('button', { name: '登录', exact: true }).click();
			await expect(page.locator('#identity')).toContainText('我的读书笔记');
		} finally {
			await page.context().unrouteAll({ behavior: 'wait' });
			await fixture.mf.dispose();
		}
	});

test('站主入口不预填邮箱与用户名，找回密码邮箱可自由编辑', async ({ page }) => {
	test.setTimeout(60_000);
	const fixture = await createPlatformFixture();
	try {
		await fixture.attach(page.context());
		await page.goto('https://telysta.com/telysta-console/');
		await expect(page.locator('#identifier')).toHaveValue('');
		await page.getByRole('link', { name: '找回密码', exact: true }).click();
		await expect(page.locator('#email')).toHaveValue('');
		await expect(page.locator('#email')).not.toHaveAttribute('readonly', '');
		await page.locator('#email').fill('custom@example.com');
		await expect(page.locator('#email')).toHaveValue('custom@example.com');
	} finally {
		await page.context().unrouteAll({ behavior: 'wait' });
		await fixture.mf.dispose();
	}
});

test('认证语言切换保留输入、浏览器返回恢复流程，用户名错误可在同一验证码下修正', async ({ page }) => {
	test.setTimeout(60_000);
	const fixture = await createPlatformFixture();
	try {
		await fixture.attach(page.context());
		await page.goto('https://telysta.com/console/?view=register');
		await expect(page.locator('#login-title')).toHaveText('创建账户');
		await page.getByLabel('用户名', { exact: true }).fill('free_reader');
		await page.getByLabel('邮箱', { exact: true }).fill('valid@example.com');
		await page.getByLabel('密码', { exact: true }).fill(password);
		await page.getByLabel('确认密码', { exact: true }).fill(password);
		await page.getByRole('button', { name: 'English', exact: true }).click();
		await expect(page.getByRole('heading', { name: 'Create account', exact: true })).toBeVisible();
		await expect(page.getByLabel('Email', { exact: true })).toHaveValue('valid@example.com');
		await expect(page.getByLabel('Password', { exact: true })).toHaveValue(password);
		await page.getByRole('button', { name: '中文', exact: true }).click();
		await page.getByRole('link', { name: '返回登录', exact: true }).click();
		await expect(page.locator('#identifier')).toBeVisible();
		await page.goBack();
		await expect(page.locator('#username')).toBeVisible();
		await expect(page.locator('#password')).toHaveValue('');
		await page.getByLabel('用户名', { exact: true }).fill('admin');
		await page.getByLabel('密码', { exact: true }).fill(password);
		await page.getByLabel('确认密码', { exact: true }).fill(password);
		await enterCode(page, fixture, 'valid@example.com');
		await page.getByRole('button', { name: '验证邮箱并创建账户' }).click();
		await expect(page.locator('#username')).toHaveAttribute('aria-invalid', 'true');
		await expect(page.locator('#username')).toBeFocused();
		await page.getByLabel('用户名', { exact: true }).fill('fixed_reader');
		await page.getByRole('button', { name: '验证邮箱并创建账户' }).click();
		await expect(page.locator('#identity')).toContainText('fixed_reader');
	} finally {
		await page.context().unrouteAll({ behavior: 'wait' });
		await fixture.mf.dispose();
	}
});

test('旧账户两步找回密码自动提示补设用户名，一次性令牌完成恢复', async ({ page }) => {
	test.setTimeout(60_000);
	const fixture = await createPlatformFixture(),
		email = 'legacy-reset@example.com';
	try {
		const now = Math.floor(Date.now() / 1000);
		await fixture.db
			.prepare("INSERT INTO users(id,email,role,status,created_at,updated_at,email_verified_at) VALUES(?1,?2,'viewer','active',?3,?3,?3)")
			.bind(crypto.randomUUID(), email, now)
			.run();
		await fixture.attach(page.context());
		await page.goto('https://telysta.com/console/?view=reset');
		await page.getByLabel('邮箱', { exact: true }).fill(email);
		await enterCode(page, fixture, email);
		await page.getByRole('button', { name: '验证并继续', exact: true }).click();
		await expect(page.getByLabel('用户名', { exact: true })).toBeFocused();
		await page.getByLabel('用户名', { exact: true }).fill('legacy_reset');
		await page.getByLabel('新密码', { exact: true }).fill(password);
		await page.getByLabel('确认新密码', { exact: true }).fill(password);
		await page.getByRole('button', { name: '重置密码', exact: true }).click();
		await expect(page.locator('#login-status')).toContainText('密码已重置');
		await page.getByLabel('密码', { exact: true }).fill(password);
		await page.getByRole('button', { name: '登录', exact: true }).click();
		await expect(page.locator('#identity')).toContainText('legacy_reset');
	} finally {
		await page.context().unrouteAll({ behavior: 'wait' });
		await fixture.mf.dispose();
	}
});
