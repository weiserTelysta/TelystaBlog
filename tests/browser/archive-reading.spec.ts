import { test, expect } from '@playwright/test';

for (const width of [390, 1440]) {
	test(`资源索引、卷目和同页目录在 ${width}px 可用`, async ({ page }, info) => {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.route('**/console/api/reactions?**', route => route.fulfill({ json: { liked: false, count: 3 } }));
		await page.goto('/resources/');
		await expect(page.getByRole('heading', { name: '互联网档案' })).toBeVisible();
		await expect(page.locator('.archive-card')).toHaveCount(1);
		await expect(page.locator('.archive-card img')).toHaveCount(1);
		await expect(page.locator('.archive-card img')).toHaveCSS('object-fit', 'cover');
		await page.screenshot({ path: info.outputPath(`resources-${width}.png`) });
		await page.getByRole('link', { name: '元素法典', exact: true }).click();
		await expect(page.getByRole('heading', { name: '元素法典', exact: true })).toBeVisible();
		await expect(page.locator('.archive-reader__main img')).toHaveCount(0);
		await expect(page.getByRole('button', { name: '点赞，3 次' })).toBeVisible();
		const volumes = page.getByRole('navigation', { name: '卷目' });
		const openVolumes = async () => {
			const details = volumes.locator('details');
			if (!await details.evaluate(el => (el as HTMLDetailsElement).open)) await details.locator('summary').click();
		};
		await openVolumes();
		await expect(volumes.locator('.archive-reader__volume-link')).toHaveCount(5);
		await volumes.getByRole('link', { name: '第二卷', exact: true }).click();
		await expect(page.getByRole('heading', { name: '第二卷', exact: true })).toBeVisible();
		await expect(page.locator('.archive-edition')).toBeVisible();
		await expect(page.getByRole('link', { name: '下载原件（DOCX）' })).toBeVisible();
		await expect(page.getByText('从标签到共同编纂', { exact: true })).toHaveCount(0);
		await openVolumes();
		await expect(volumes.getByRole('link', { name: '第二卷', exact: true })).toHaveAttribute('aria-current', 'page');
		await volumes.getByRole('link', { name: /物象专章$/ }).click();
		await expect(page).toHaveURL(/\/2\/#p0383$/);
		await expect(page.getByRole('heading', { name: /物象专章$/ })).toBeInViewport();
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		await page.screenshot({ path: info.outputPath(`volume-${width}.png`) });
		await openVolumes();
		await volumes.getByRole('link', { name: '第一卷', exact: true }).click();
		await expect(page.getByRole('heading', { name: '第一卷', exact: true })).toBeVisible();
	});
}

test('匿名赞允许取消且失败后先读取当前状态', async ({ page }) => {
	let liked = false;
	let fail = true;
	await page.route('**/console/api/reactions?**', route => {
		const request = route.request();
		if (request.method() === 'PUT') {
			expect(request.headers()['x-telysta-reaction']).toMatch(/^[a-f0-9]{64}$/);
			liked = request.postDataJSON().liked;
			if (fail) { fail = false; return route.fulfill({ status: 503 }); }
		}
		return route.fulfill({ json: { liked, count: liked ? 1 : 0 } });
	});
	await page.goto('/resources/quintessence/');
	await page.getByRole('button', { name: '点赞，0 次' }).click();
	const retry = page.getByRole('button', { name: '重试读取点赞' });
	await expect(retry).toBeVisible();
	await retry.click();
	const on = page.getByRole('button', { name: '点赞，1 次' });
	await expect(on).toHaveAttribute('aria-pressed', 'true');
	await on.click();
	await expect(page.getByRole('button', { name: '点赞，0 次' })).toHaveAttribute('aria-pressed', 'false');
});
