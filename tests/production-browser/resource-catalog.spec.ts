import { test, expect } from '@playwright/test';

test('分类、检索和重访保留目录状态与元数据', async ({ page }) => {
	await page.goto('/resources/');
	await page.locator('[data-compact-category="设计资源"]').click();
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(1);
	await page.getByRole('searchbox').fill('CSS');
	await page.getByRole('link', { name: 'Telysta 色板' }).click();
	await expect(page.locator('main-palette button')).toHaveCount(5);
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://telysta.com/resources/color/');
	await page.goBack();
	await expect(page.getByRole('searchbox')).toHaveValue('CSS');
	await expect(page.locator('[data-compact-category="设计资源"]')).toHaveAttribute('aria-pressed','true');
	await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://telysta.com/resources/');
	await page.getByRole('searchbox').fill('DOCX');
	await expect(page.locator('[data-compact-empty]')).toBeVisible();
	await page.locator('[data-compact-reset]').click();
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(2);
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
	await page.getByRole('searchbox').fill('色板');
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(12);
	await page.locator('[data-compact-next]').click();
	await page.locator('[data-compact-next]').click();
	await expect(page.locator('[data-compact-page]')).toHaveText('3 / 3');
	await page.reload();
	await expect(page.locator('[data-compact-item]:visible')).toHaveCount(3);
	await expect(page.locator('[data-compact-next]')).toBeDisabled();
	await page.locator('[data-compact-prev]').click();
	await expect(page.locator('[data-compact-page]')).toHaveText('2 / 3');
	expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
});

test('样式预加载未通知完成时仍能从舞台进入序章', async ({page}) => {
	await page.addInitScript(() => {
		for (const name of ['load', 'error']) {
			document.addEventListener(name, event => {
				if (event.target instanceof HTMLLinkElement && event.target.rel === 'preload' && event.target.as === 'style') {
					event.stopImmediatePropagation();
				}
			}, true);
		}
	});
	await page.goto('/');
	const started = await page.evaluate(() => performance.timeOrigin);
	await page.getByRole('link', { name: 'Telysta 序章' }).click();
	await expect(page).toHaveURL(/\/prologue\/$/);
	await expect(page.locator('.prologue-page')).toBeVisible();
	expect(await page.evaluate(() => performance.timeOrigin)).toEqual(started);
});

test('舞台截图回调失效时依然可以进入序章', async ({page}) => {
	await page.addInitScript(() => {
		if (location.pathname !== '/') return;
		const pending = new Promise<void>(() => {});
		Object.defineProperty(document, 'startViewTransition', {
			configurable: true,
			value: () => ({ready: pending, updateCallbackDone: pending, finished: pending, skipTransition() {}}),
		});
	});
	await page.goto('/#scene=gallery&sky=candle');
	await page.getByRole('link', {name:'Telysta 序章'}).click();
	await expect(page).toHaveURL(/\/prologue\/$/);
	await expect(page.locator('.prologue-page')).toBeVisible();
});

test('各栏目共用版心，资源并排，手记首节紧接署名', async ({ page }) => {
	await page.setViewportSize({width:1320,height:830});
	let frame;
	for (const section of ['prologue','library','gallery','essays','links','resources']) {
		await page.goto('/' + section + '/');
		const {x,y,width} = (await page.locator('main .lab-stage').first().boundingBox())!;
		frame ??= {x,y,width};
		expect({x,y,width}, section).toEqual(frame);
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
