import { test, expect } from '@playwright/test';

test('同段多句显示三图标选文栏并支持就地评论与称赞，拒绝单字和跨段，不跳转底部', async ({ page }) => {
	let record: Record<string, unknown> | undefined;
	let applauded: { quote: unknown; count: number; liked: boolean } | undefined;
	await page.route('**/console/api/comments?**', async route => {
		if (route.request().method() === 'POST') {
			record = { ...route.request().postDataJSON(), id: 'quote-fixture', authorName: '读者', createdAt: 1780000000, updatedAt: 1780000000 };
			return route.fulfill({ status: 201, json: { id: 'quote-fixture' } });
		}
		return route.fulfill({ json: { records: record ? [record] : [], viewer: { id: 'reader', displayName: '读者' }, nextCursor: null } });
	});
	await page.route('**/console/api/passage-reactions?**', async route => {
		if (route.request().method() === 'PUT') {
			const body = route.request().postDataJSON();
			applauded = { quote: body.quote, count: body.liked ? 1 : 0, liked: Boolean(body.liked) };
			return route.fulfill({ json: { quoteHash: 'a'.repeat(64), ...applauded } });
		}
		return route.fulfill({ json: { records: applauded && applauded.count > 0 ? [{ quoteHash: 'a'.repeat(64), ...applauded }] : [] } });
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

	const toolbar = page.locator('.quote-toolbar');
	const commentBtn = toolbar.getByRole('button', { name: '评论选文' });
	const applaudBtn = toolbar.getByRole('button', { name: /称赞选文/ });
	const copyBtn = toolbar.getByRole('button', { name: '复制选文' });

	await select('short');
	await expect(toolbar).toBeHidden();
	await select('cross');
	await expect(toolbar).toBeHidden();
	await select('valid');
	await expect(toolbar).toBeVisible();
	await expect(commentBtn).toBeVisible();
	await expect(applaudBtn).toBeVisible();
	await expect(copyBtn).toBeVisible();

	// Applaud directly from floating toolbar
	await applaudBtn.click();
	await expect(applaudBtn).toHaveAttribute('aria-pressed', 'true');

	// Open inline comment popover without scrolling to bottom #discussion
	const scrollBefore = await page.evaluate(() => window.scrollY);
	await commentBtn.click();
	const popover = page.locator('[data-passage-popover]');
	await expect(popover).toBeVisible();
	const scrollAfter = await page.evaluate(() => window.scrollY);
	expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThan(8);

	const input = popover.getByRole('textbox', { name: '评论选文' });
	await expect(input).toBeFocused();
	await expect(popover.locator('[data-inline-passage-quote]')).toHaveText('甲乙。丙丁。');
	await input.fill('两句话一起读。');
	await popover.getByRole('button', { name: '发表评论', exact: true }).click();
	await expect(popover.locator('[data-inline-passage-list]')).toContainText('两句话一起读。');
	await expect(page.locator('.cloud-comment')).toContainText('两句话一起读。');

	// Close popover and verify Locate Passage from bottom #discussion still focuses #quote-start
	await page.keyboard.press('Escape');
	await expect(popover).toBeHidden();
	await page.getByRole('button', { name: '定位原文' }).click();
	await expect(page.locator('#quote-start')).toBeFocused();
});

test('元素法典档案页支持选句悬浮栏与就地批注', async ({ page }) => {
	await page.route('**/console/api/comments?**', route =>
		route.fulfill({ json: { records: [], viewer: null, nextCursor: null } }));
	await page.route('**/console/api/passage-reactions?**', route =>
		route.fulfill({ json: { records: [] } }));

	await page.goto('/resources/quintessence/');
	await expect(page.locator('[data-cloud-comments][data-thread-kind="resource"]')).toBeAttached();
	await page.locator('[data-article-content] p').first().evaluate(p => {
		const range = document.createRange();
		range.setStart(p.firstChild!, 0);
		range.setEnd(p.firstChild!, 10);
		document.getSelection()!.removeAllRanges();
		document.getSelection()!.addRange(range);
	});
	const toolbar = page.locator('.quote-toolbar');
	await expect(toolbar).toBeVisible();
	await toolbar.getByRole('button', { name: '评论选文' }).click();
	await expect(page.locator('[data-passage-popover]')).toBeVisible();
});
