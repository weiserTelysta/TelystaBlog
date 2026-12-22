import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
	test(`Observation hymns render SVG and keyboard-accessible fallback at ${width}px`, async ({ page }, testInfo) => {
		await page.setViewportSize({ width, height: 1000 });
		for (const [slug, title, key] of [
			['2026-9-11-天主教考察日志02', '慈光歌', 'Ab'],
			['2026-9-20-天主教观察日志03', '耶稣基督是生命源', 'C'],
			['2026-12-22-天主教考察日志04', '活出爱', 'C'],
		]) {
			await page.goto(`/blog/notes/catholic-observation-log/${slug}/`);
			const score = page.locator('.music-score');
			await expect(score).toHaveCount(1);
			await expect(score.locator('svg')).toBeVisible();
			await expect(score).toHaveAccessibleName(title);
			await score.scrollIntoViewIfNeeded();
			await page.screenshot({ path: testInfo.outputPath(`${slug}.png`) });
			await score.locator('.music-score__viewport').focus();
			await expect(score.locator('.music-score__viewport')).toBeFocused();
			await score.locator('summary').click();
			await expect(score.locator('pre')).toContainText(`1 = ${key}`);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		}
	});
}
