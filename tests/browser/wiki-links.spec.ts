import { expect, test } from '@playwright/test';
import { permalinkFor } from '../helpers/post-routes';

const target = permalinkFor('/blog/portraits/telysta/2026-9-5-telysta的创作理念/');
for (const width of [390, 1440]) {
	test(`WikiLink 自动查找目标，键盘导航与原有评论保持一致：${width}px`, async ({ page }, testInfo) => {
		await page.setViewportSize({ width, height: 1000 });
		await page.route('https://giscus.app/**', route => route.abort());
		await page.goto('/blog/portraits/rhaelysa/2026-9-20-rhaelysa的创作理念/', { waitUntil: 'domcontentloaded' });
		const link = page.locator('[data-article-content]').getByRole('link', { name: 'Telysta', exact: true });
		await expect(link).toHaveAttribute('href', encodeURI(target));
		await link.focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('h1')).toHaveText('Telysta 的设计信息分享');
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new URL(target, 'https://telysta.com').href);
		const legacyComments = page.locator('details.legacy-comments');
		const giscusLoader = legacyComments.locator('script[src="https://giscus.app/client.js"]');
		await expect(giscusLoader).toHaveCount(0);
		await legacyComments.locator('summary').click();
		await expect(giscusLoader).toHaveAttribute('data-mapping', 'specific');
		await expect(giscusLoader).toHaveAttribute('data-term', encodeURI('blog/portraits/telysta/2026-9-5-telysta的创作理念/'));
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		await page.screenshot({ path: testInfo.outputPath('wiki-target.png') });
	});
}

test('WikiLink 在无 JavaScript 时仍是可跳转的原生链接', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
	try {
		const page = await context.newPage();
		await page.goto('/blog/portraits/rhaelysa/2026-9-20-rhaelysa的创作理念/', { waitUntil: 'domcontentloaded' });
		await page.locator('[data-article-content]').getByRole('link', { name: 'Telysta', exact: true }).click();
		await expect(page.locator('h1')).toHaveText('Telysta 的设计信息分享');
	} finally { await context.close(); }
});
