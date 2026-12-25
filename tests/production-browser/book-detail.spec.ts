import { expect, test } from '@playwright/test';

const publicId = 'WEISER82d055db40bc';
const protectedId = 'WEISER94f87086f630';
const gateway = 'https://library-files.telysta.com';

for (const width of [390, 1440]) {
	test(`永久书页在 ${width}px 使用新版书室并保留讨论地址`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.route('https://**/*', (route) => route.abort());
		const detail = `/ebooks/${publicId}/`;
		await page.goto(detail);
		await expect(page.locator('html')).toHaveAttribute('data-section', 'library');
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://telysta.com${detail}`);
		await expect(page.locator('h1')).toHaveText('玛拉兹英灵录 卷二：死屋之门');
		await expect(page.locator('#discussion')).toHaveAttribute('data-thread-id', publicId);
		const notice = page.locator('[data-library-copyright-notice]');
		await expect(notice).toBeVisible();
		await expect(notice).toContainText('1998');
		await expect(notice).toContainText('DMCA');
		await expect(notice).toContainText('24–48 小时');
		await expect(notice.locator('a[href^="mailto:weiser@telysta.com"]').first()).toHaveAttribute('href', new RegExp(publicId));
		const access = page.locator('[data-public-book-access]');
		await expect(access).toBeVisible();
		await expect(access.locator('a[href="#library-dmca-notice"]')).toBeVisible();
		await expect(access.locator('a[href^="mailto:weiser@telysta.com"]').first()).toBeVisible();
		await expect(page.locator('a[href*="download=1"]')).toHaveCount(0);
		await expect(page.locator('a[href^="/ebooks/read/"]')).toHaveCount(0);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		const shelf = page.getByRole('navigation', { name: '当前位置' }).getByRole('link', { name: '书室' });
		await shelf.focus();
		await expect(shelf).toBeFocused();
		await shelf.press('Enter');
		await expect(page).toHaveURL('/library/');
		await expect(page.locator('[data-library-copyright-notice]')).toBeVisible();
	});
}

test('受保护书页仅在网关授权后提供详情和受邀书室入口', async ({ page, baseURL }) => {
	const headers = {
		'access-control-allow-origin': new URL(baseURL!).origin,
		'access-control-allow-credentials': 'true',
	};
	let authorized = false;
	let catalogRequests = 0;
	await page.route('https://**/*', (route) => route.abort());
	await page.route(`${gateway}/api/session`, (route) => route.fulfill({ headers, json: { authenticated: authorized } }));
	await page.route(`${gateway}/api/catalog`, (route) => {
		catalogRequests++;
		return route.fulfill({ headers, json: [{
			id: protectedId, title: '受邀书目样本', authors: ['样本作者'], access: 'protected',
			files: [{ format: 'EPUB', href: `${gateway}/books/fixture.epub` }],
		}] });
	});
	const response = await page.goto(`/ebooks/${protectedId}/`);
	await expect(page.locator('html')).toHaveAttribute('data-section', 'library');
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
	await expect(page.getByRole('heading', { name: '受保护书籍' })).toBeVisible();
	await expect(page.getByRole('link', { name: '登录账户' })).toBeVisible();
	await expect(page.locator('#discussion')).toBeHidden();
	await expect(page.locator('[data-library-copyright-notice]')).toHaveCount(0);
	expect(await response!.text()).not.toContain('/library/invited/');
	expect(catalogRequests).toBe(0);

	const breadcrumb = page.getByRole('navigation', { name: '当前位置' });
	await expect(breadcrumb.getByRole('link', { name: '书室' })).toHaveAttribute('href', '/library/');
	authorized = true;
	await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'telysta.account.event' })));
	await expect(page.getByRole('heading', { name: '受邀书目样本' })).toBeVisible();
	await expect(breadcrumb.getByRole('link', { name: '受邀藏书' })).toHaveAttribute('href', '/library/invited/');
	await expect(page.getByRole('link', { name: '在线阅读 EPUB' })).toHaveAttribute('href', `/ebooks/read/?book=${protectedId}&format=EPUB&from=invited`);

	authorized = false;
	await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'telysta.account.event' })));
	await expect(page.getByRole('heading', { name: '受保护书籍' })).toBeVisible();
	await expect(page.getByRole('heading', { name: '受邀书目样本' })).toHaveCount(0);
	await expect(breadcrumb.getByRole('link', { name: '书室' })).toHaveAttribute('href', '/library/');
});

test('公开书页按访客、普通用户与正式用户分级展示阅读与下载通道', async ({ page, baseURL }) => {
	const headers = {
		'access-control-allow-origin': new URL(baseURL!).origin,
		'access-control-allow-credentials': 'true',
	};
	let session = { authenticated: false, library: false, signedIn: false };
	await page.route('https://**/*', (route) => route.abort());
	await page.route(`${gateway}/api/session`, (route) => route.fulfill({ headers, json: session }));
	await page.goto(`/ebooks/${publicId}/`);

	const panel = page.locator('[data-public-book-access]');
	await expect(panel).toHaveAttribute('data-access-state', 'guest');
	await expect(panel.getByRole('link', { name: '登录账户' })).toHaveAttribute('href', `/console/?returnTo=%2Febooks%2F${publicId}%2F`);
	await expect(panel.getByRole('link', { name: '致信站主申请权限' })).toHaveAttribute('href', /^mailto:weiser@telysta\.com\?/);
	await expect(panel.locator('a[href*="download=1"]')).toHaveCount(0);

	session = { authenticated: false, library: false, signedIn: true };
	await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'telysta.account.event' })));
	await expect(panel).toHaveAttribute('data-access-state', 'viewer');
	await expect(panel).toContainText('普通用户');
	await expect(panel.getByRole('link', { name: '致信站主申请开通' })).toHaveAttribute('href', /^mailto:weiser@telysta\.com\?/);
	await expect(panel.locator('a[href*="download=1"]')).toHaveCount(0);

	session = { authenticated: false, library: true, signedIn: true };
	await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'telysta.account.event' })));
	await expect(panel).toHaveAttribute('data-access-state', 'authorized');
	await expect(panel.getByRole('link', { name: /在线阅读 EPUB/ })).toHaveAttribute('href', `/ebooks/read/?book=${publicId}&format=EPUB`);
	await expect(panel.getByRole('link', { name: /下载.*（EPUB）/ })).toHaveAttribute('href', /[?&]download=1(?:&|$)/);
});
