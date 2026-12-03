import { expect, test } from '@playwright/test';
import { permalinkFor } from '../helpers/post-routes';

const article = permalinkFor('/blog/reading/history/2026-11-3-拜占庭的赠礼/');
const sections = ['/', '/about/', '/essays/', '/series/', '/gallery/', '/library/', '/resources/'];
const routes = [...sections, '/resources/quintessence/', '/resources/quintessence/1/', '/ebooks/', '/ebooks/read/', article];

test.beforeEach(async ({ context, baseURL }) => {
	const origin = new URL(baseURL!).origin;
	await context.route('**/*', (route) => {
		const url = new URL(route.request().url());
		if (url.origin !== origin) return route.abort();
		// The static preview omits the Worker. Test its authentication and persistence in the Worker suites.
		if (url.pathname.startsWith('/console/api/')) {
			return route.fulfill({ status: 503, json: { error: 'Offline production preview' } });
		}
		return route.continue();
	});
});

for (const width of [390, 900, 1440]) {
	test('生产页面在 ' + width + 'px 保持对齐、元数据和可用链接', async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		const errors: string[] = [];
		const missingAssets: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', (response) => {
			const url = new URL(response.url());
			if (response.status() >= 400 && /^\/(?:_astro|brand|patterns)\//.test(url.pathname)) {
				missingAssets.push(url.pathname);
			}
		});
		for (const route of routes) {
			const response = await page.goto(route);
			expect(response?.status(), route).toBe(200);
			await expect(page.locator('link[rel="canonical"]'), route).toHaveAttribute('href', 'https://telysta.com' + route);
			await expect(page.locator('[data-lab-dock]')).toHaveCount(0);
			expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(width);
		}
		expect(errors).toEqual([]);
		expect(missingAssets).toEqual([]);
	});
}

test('移动端 Logo 菜单可以由键盘使用并通过 Escape 关闭', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 900 });
	await page.goto('/resources/');
	const logo = page.getByRole('button', { name: '打开站点导航' });
	await expect(logo).toBeVisible();
	await logo.focus();
	await page.keyboard.press('Enter');
	const dialog = page.locator('[data-mobile-drawer]');
	await expect(dialog).toHaveJSProperty('open', true);
	await expect(dialog.getByRole('link', { name: 'Resources' })).toHaveAttribute('aria-current', 'page');
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveJSProperty('open', false);
	await expect(logo).toBeFocused();
	await expect(page.locator('[data-resource-card]')).toHaveCount(1);
});

test('文章和档案的阅读与目录保留正式地址', async ({ page }) => {
	await page.goto(article);
	await page.locator('[data-article-toc-disclosure] summary:visible').click();
	await page.locator('[data-toc-link="伊斯兰崛起"]:visible').click();
	await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe('#伊斯兰崛起');
	await expect(page.locator('[data-telysta-post]')).toHaveAttribute('data-telysta-post', /WEISER[0-9a-f]{12}/);
	await page.goto('/resources/quintessence/');
	await expect(page.locator('[data-volume-card]')).toHaveCount(4);
	await page.locator('[data-volume-card="1"] a').first().click();
	await expect(page).toHaveURL(/\/resources\/quintessence\/1\/$/);
	await expect(page.getByRole('heading', { name: '第一卷' })).toBeVisible();
});

test('旧画廊查询链接和正式静态 API 继续可用', async ({ page, request }) => {
	await page.goto('/resources/?type=illustration#works');
	await expect(page).toHaveURL(/\/gallery\/\?type=illustration#works$/);
	for (const route of ['/system/', '/patterns/', '/library/read/']) {
		expect((await request.get(route)).status(), route).toBe(404);
	}
	const response = await request.get('/api/library-catalog.json');
	expect(response.ok()).toBeTruthy();
	const catalog = await response.json();
	expect(catalog.books).toHaveLength(catalog.publicBooks);
	expect(catalog.totalBooks).toBe(catalog.publicBooks + catalog.protectedBooks);
	expect(catalog.books[0]).toMatchObject({ id: expect.stringMatching(/^WEISER[0-9a-f]{12}$/), ac: 'public' });
	expect((await request.get('/ebooks/' + catalog.books[0].id + '/')).status()).toBe(200);
	const bulletin = await request.get('/api/site-bulletin.json');
	expect(bulletin.ok()).toBeTruthy();
	expect((await bulletin.json()).items).not.toHaveLength(0);
});

test('Series 筛选、详情及文章链接使用同一目录', async ({ page }) => {
	await page.goto('/series/');
	const rows = page.locator('[data-series-row]');
	const all = await rows.count();
	expect(all).toBeGreaterThan(1);
	const category = page.locator('[data-s-cat]:not([data-s-cat="all"])').first();
	await category.click();
	await expect(category).toHaveAttribute('aria-pressed', 'true');
	const visible = rows.filter({ visible: true });
	expect(await visible.count()).toBeLessThan(all);
	expect(await visible.count()).toBeGreaterThan(0);
	await visible.first().getByRole('link').click();
	await expect(page).toHaveURL(/\/series\/[^/]+\/?$/);
	await expect(page.locator('.series-detail a[href^="/blog/WEISER"]').first()).toBeVisible();
});

test('Library 搜索进入书籍抽屉，关闭后还原焦点', async ({ page }) => {
	await page.goto('/library/');
	const search = page.getByRole('searchbox', { name: '搜索书名、作者或出版社' });
	await search.fill('西方哲学史');
	const book = page.locator('[data-lib-list] button').filter({ hasText: '西方哲学史' }).first();
	await expect(book).toBeVisible();
	await book.click();
	const dialog = page.locator('[data-book-drawer]');
	await expect(dialog).toBeVisible();
	await expect(dialog.locator('[data-d-title]')).toContainText('西方哲学史');
	await expect(dialog.locator('[data-d-actions] a[href^="/ebooks/read/"]').first()).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await expect(book).toBeFocused();
});

test('Gallery 保留筛选、放大、关闭和键盘焦点', async ({ page }) => {
	await page.goto('/gallery/');
	const filter = page.getByRole('button', { name: '图片', exact: true });
	await filter.click();
	await expect(filter).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('[data-gallery-item][data-type="illustration"]:visible')).toHaveCount(0);
	const image = page.locator('[data-gallery-item][data-type="image"]:visible [data-open-lightbox]').first();
	await image.focus();
	await image.press('Enter');
	const dialog = page.locator('.pswp--open');
	await expect(dialog).toBeVisible();
	await expect(dialog.locator('a[download]').first()).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(image).toBeFocused();
});
