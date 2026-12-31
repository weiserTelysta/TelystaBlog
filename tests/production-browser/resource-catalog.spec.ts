import { test, expect } from '@playwright/test';

test('资源按章直接展示，快捷搜索与旧分类链接均可使用', async ({ page }) => {
	await page.goto('/resources/');
	const tools = page.locator('#tools');
	const archive = page.locator('#archive');
	const search = page.getByRole('searchbox');
	await expect(page.locator('[data-compact-category], [data-resource-card] p')).toHaveCount(0);
	await expect(search).toBeHidden();
	await expect(tools.getByRole('heading', { level: 2 })).toContainText('Tools');
	await expect(archive.getByRole('heading', { level: 2 })).toContainText('Archive');
	await expect(tools.getByRole('link')).toHaveCount(2);
	await expect(tools.getByRole('link', { name: 'TelystaScribe' })).toHaveAttribute('href', 'https://weisertelysta.github.io/TelystaScribe/zh/');
	await expect(archive.getByRole('link', { name: '元素法典' })).toHaveAttribute('href', '/resources/quintessence/');
	await page.keyboard.press('Control+k');
	await expect(search).toBeFocused();
	await search.fill('CSS');
	await expect(archive).toBeHidden();
	await page.getByRole('link', { name: 'Telysta 色板' }).click();
	await expect(page.locator('main-palette button')).toHaveCount(5);
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://telysta.com/resources/color/');
	await page.goBack();
	await expect(search).toHaveValue('CSS');
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://telysta.com/resources/');
	await search.fill('DOCX');
	await expect(page.locator('[data-compact-empty]')).toBeVisible();
	await page.locator('[data-compact-reset]').click();
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(3);
	await search.press('Escape');
	await expect(search).toBeHidden();
	await page.goto('/resources/?category=设计资源');
	await expect(tools.getByRole('link')).toHaveCount(1);
	await expect(tools.getByRole('link', { name: 'Telysta 色板' })).toBeVisible();
	await expect(archive).toBeHidden();
});

test('侧栏切换断点前后保留双列工具，章名用正体', async ({ page }) => {
	await page.goto('/resources/');
	for (const width of [885, 901, 1050]) {
		await page.setViewportSize({ width, height: 760 });
		const tools = page.locator('#tools');
		const positions = await tools.getByRole('link').evaluateAll(links => links.map(a => a.getBoundingClientRect().top));
		expect(positions[1]).toBeCloseTo(positions[0]);
		await expect(tools.locator('h2 span')).not.toHaveCSS('font-family', /MonteCarlo|cursive/i);
	}
});

test('窄屏无脚本也能访问两章，序号不拆行', async ({ browser }) => {
	const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
	await page.goto('/resources/');
	await expect(page.locator('[data-resource-chapter]:visible')).toHaveCount(2);
	await expect(page.locator('[data-resource-card] a:visible')).toHaveCount(3);
	expect(await page.locator('[data-resource-card] .number').evaluateAll(nodes =>
		nodes.every(node => node.clientHeight <= parseFloat(getComputedStyle(node).lineHeight) + 1))).toBe(true);
	expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
	await page.close();
});

test('多页目录按检索结果分页，刷新仍定位到原页', async ({ page }) => {
	await page.setViewportSize({width:390, height:844});
	await page.route('**/resources/**', async route => {
		const response = await route.fetch();
		const html = await response.text();
		const body = html.replace(/<li\s+data-compact-item="color"[\s\S]*?<\/li>/, item =>
			Array.from({length: 27}, (_, i) => item.replaceAll('color', 'sample-' + i).replaceAll('Telysta 色板','色板 ' + i)).join(''));
		await route.fulfill({ response, body });
	});
	await page.goto('/resources/');
	const tools = page.locator('#tools');
	await expect(tools.locator('[data-compact-item]:visible')).toHaveCount(12);
	await tools.locator('[data-compact-next]').click();
	await expect(page.locator('#archive').getByRole('link', { name: '元素法典' })).toBeVisible();
	await page.getByRole('searchbox').fill('色板');
	await expect(page.locator('#archive')).toBeHidden();
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(12);
	await tools.locator('[data-compact-next]').click();
	await tools.locator('[data-compact-next]').click();
	await expect(tools.locator('[data-compact-page]')).toHaveText('3 / 3');
	await page.reload();
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(3);
	await expect(tools.locator('[data-compact-next]')).toBeDisabled();
	await tools.locator('[data-compact-prev]').click();
	await expect(tools.locator('[data-compact-page]')).toHaveText('2 / 3');
	expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
});

test('样式预加载未通知完成时仍能从手记无刷新返回首页序章', async ({page}) => {
	await page.addInitScript(() => {
		for (const name of ['load', 'error']) {
			document.addEventListener(name, event => {
				if (event.target instanceof HTMLLinkElement && event.target.rel === 'preload' && event.target.as === 'style') {
					event.stopImmediatePropagation();
				}
			}, true);
		}
	});
	await page.goto('/essays/');
	const started = await page.evaluate(() => performance.timeOrigin);
	await page.locator('#editorial-sidebar [data-nav-section="prologue"]').click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.locator('.prologue-page')).toBeVisible();
	expect(await page.evaluate(() => performance.timeOrigin)).toEqual(started);
});

test('各栏目共用版心，资源并排，手记首节紧接署名', async ({ page }) => {
	await page.setViewportSize({width:1320,height:830});
	let frame;
	for (const route of ['/', '/library/', '/gallery/', '/essays/', '/links/', '/resources/']) {
		await page.goto(route);
		const {x,y,width} = (await page.locator('main .lab-stage').first().boundingBox())!;
		frame ??= {x,y,width};
		expect({x,y,width}, route).toEqual(frame);
	}
	const cards = page.locator('[data-resource-card]');
	const first = (await cards.first().boundingBox())!;
	const second = (await cards.nth(1).boundingBox())!;
	expect(second.y).toBeCloseTo(first.y);
	expect(second.x).toBeGreaterThan(first.x);
	await page.goto('/blog/WEISER190b0e73295e/');
	const meta = (await page.locator('.article-header__meta').boundingBox())!;
	const heading = (await page.locator('.prose h2').first().boundingBox())!;
	expect(heading.y - meta.y - meta.height).toBeLessThan(40);
});
