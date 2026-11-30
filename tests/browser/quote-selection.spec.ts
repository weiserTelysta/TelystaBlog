import { test, expect } from '@playwright/test';

test('同段多句可评论，拒绝单字和跨段，引用可以回到原位置', async ({ page }) => {
	let record: Record<string, unknown> | undefined;
	await page.route('**/console/api/comments?**', async route => {
		if (route.request().method() === 'POST') {
			record = { ...route.request().postDataJSON(), id: 'quote-fixture', authorName: '读者', createdAt: 1780000000 };
			return route.fulfill({ status: 201, json: { id: 'quote-fixture' } });
		}
		return route.fulfill({ json: { records: record ? [record] : [], viewer: { id: 'reader', displayName: '读者' }, nextCursor: null } });
	});
	await page.goto('/blog/WEISER1cb3c69c6556/');
	await expect(page.locator('[data-comments-form]')).toBeVisible();
	await page.locator('[data-article-content]').evaluate(content => {
		content.insertAdjacentHTML('afterbegin', '<p id="quote-start">甲乙。<em>丙丁。</em></p><p id="quote-end">第二段文字。</p>');
	});
	async function select(mode: 'short' | 'cross' | 'valid') {
		await page.locator('#quote-start').scrollIntoViewIfNeeded();
		await page.evaluate(mode => {
			const first = document.querySelector('#quote-start')!;
			const last = document.querySelector('#quote-end')!;
			const range = document.createRange();
			range.setStart(first.firstChild!, 0);
			if (mode === 'short') range.setEnd(first.firstChild!, 1);
			else if (mode === 'cross') range.setEnd(last.firstChild!, 3);
			else range.setEnd(first.querySelector('em')!.firstChild!, 3);
			document.getSelection()!.removeAllRanges();
			document.getSelection()!.addRange(range);
		}, mode);
	}
	const popover = page.getByRole('button', { name: '评论选文' });
	await select('short');
	await expect(popover).toBeHidden();
	await select('cross');
	await expect(popover).toBeHidden();
	await select('valid');
	await expect(popover).toBeVisible();
	await popover.click();
	const input = page.getByRole('textbox', { name: '评论选文' });
	await expect(input).toBeFocused();
	await expect(page.locator('[data-comments-composer-quote]')).toHaveText('甲乙。丙丁。');
	await input.fill('两句话一起读。');
	await page.getByRole('button', { name: '发表评论', exact: true }).click();
	await expect(page.locator('.cloud-comment')).toContainText('两句话一起读。');
	await page.getByRole('button', { name: '定位原文' }).click();
	await expect(page.locator('#quote-start')).toBeFocused();
});
