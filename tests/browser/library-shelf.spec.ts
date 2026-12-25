import { test, expect } from '@playwright/test';

type CatalogEntry = { clcCode?: string; categoryOnly?: boolean; access?: string };
const shelfEntries = (catalog: CatalogEntry[]) => catalog.filter(book => book.access !== 'protected' && !book.categoryOnly);

for (const width of [390, 1440]) {
	test(`真实书室按中图法分页，原生链接与详情可用：${width}px`, async ({ browser, baseURL }, testInfo) => {
		const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
		const page = await context.newPage();
		const requestedBooks: string[] = [];
		page.on('request', request => { if (request.url().startsWith('https://library-files.telysta.com/books/')) requestedBooks.push(request.url()); });
		try {
			await page.goto('/ebooks/', { waitUntil: 'domcontentloaded' });
			await expect(page.locator('h1')).toHaveText('书室');
			await expect(page.locator('.ebook-card')).toHaveCount(24);
			await expect(page.locator('.ebook-card .ebook-formats .ebook-format-badge').first()).toBeVisible();
			await expect(page.locator('.ebook-card .ebook-formats a')).toHaveCount(0);
			expect(requestedBooks).toEqual([]);
			await expect(page.locator('.ebook-grid')).toHaveCSS('grid-template-columns', width === 1440 ? /^\S+ \S+ \S+ \S+$/ : /^\S+$/);
			const firstPage = await page.locator('.ebook-card h2 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
			await page.getByRole('link', { name: '下一页 →' }).click();
			await expect(page).toHaveURL(/\/ebooks\/page\/2\/$/);
			const secondPage = await page.locator('.ebook-card h2 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
			expect(firstPage.some(href => secondPage.includes(href))).toBe(false);
			await page.locator('.ebook-classification summary').click();
			await page.getByRole('link', { name: /^B · 哲学、宗教/ }).click();
			await expect(page).toHaveURL(/\/ebooks\/clc\/B\/$/);
			await expect(page.locator('.ebook-classification summary')).toContainText('哲学、宗教');
			const catalog = await (await page.request.get('/ebooks/search-index.json')).json();
			const total = shelfEntries(catalog).filter(book => book.clcCode?.startsWith('B')).length;
			await expect(page.locator('.ebook-pagination')).toContainText(`共 ${total} 份藏书`);
			await page.goto('/ebooks/WEISER8cf630042445/', { waitUntil: 'domcontentloaded' });
			await expect(page.locator('h1')).toHaveText('伯里曼人体结构绘画教学（最新版）');
			await expect(page.locator('dl')).toContainText('乔治·伯里曼');
			await expect(page.locator('.ebook-detail__formats-meta')).toContainText('PDF');
			await expect(page.locator('[data-public-book-access] a[href^="mailto:weiser@telysta.com"]').first()).toBeVisible();
			await expect(page.locator('a[href*="download=1"]')).toHaveCount(0);
			await page.goto('/ebooks/WEISERd073e41fae03/', { waitUntil: 'domcontentloaded' });
			await expect(page.locator('.ebook-detail__cover.ebook-cover-placeholder')).toBeVisible();
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
			expect(requestedBooks).toEqual([]);
			await page.screenshot({ path: testInfo.outputPath(`library-${width}.png`) });
		} finally { await context.close(); }
	});
}

for (const width of [320, 1440]) {
	test(`格式菜单保持站内样式、键盘关闭与边缘定位：${width}px`, async ({ page }, testInfo) => {
		await page.setViewportSize({ width, height: 1000 });
		await page.goto('/ebooks/', { waitUntil: 'domcontentloaded' });
		const trigger = page.getByLabel('筛选文件格式', { exact: true });
		const picker = page.locator('[data-format-picker]');
		await trigger.click();
		await expect(picker).toHaveAttribute('open');
		const menu = page.locator('.ebook-format-menu');
		await expect(menu).toBeVisible();
		await expect.poll(async () => (await menu.boundingBox())!.x).toBeGreaterThanOrEqual(0);
		const bounds = (await menu.boundingBox())!;
		expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
		await expect(page.locator('select')).toHaveCount(0);
		await page.screenshot({ path: testInfo.outputPath(`format-menu-${width}.png`) });
		await page.getByRole('radio', { name: 'PDF', exact: true }).check();
		await expect(picker).not.toHaveAttribute('open');
		await expect(trigger).toContainText('PDF');
		await expect(trigger).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('Tab');
		await page.keyboard.press('ArrowDown');
		await expect(trigger).toContainText('EPUB');
		await expect(trigger).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('Escape');
		await expect(picker).not.toHaveAttribute('open');
		await expect(trigger).toBeFocused();
		await trigger.click();
		await page.mouse.click(4, 120);
		await expect(picker).not.toHaveAttribute('open');
	});
}

test('搜索按全库和书单范围筛选、格式可组合、编号页可直达', async ({ page }) => {
	let indexRequests = 0;
	page.on('request', request => { if (request.url().endsWith('/ebooks/search-index.json')) indexRequests++; });
	await page.goto('/ebooks/', { waitUntil: 'domcontentloaded' });
	await expect(page.locator('[data-shelf-search]')).toBeVisible();
	expect(indexRequests).toBe(0);
	await expect(page.locator('.ebook-header')).toHaveCount(0);
	await expect(page.locator('.ebook-classification')).not.toHaveAttribute('open');
	await page.getByRole('searchbox', { name: '搜索书名或作者' }).fill('玛拉兹英灵录 卷二');
	await expect(page.locator('.ebook-card')).toHaveCount(1);
	await expect(page.locator('.ebook-card h2')).toHaveText('玛拉兹英灵录 卷二：死屋之门');
	await expect(page.locator('.ebook-card .ebook-formats .ebook-format-badge').first()).toHaveText('EPUB');
	await expect(page.locator('.ebook-card .ebook-formats a')).toHaveCount(0);
	await page.getByLabel('筛选文件格式', { exact: true }).click();
	await page.getByRole('radio', { name: 'PDF', exact: true }).check();
	await expect(page.locator('.ebook-card')).toHaveCount(0);
	await page.getByLabel('筛选文件格式', { exact: true }).click();
	await page.getByRole('radio', { name: 'EPUB', exact: true }).check();
	await expect(page.locator('.ebook-card')).toHaveCount(1);
	expect(indexRequests).toBe(1);
	await page.getByRole('searchbox').fill('Private Pleasures');
	await expect(page.locator('.ebook-card')).toHaveCount(0);
	await page.goto('/ebooks/clc/K/?q=Private+Pleasures', { waitUntil: 'domcontentloaded' });
	await expect(page.locator('[data-search-status]')).toContainText('找到 0');
	await expect(page.locator('.ebook-card')).toHaveCount(0);
	await expect(page.getByRole('link', { name: /印度 K351/ })).toHaveCount(0);
	await page.goto('/ebooks/booklists/K351/', { waitUntil: 'domcontentloaded' });
	await expect(page).toHaveURL(/\/ebooks\/booklists\/K351\/$/);
	await page.getByRole('searchbox').fill('Private Pleasures');
	await expect(page.locator('.ebook-card')).toHaveCount(0);
	await page.goto('/ebooks/', { waitUntil: 'domcontentloaded' });
	const pageSize = await page.locator('.ebook-card').count();
	await page.getByLabel('跳转页码').fill('3');
	await page.getByRole('button', { name: '前往' }).click();
	await expect(page).toHaveURL(/\/ebooks\/page\/3\/$/);
	const catalog = await (await page.request.get('/ebooks/search-index.json')).json();
	const total = shelfEntries(catalog).length;
	const lastPage = Math.ceil(total / pageSize);
	await page.getByRole('link', { name: `第 ${lastPage} 页`, exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`/ebooks/page/${lastPage}/$`));
	await expect(page.locator('.ebook-card')).toHaveCount(total - (lastPage - 1) * pageSize);
});

for (const width of [390, 1440]) {
	test(`封面放大且书名作者格式对齐，详情不重复信息：${width}px`, async ({ page }, testInfo) => {
		await page.setViewportSize({ width, height: 1000 });
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/ebooks/', { waitUntil: 'domcontentloaded' });
		const positions = await page.locator('.ebook-card').evaluateAll(cards => cards.slice(0, 6).map(card => {
			const y = card.getBoundingClientRect().top;
			return {
				title: card.querySelector('h2')!.getBoundingClientRect().top - y,
				authors: card.querySelector('.ebook-card__authors')!.getBoundingClientRect().top - y,
				formats: card.querySelector('.ebook-formats')!.getBoundingClientRect().top - y,
				coverWidth: card.querySelector('.ebook-card__cover')!.getBoundingClientRect().width,
			};
		}));
		for (const position of positions) {
			expect(position.title).toBeCloseTo(positions[0].title, 1);
			expect(position.authors).toBeCloseTo(positions[0].authors, 1);
			expect(position.formats).toBeCloseTo(positions[0].formats, 1);
			expect(position.coverWidth).toBeGreaterThanOrEqual(100);
		}
		const title = page.locator('.ebook-card h2 a').first();
		await expect(title).toHaveAttribute('title', (await title.textContent())!);
		await page.screenshot({ path: testInfo.outputPath(`shelf-refined-${width}.png`) });
		await page.goto('/ebooks/WEISER82d055db40bc/', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('h1')).toHaveText('玛拉兹英灵录 卷二：死屋之门');
		await expect(page.locator('.ebook-header p')).toHaveCount(0);
		await expect(page.locator('dl')).toContainText('译者');
		await expect(page.locator('dd').filter({ hasText: /^Jass$/ })).toHaveCount(1);
		expect(await page.locator('.ebook-detail__cover').evaluate(el => el.getBoundingClientRect().width)).toBe(width === 1440 ? 240 : 200);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
		await page.screenshot({ path: testInfo.outputPath(`detail-refined-${width}.png`) });
	});
}

for(const width of [320,1440])test('分页操作紧邻居中，可直接点数字切页：'+width+'px',async({page})=>{
 await page.setViewportSize({width,height:1000});await page.goto('/ebooks/');
 const pager=page.locator('.ebook-pagination__links');await pager.scrollIntoViewIfNeeded();
 const rect=await pager.evaluate(node=>{const prev=node.children[0].getBoundingClientRect(),numbers=node.children[1].getBoundingClientRect(),next=node.children[2].getBoundingClientRect();return{prevGap:numbers.left-prev.right,nextGap:next.left-numbers.right,sameRow:Math.abs(prev.top-next.top)<4,width:document.documentElement.scrollWidth,viewport:innerWidth}});
 expect(rect.prevGap).toBeGreaterThanOrEqual(0);expect(rect.prevGap).toBeLessThan(12);expect(rect.nextGap).toBeLessThan(12);expect(rect.sameRow).toBe(true);expect(rect.width).toBeLessThanOrEqual(rect.viewport);
 await page.getByRole('link',{name:'第 2 页',exact:true}).click();await expect(page).toHaveURL(/\/ebooks\/page\/2\//);await expect(page.locator('[aria-current="page"][aria-label="第 2 页"]')).toBeVisible();
 await page.goto('/ebooks/page/13/');
 const middle=await page.locator('.ebook-pagination__links').evaluate(node=>{const first=node.children[0].getBoundingClientRect(),last=node.children[2].getBoundingClientRect();return{row:Math.abs(first.top-last.top)<4,overflow:document.documentElement.scrollWidth>innerWidth}});
 expect(middle.row).toBe(true);expect(middle.overflow).toBe(false);
 await page.getByRole('link',{name:'第 12 页',exact:true}).click();await expect(page).toHaveURL(/\/ebooks\/page\/12\//);

});

test('认证目录乱序不会重排既有书卡，页码在原页面切换并支持后退', async ({ page, baseURL }) => {
 const { readFile } = await import('node:fs/promises');
 const books = JSON.parse(await readFile('dist/ebooks/search-index.json', 'utf8'));
 let release!: () => void;
 const ready = new Promise<void>(resolve => { release = resolve; });
 const headers = { 'access-control-allow-origin': new URL(baseURL!).origin, 'access-control-allow-credentials': 'true' };
 await page.route('https://library-files.telysta.com/api/session', route => route.fulfill({ json: { authenticated: true }, headers }));
 await page.route('https://library-files.telysta.com/api/catalog', async route => { await ready; await route.fulfill({ json: [...books].reverse(), headers }); });
 await page.goto('/ebooks/');
 const before = await page.locator('.ebook-card h2 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
 await page.evaluate(() => { (window as Window & { firstCard?: Element; marker?: string }).firstCard = document.querySelector('.ebook-card')!; (window as Window & { marker?: string }).marker = 'same-document'; });
 release();
 await expect(page.locator('[data-search-status]')).toContainText('找到');
 expect(await page.locator('.ebook-card h2 a').evaluateAll(links => links.map(link => link.getAttribute('href')))).toEqual(before);
 expect(await page.evaluate(() => (window as Window & { firstCard?: Element }).firstCard === document.querySelector('.ebook-card'))).toBe(true);
 await page.getByRole('link', { name: '第 2 页', exact: true }).click();
 await expect(page).toHaveURL(/\/ebooks\/page\/2\/$/);
 expect(await page.evaluate(() => (window as Window & { marker?: string }).marker)).toBe('same-document');
 const second = await page.locator('.ebook-card h2 a').evaluateAll(links => links.map(link => link.getAttribute('href')));
 expect(second.some(href => before.includes(href))).toBe(false);
 await page.goBack();
 await expect(page).toHaveURL(/\/ebooks\/$/);
 await expect.poll(() => page.locator('.ebook-card h2 a').evaluateAll(links => links.map(link => link.getAttribute('href')))).toEqual(before);
});
