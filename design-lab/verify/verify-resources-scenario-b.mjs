import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { preview } from 'astro';
import { chromium, webkit } from 'playwright';

const root = path.resolve('design-lab');
const url = 'http://127.0.0.1:4336/resources/?clean=1';
const visible = '[data-compact-item]:not([hidden])';
const scenarios = [
	{ flags: { LAB_SCENARIO_B_VOCALOID: '1' }, count: 2 },
	{ flags: { LAB_SCENARIO_C_MANY: '1' }, count: 24 },
];

function build(flags = {}) {
	execFileSync('npm', ['run', '--silent', 'astro', '--', 'build', '--root', root], {
		env: { ...process.env, LAB_SCENARIO_B_VOCALOID: '', LAB_SCENARIO_C_MANY: '', ...flags },
		stdio: 'pipe',
	});
}

async function checkLayout(page, scenario, width, columns) {
	await page.setViewportSize({ width, height: 900 });
	await page.goto(url, { waitUntil: 'domcontentloaded' });
	if (scenario.count > 3) await page.locator('[data-compact-toolbar]').waitFor();
	else assert.equal(await page.locator('[data-compact-toolbar]').count(), 0);

	const count = await page.locator('[data-resource-card]').count();
	assert.equal(count, scenario.count);
	assert.equal(await page.locator(visible).count(), Math.min(count, 12));

	const firstRow = await page.locator(visible).evaluateAll((items) => {
		const firstTop = items[0].getBoundingClientRect().top;
		return items.filter((item) => Math.abs(item.getBoundingClientRect().top - firstTop) < 2).length;
	});
	assert.equal(firstRow, Math.min(columns, count), `${width}px columns`);
	assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`);
}

async function checkBrowse(page) {
	await page.getByRole('button', { name: '下一页 →' }).click();
	assert.equal(new URL(page.url()).searchParams.get('page'), '2');
	assert.equal(await page.locator(visible).count(), 12);
	assert.equal(await page.locator('[data-compact-page]').innerText(), '2 / 2');

	await page.goBack();
	assert.equal(await page.locator('[data-compact-page]').innerText(), '1 / 2');
	await page.goForward();
	assert.equal(await page.locator('[data-compact-page]').innerText(), '2 / 2');

	const category = page.getByRole('combobox', { name: '资源分类' });
	const series = page.getByRole('combobox', { name: '资源系列' });
	const search = page.getByRole('searchbox', { name: '搜索资源' });
	await category.selectOption('出版与排版');
	await series.selectOption('出版史图录');
	await search.fill('中西文 附录');
	assert.equal(await page.locator(visible).count(), 1);
	assert.equal(await page.locator(visible).getByRole('heading').locator('span:first-child').innerText(), '中西文混排与古典标点排版规范汇编 · 附录');
	const selectedUrl = page.url();
	await page.reload({ waitUntil: 'domcontentloaded' });
	await page.locator('[data-compact-toolbar]').waitFor();
	assert.equal(page.url(), selectedUrl);
	assert.equal(await category.inputValue(), '出版与排版');
	assert.equal(await series.inputValue(), '出版史图录');

	await search.fill('这里不存在的资源');
	await page.locator('[data-compact-empty]').waitFor();
	await page.getByRole('button', { name: '恢复全部' }).click();
	assert.equal(await page.locator(visible).count(), 12);
	assert.equal(await category.inputValue(), '');
	assert.equal(await series.inputValue(), '');
	assert.equal(await search.inputValue(), '');

	await search.fill('ＮｏｖｅｌＡＩ 2022');
	assert.equal(await page.locator(visible).count(), 1);
	assert.equal(await page.locator(visible).getByRole('heading').locator('span:first-child').innerText(), '元素法典');
	await search.press('Escape');
	assert.equal(await page.locator(visible).count(), 12);
}

async function checkOfflineReader(page) {
	const origin = new URL(url).origin;
	await page.route('**/*', (route) =>
		new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
	await page.goto(origin + '/library/');
	await page.locator('[data-open-book="preview-book-1"]').click();
	await page.getByRole('link', { name: '在线阅读 EPUB' }).click();
	await page.locator('[data-r-tools]').waitFor();
	await page.frameLocator('[data-r-surface] iframe').first().getByRole('heading', { name: '试读样章' }).waitFor();
	assert.equal(new URL(await page.locator('[data-r-download]').getAttribute('href')).pathname, '/fixtures/preview-book.epub');
}

async function checkPreviewControls(page) {
	const origin = new URL(url).origin;
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(origin + '/system/?clean=0');
	await page.locator('[data-dock-show]').click();
	const dock = page.locator('[data-lab-dock]');
	assert.equal(await dock.getByRole('link', { name: 'System', exact: true }).getAttribute('aria-current'), 'page');
	const palettes = dock.getByRole('group', { name: 'Temperature-Locked Palette' });
	assert.equal(await palettes.getByRole('button').count(), 3);
	await palettes.getByRole('button', { name: 'Cool' }).click();
	assert.equal(await page.locator('html').getAttribute('data-palette'), 'cool');
	await dock.getByRole('link', { name: 'Patterns', exact: true }).click();
	await page.waitForURL('**/patterns');
	assert.equal(await dock.getByRole('link', { name: 'Patterns', exact: true }).getAttribute('aria-current'), 'page');
	assert.equal(await page.locator('html').getAttribute('data-palette'), 'cool');
}

try {
	for (const scenario of scenarios) {
		build(scenario.flags);
		const server = await preview({ root, server: { host: '127.0.0.1', port: 4336 } });
		try {
			for (const engine of [chromium, webkit]) {
				const browser = await engine.launch();
				try {
					const page = await browser.newPage({ reducedMotion: 'reduce' });
					const layoutExpectations = scenario.count > 3
						? [[1440, 2], [900, 2], [390, 1], [320, 1]]
						: [[1440, 1], [900, 1], [390, 1], [320, 1]];
					for (const [width, columns] of layoutExpectations) {
						await checkLayout(page, scenario, width, columns);
					}
					if (scenario.count === 24) {
						await checkBrowse(page);
						await page.setViewportSize({ width: 1440, height: 900 });
						const cover = page.locator('[data-resource-card="quintessence"] img');
						const metrics = await cover.evaluate((image) => {
							const box = image.getBoundingClientRect();
							const style = getComputedStyle(image);
							return { width: box.width, height: box.height, fit: style.objectFit, pos: style.objectPosition, loading: image.loading };
						});
						assert.ok(metrics.width >= 120, `cover width ${metrics.width}`);
						assert.ok(Math.abs(metrics.width / metrics.height - 1.6) < 0.05, `cover ratio ${metrics.width / metrics.height}`);
						assert.deepEqual([metrics.fit, metrics.pos, metrics.loading], ['cover', '50% 12%', 'eager']);
					} else {
						const coverless = page.locator('[data-resource-card="vocaloid"]');
						assert.equal(await coverless.locator('img').count(), 0);
						await coverless.getByRole('link').click();
						await page.getByRole('heading', { name: '发音辞典与音素对照' }).waitFor();
						assert.equal(await page.locator('[data-volume-card]').count(), 0);
						await checkOfflineReader(page);
						await checkPreviewControls(page);
						console.log(engine.name() + ': local EPUB reading passed');
					}
					console.log(`${engine.name()}: ${scenario.count} resources passed`);
				} finally {
					await browser.close();
				}
			}
			const browser = await chromium.launch();
			try {
				const page = await browser.newPage({ javaScriptEnabled: false });
				await page.goto(url, { waitUntil: 'domcontentloaded' });
				assert.equal(await page.locator(visible).count(), scenario.count);
				assert.equal(await page.locator('[data-compact-toolbar]').isVisible(), false);
			} finally {
				await browser.close();
			}
		} finally {
			await server.stop();
		}
	}
} finally {
	build();
}
