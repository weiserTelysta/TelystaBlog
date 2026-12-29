import { test, expect } from '@playwright/test';

test('同段多句显示选文栏并支持就地评论、称赞与引用链接定位，拒绝单字和跨段，不跳转底部', async ({ page }) => {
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
	const citeBtn = toolbar.getByRole('button', { name: '引用并复制定位链接' });
	const copyBtn = toolbar.getByRole('button', { name: '复制选文' });

	await select('short');
	await expect(toolbar).toBeHidden();
	await select('cross');
	await expect(toolbar).toBeHidden();
	await select('valid');
	await expect(toolbar).toBeVisible();
	await expect(commentBtn).toBeVisible();
	await expect(applaudBtn).toBeVisible();
	await expect(citeBtn).toBeVisible();
	await expect(copyBtn).toBeVisible();

	// Copy citation link and verify URL-safe deep-link format
	await page.evaluate(() => {
		let written = '';
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: async (text: string) => {
					written = text;
					(window as unknown as { __copiedCitation?: string }).__copiedCitation = text;
				},
				readText: async () => written,
			},
		});
	});
	await citeBtn.click();
	await expect(citeBtn).toHaveClass(/is-copied/);
	const copiedCitation = await page.evaluate(() => (window as unknown as { __copiedCitation?: string }).__copiedCitation ?? '');
	expect(copiedCitation).toMatch(/\/blog\/WEISER1cb3c69c6556\/#q=[A-Za-z0-9_-]+$/);

	// Applaud directly from floating toolbar, then cancel and verify no lingering highlight or selection
	await applaudBtn.click();
	await expect(applaudBtn).toHaveAttribute('aria-pressed', 'true');
	await applaudBtn.click();
	await expect(toolbar).toBeHidden();
	const highlightAfterCancel = await page.evaluate(() => ({
		annotated: typeof CSS !== 'undefined' && 'highlights' in CSS && CSS.highlights.has('discussion-annotated'),
		quote: typeof CSS !== 'undefined' && 'highlights' in CSS && CSS.highlights.has('discussion-quote'),
		selectionText: document.getSelection()?.toString() ?? '',
	}));
	expect(highlightAfterCancel).toEqual({ annotated: false, quote: false, selectionText: '' });

	// Re-select and applaud, then open inline comment popover without scrolling to bottom #discussion
	await select('valid');
	await expect(toolbar).toBeVisible();
	await applaudBtn.click();
	await expect(applaudBtn).toHaveAttribute('aria-pressed', 'true');

	const scrollBefore = await page.evaluate(() => window.scrollY);
	await commentBtn.click();
	const popover = page.locator('[data-passage-popover]');
	await expect(popover).toBeVisible();
	await expect(popover.getByText('查看底部全部讨论')).toHaveCount(0);
	const scrollAfter = await page.evaluate(() => window.scrollY);
	expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThan(8);

	const input = popover.getByRole('textbox', { name: '评论选文' });
	await expect(input).toBeFocused();
	await expect(popover.locator('[data-inline-passage-quote]')).toHaveText('甲乙。丙丁。');
	await expect(popover.locator('[data-inline-passage-quote]')).toHaveCSS('white-space', 'nowrap');
	await input.fill('两句话一起读。');
	await popover.getByRole('button', { name: '发表评论', exact: true }).click();
	await expect(popover.locator('[data-inline-passage-list]')).toContainText('两句话一起读。');
	await expect(page.locator('.cloud-comment')).toContainText('两句话一起读。');

	// Close popover and verify clicking the entire single-line quote strip focuses #quote-start
	await page.keyboard.press('Escape');
	await expect(popover).toBeHidden();
	const quoteStrip = page.locator('.cloud-comment__quote--link');
	await expect(quoteStrip).toBeVisible();
	await expect(quoteStrip.locator('.cloud-comment__quote-text')).toHaveCSS('white-space', 'nowrap');
	await page.getByRole('button', { name: '定位原文' }).click();
	await expect(page.locator('#quote-start')).toBeFocused();
});

test('打开带 #q= 引用链接的文章自动定位并高亮对应段落', async ({ page }) => {
	await page.route('**/console/api/comments?**', route =>
		route.fulfill({ json: { records: [], viewer: null, nextCursor: null } }));
	await page.route('**/console/api/passage-reactions?**', route =>
		route.fulfill({ json: { records: [] } }));

	await page.goto('/blog/WEISER1cb3c69c6556/');
	await expect(page.locator('[data-cloud-comments]')).toBeVisible();
	const targetIndex = await page.locator('[data-article-content] p').evaluateAll(paragraphs => {
		const idx = paragraphs.findIndex(p => !p.closest('pre, table, figure, [data-no-quote]') && (p.textContent?.trim().length ?? 0) >= 12);
		return idx;
	});
	expect(targetIndex).toBeGreaterThanOrEqual(0);

	await page.evaluate(() => {
		Object.defineProperty(navigator, 'clipboard', {
			configurable: true,
			value: {
				writeText: async (text: string) => {
					(window as unknown as { __copiedCitation?: string }).__copiedCitation = text;
				},
			},
		});
	});

	await page.locator('[data-article-content] p').nth(targetIndex).evaluate(p => {
		const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
		const firstText = walker.nextNode();
		if (!firstText || !firstText.textContent) return;
		const range = document.createRange();
		range.setStart(firstText, 0);
		range.setEnd(firstText, Math.min(8, firstText.textContent.length));
		document.getSelection()!.removeAllRanges();
		document.getSelection()!.addRange(range);
	});

	const toolbar = page.locator('.quote-toolbar');
	await expect(toolbar).toBeVisible();
	await toolbar.getByRole('button', { name: '引用并复制定位链接' }).click();
	const copiedUrl = await page.evaluate(() => (window as unknown as { __copiedCitation?: string }).__copiedCitation ?? '');
	expect(copiedUrl).toContain('#q=');

	// Navigate fresh to the citation URL and verify paragraph receives focus & highlight
	await page.goto('about:blank');
	await page.goto(copiedUrl);
	const targetParagraph = page.locator('[data-article-content] p').nth(targetIndex);
	await expect(targetParagraph).toBeFocused();
	const hasHighlight = await page.evaluate(() => typeof CSS !== 'undefined' && 'highlights' in CSS && CSS.highlights.has('discussion-quote'));
	expect(hasHighlight).toBe(true);
});

test('移动端 390px 下四按钮选文栏不溢出视口', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.route('**/console/api/comments?**', route =>
		route.fulfill({ json: { records: [], viewer: null, nextCursor: null } }));
	await page.route('**/console/api/passage-reactions?**', route =>
		route.fulfill({ json: { records: [] } }));

	await page.goto('/blog/WEISER1cb3c69c6556/');
	await expect(page.locator('[data-cloud-comments]')).toBeVisible();
	await page.locator('[data-article-content] p').first().evaluate(p => {
		const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
		const firstText = walker.nextNode();
		if (!firstText || !firstText.textContent) return;
		const range = document.createRange();
		range.setStart(firstText, 0);
		range.setEnd(firstText, Math.min(8, firstText.textContent.length));
		document.getSelection()!.removeAllRanges();
		document.getSelection()!.addRange(range);
	});
	const toolbar = page.locator('.quote-toolbar');
	await expect(toolbar).toBeVisible();
	const box = await toolbar.boundingBox();
	expect(box).not.toBeNull();
	expect(box!.x).toBeGreaterThanOrEqual(4);
	expect(box!.x + box!.width).toBeLessThanOrEqual(386);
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
