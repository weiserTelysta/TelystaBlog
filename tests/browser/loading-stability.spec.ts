import { test, expect } from '@playwright/test';
import { permalinkFor } from '../helpers/post-routes';

const article = permalinkFor('/blog/portraits/telysta/2026-9-5-telysta的创作理念/');

test('评论加载及高度更新不移动上方正在阅读的正文', async ({ page }) => {
	await page.goto(article, { waitUntil: 'domcontentloaded' });
	await page.evaluate(() => document.fonts.ready);
	await page.locator('.article-series').scrollIntoViewIfNeeded();
	const result = await page.evaluate(async () => {
		const anchor = document.querySelector('.article-series')!;
		const list = document.querySelector('[data-comments-list]')!;
		const start = anchor.getBoundingClientRect().top;
		const positions: number[] = [];
		for (const height of [150, 380, 460, 440, 520]) {
			const block = document.createElement('div');
			block.style.height = height + 'px';
			list.replaceChildren(block);
			await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
			positions.push(anchor.getBoundingClientRect().top);
		}
		return { start, positions };
	});
	for (const position of result.positions) expect(Math.abs(position - result.start)).toBeLessThan(1);
});

test('文章图片未下载时已经预留高度，且不再加载旧 GitHub Giscus 评论', async ({ page }) => {
	let release!: () => void;
	const pending = new Promise<void>(resolve => { release = resolve; });
	const giscusRequests: string[] = [];
	page.on('request', req => { if (req.url().includes('giscus.app')) giscusRequests.push(req.url()); });
	await page.route('https://assets.telysta.com/**', async route => { await pending; await route.abort(); });
	try {
		await page.goto(article, { waitUntil: 'domcontentloaded' });
		const images = page.locator('[data-article-content] img');
		await expect(images.first()).toBeAttached();
		for (const image of await images.all()) {
			await expect(image).toHaveAttribute('width', /^[1-9]\d*$/);
			await expect(image).toHaveAttribute('height', /^[1-9]\d*$/);
			expect((await image.boundingBox())!.height).toBeGreaterThan(200);
		}
		await expect(page.locator('.legacy-comments')).toHaveCount(0);
		await expect(page.locator('[data-cloud-comments] [data-comments-form]')).toBeVisible();
		expect(giscusRequests).toEqual([]);
	} finally { release(); }
});

test('文章滚轮不经过第二层插值，图片和评论区域仍可正常阅读', async ({ page }) => {
	await page.goto(article, { waitUntil: 'domcontentloaded' });
	await expect(page.locator('html')).not.toHaveClass(/lenis/);
	await page.evaluate(() => {
		Object.assign(window, { smoothWheelSeen: false });
		new MutationObserver(() => {
			if (document.documentElement.classList.contains('lenis-smooth')) Object.assign(window, { smoothWheelSeen: true });
		}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
	});
	await page.mouse.move(180, 400);
	await page.mouse.wheel(0, 220);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
	expect(await page.evaluate(() => (window as unknown as { smoothWheelSeen: boolean }).smoothWheelSeen)).toBe(false);
});
