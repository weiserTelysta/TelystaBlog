import { publishedDisplay } from '../../src/editorial/data/siteDisplay';
import { SITE_SECTIONS } from '../../shared/contracts/siteDisplay';

import { expect, test } from '@playwright/test';
import { permalinkFor } from '../helpers/post-routes';
import type { LightboxEntry } from '../../src/editorial/features/lightbox/types';

const article = permalinkFor('/blog/reading/history/2026-11-3-拜占庭的赠礼/');
const shown=publishedDisplay.sections.map(id=>SITE_SECTIONS.find(item=>item.id===id)!);
async function verifyCurrent(menu:import('@playwright/test').Locator,id:'essays'|'resources') {
	const link=menu.locator('[data-nav-section="'+id+'"]');
	if(publishedDisplay.sections.includes(id)) await expect(link).toHaveAttribute('aria-current','page');
	else await expect(link).toHaveCount(0);
}
const sections = ['/prologue/', '/about/', '/essays/', '/series/', '/gallery/', '/library/', '/resources/', '/links/'];
const routes = [...sections, '/resources/quintessence/', '/resources/quintessence/1/', '/ebooks/', '/ebooks/read/', article];

test.beforeEach(async ({ context, baseURL }) => {
	const origin = new URL(baseURL!).origin;
	await context.route('**/*', (route) => {
		const url = new URL(route.request().url());
		if (url.origin !== origin) return route.abort();
		// The static preview omits the Worker. Test its authentication and persistence in the Worker suites.
		if (url.pathname.startsWith('/console/api/')) {
			return route.fulfill({ status: 503, json: { error: 'Offline production preview' } });
		}
		return route.continue();
	});
});

test('受邀入口使用正式书室，只有获得网关授权的书目才可浏览', async ({ page, baseURL }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const gateway = 'https://library-files.telysta.com';
	const headers = { 'access-control-allow-origin': new URL(baseURL!).origin, 'access-control-allow-credentials': 'true' };
	let authorized = false;
	let catalogRequests = 0;
	const invitedBook = {
		id: 'invited-fixture', title: '受邀书目样本', authors: ['样本作者'], access: 'protected',
		clcCode: 'I0', clcName: '文学理论',
		files: [{ format: 'EPUB', href: `${gateway}/books/fixture.epub`, bytes: 1024 }],
	};
	await page.route(`${gateway}/api/session`, (route) => route.fulfill({ headers, json: { authenticated: authorized } }));
	await page.route(`${gateway}/api/catalog`, (route) => {
		catalogRequests++;
		return route.fulfill({ headers, json: [invitedBook, { ...invitedBook, id: 'public-fixture', title: '公开书目样本', access: 'public' }] });
	});
	await page.goto('/library/');
	await expect(page.getByRole('link', { name: '受邀藏书入口' })).toHaveCount(0);
	await page.goto('/library/invited/');
	await expect(page).toHaveURL('/library/invited/');
	await expect(page.getByRole('heading', { name: '受邀藏书' })).toBeVisible();
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
	await expect(page.locator('[data-lib-access-status]')).toHaveText('请使用受邀账户登录。');
	await expect(page.getByRole('link', { name: /登录账户/ })).toHaveAttribute('href', '/console/');
	await expect(page.locator('[data-book-link]')).toHaveCount(0);
	expect(catalogRequests).toBe(0);

	authorized = true;
	await page.getByRole('button', { name: '重新检查' }).click();
	const search = page.getByRole('searchbox');
	await search.fill('样本作者');
	await expect(page.getByText('公开书目样本')).toHaveCount(0);
	const invitedCard = page.getByRole('link', { name: /受邀书目样本/ });
	await expect(invitedCard).toHaveAttribute('href', '/ebooks/invited-fixture/');
	await expect(page).toHaveURL('/library/invited/');

	authorized = false;
	await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'telysta.account.event' })));
	await expect(page.getByText('受邀书目样本')).toHaveCount(0);
	await expect(page.locator('[data-lib-access-status]')).toHaveText('请使用受邀账户登录。');
	await page.getByRole('link', { name: '返回公开藏书' }).click();
	await expect(page).toHaveURL('/library/');
});

for (const width of [390, 900, 1440]) {
	test('生产页面在 ' + width + 'px 保持对齐、元数据和可用链接', async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		const errors: string[] = [];
		const missingAssets: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		page.on('response', (response) => {
			const url = new URL(response.url());
			if (response.status() >= 400 && /^\/(?:_astro|brand|patterns)\//.test(url.pathname)) {
				missingAssets.push(url.pathname);
			}
		});
		const homeResponse = await page.goto('/');
		expect(homeResponse?.status(), '/').toBe(200);
		await expect(page).toHaveTitle(/^Telysta — Vademecum Telystae/);
		await expect(page.locator('link[rel="canonical"]'), '/').toHaveAttribute('href', 'https://telysta.com/');
		await expect(page.locator('meta[name="robots"]'), '/').toHaveCount(0);
		await expect(page.locator('link[rel="icon"]'), '/').toHaveCount(6);
		await expect(page.locator('link[rel="icon"][type="image/svg+xml"]'), '/').toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
		await expect(page.locator('link[rel="icon"][type="image/png"][sizes="32x32"]'), '/').toHaveAttribute('href', '/brand/Telysta-Camellia-32.png?v=telysta-camellia-3-7');
		await expect(page.locator('link[rel="icon"][href*="/favicons/"]'), '/').toHaveCount(0);
		await expect(page.locator('link[rel="apple-touch-icon"]'), '/').toHaveAttribute('href', '/apple-touch-icon.png?v=telysta-camellia-3-7');
		expect(await page.evaluate(() => document.documentElement.scrollWidth), '/').toBeLessThanOrEqual(width);
		for (const route of routes) {
			const response = await page.goto(route);
			expect(response?.status(), route).toBe(200);
			const canonicalPath = route === '/ebooks/' ? '/library/' : route;
			await expect(page.locator('link[rel="canonical"]'), route).toHaveAttribute('href', 'https://telysta.com' + canonicalPath);
			const html = await response!.text();
			expect(html, route).toContain('href="/brand/favicon.svg?v=telysta-camellia-3-7"');
			expect(html, route).not.toContain('telysta:tab-avatar');
			await expect(page.locator('link[rel="icon"][type="image/svg+xml"]'), route).toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
			await expect(page.locator('link[rel="icon"][type="image/png"][sizes="16x16"]'), route).toHaveAttribute('href', '/brand/Telysta-Camellia-16.png?v=telysta-camellia-3-7');
			await expect(page.locator('link[rel="icon"][type="image/png"][sizes="32x32"]'), route).toHaveAttribute('href', '/brand/Telysta-Camellia-32.png?v=telysta-camellia-3-7');
			await expect(page.locator('link[rel="icon"][type="image/png"][sizes="48x48"]'), route).toHaveAttribute('href', '/brand/Telysta-Camellia-48.png?v=telysta-camellia-3-7');
			await expect(page.locator('link[rel="icon"][type="image/png"][sizes="64x64"]'), route).toHaveAttribute('href', '/brand/Telysta-Camellia-64.png?v=telysta-camellia-3-7');
			await expect(page.locator('link[rel="icon"][href*="/favicons/"]'), route).toHaveCount(0);
			await expect(page.locator('link[rel="icon"][href*="favicon-192x192"]'), route).toHaveCount(0);
			await expect(page.locator('link[rel="apple-touch-icon"]'), route).toHaveAttribute('href', '/apple-touch-icon.png?v=telysta-camellia-3-7');
			await expect(page.locator('[data-lab-dock]')).toHaveCount(0);
			expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(width);
		}
		expect(errors).toEqual([]);
		expect(missingAssets).toEqual([]);
	});
}

test('首页六幕舞台直通序章与各栏目，侧栏和移动抽屉品牌标返回首页', async ({ page }) => {
	for (const width of [1440, 390]) {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('/');
		await expect(page).toHaveTitle(/^Telysta — Vademecum Telystae/);
		await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
		await expect(page.locator('body')).not.toContainText('夜廊');
		await expect(page.locator('html')).toHaveAttribute('data-sky', 'candle');
		await expect(page.locator('html')).toHaveAttribute('data-silhouettes', 'shown');
		await expect(page.locator('.person .figure')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
		await expect(page.getByText(/今夕何夕/)).toBeVisible();
		await expect(page.getByRole('link', { name: '进入序章' })).toHaveAttribute('href', '/prologue/');
		await page.getByRole('button', { name: '打开章节目录' }).click();
		await page.getByRole('button', { name: '切换至画廊' }).click();
		await expect(page.locator('.mountain-city')).toHaveCount(1);
		await expect(page.getByRole('link', { name: '进入画廊' })).toHaveAttribute('href', '/gallery/');
		await page.getByRole('link', { name: 'Telysta 序章' }).click();
		await expect(page).toHaveURL(/\/prologue\/$/);
		await expect(page.locator('html')).toHaveAttribute('data-brand-entry', 'visible');
		await expect(page.locator('.telysta-lockup, .brand-mark__b-art, .brand-mark__c-mark')).toHaveCount(0);
		if (width >= 1440) {
			const backHome = page.getByRole('complementary', { name: 'Primary navigation' }).getByRole('link', { name: 'Telysta 首页' });
			await expect(backHome).toHaveAttribute('data-astro-prefetch', 'false');
			await backHome.click();
		} else {
			await page.getByRole('button', { name: '打开站点导航' }).click();
			const backHome = page.locator('[data-mobile-drawer]').getByRole('link', { name: 'Telysta 首页' });
			await expect(backHome).toHaveAttribute('data-astro-prefetch', 'false');
			await backHome.click();
		}
		await expect(page).toHaveURL('/');
	}
});

test('桌面侧栏初次访问默认收起，并在各屏宽保存选择', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/resources/');
	const sidebar = page.getByRole('complementary', { name: 'Primary navigation' });
	const toggle = sidebar.getByRole('button', { name: '展开或收起站点导航（快捷键 [）', exact: true });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(sidebar.getByRole('link', { name: 'Telysta 首页' })).toHaveAttribute('href', '/');
	await expect(sidebar.locator('.brand-mark__mini')).toHaveText('T');
	await expect(sidebar.locator('.brand-mark__mini')).toHaveCSS('opacity', '1');
	const compactLinks = sidebar.getByRole('navigation', { name: 'Main sections' });
	await expect(compactLinks.locator('.nav-link__short')).toHaveText(shown.map(item=>item.shortCode));
	await expect(compactLinks.locator('.nav-link__full')).toHaveText(shown.map(item=>publishedDisplay.labels?.[item.id]??item.label));
	for (const abbreviation of await compactLinks.locator('.nav-link__short').all()) {
		await expect(abbreviation).toBeVisible();
		await expect(abbreviation).toHaveCSS('opacity', '1');
		await expect(abbreviation).toHaveCSS('font-family', /MonteCarlo/);
	}
	await verifyCurrent(compactLinks,'resources');
	const utilityLinks = sidebar.getByRole('navigation', { name: 'Utility links' });
	await expect(utilityLinks.getByRole('link')).toHaveCount(2);
	await expect(utilityLinks.locator('.nav-link__short--secondary svg.nav-link__icon')).toHaveCount(2);
	await expect(utilityLinks.getByRole('link', { name: 'RSS' })).toHaveCount(0);
	await expect(page.locator('head link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute('href', '/rss.xml');
	await expect(utilityLinks.getByRole('link', { name: 'About' })).toBeVisible();
	await expect(utilityLinks.getByRole('link', { name: 'Console' })).toBeVisible();
	await expect(utilityLinks.getByRole('link', { name: 'About' })).toHaveCSS('pointer-events', 'auto');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(sidebar.locator('.brand-mark__full')).toHaveCSS('opacity', '1');
	await expect(sidebar.locator('.site-identity__mark')).toHaveCSS('font-family', /MonteCarlo/);
	await verifyCurrent(sidebar,'resources');
	await expect(sidebar.getByRole('link', { name: 'About' })).toBeVisible();
	await page.reload();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');

	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.keyboard.press('[');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.reload();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	if(publishedDisplay.sections.includes('essays')) await compactLinks.locator('[data-nav-section="essays"]').click();
	else await page.goto('/essays/');
	await expect(page).toHaveURL(/\/essays\/?$/);
	await verifyCurrent(compactLinks,'essays');
	await page.goto('/series/');
	await verifyCurrent(compactLinks,'essays');
});

test('序章侧栏每次进入时收起，并保留其他栏目的开合偏好', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	const sidebar = page.getByRole('complementary', { name: 'Primary navigation' });
	const toggle = sidebar.locator('[data-sidebar-toggle]');
	const prologueLink = sidebar.locator('[data-nav-section="prologue"]');
	await page.goto('/resources/');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.setViewportSize({ width: 1280, height: 900 });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await prologueLink.click();
	await expect(page).toHaveURL('/prologue/');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');

	await expect(toggle).toBeEnabled();
	await toggle.press('Enter');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.reload();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.evaluate(() => {
		window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
		window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
	});
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	if(publishedDisplay.sections.includes('resources')) await sidebar.locator('[data-nav-section="resources"]').click();
	else await page.goto('/resources/');
	await expect(page).toHaveURL(/\/resources\/?$/);
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.goBack();
	await expect(page).toHaveURL('/prologue/');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('新标签统一使用 Camellia 素材图标，不再随机抽选旧角色头像', async ({ page, context }) => {
	const legacyRequests: string[] = [];
	page.on('request', request => { if (/\/favicons\//.test(new URL(request.url()).pathname)) legacyRequests.push(request.url()); });
	const second = await context.newPage();
	await page.goto('/prologue/');
	await second.goto('/prologue/');
	for (const tab of [page, second]) {
		await expect(tab.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
		await expect(tab.locator('link[rel="icon"][type="image/png"][sizes="32x32"]')).toHaveAttribute('href', '/brand/Telysta-Camellia-32.png?v=telysta-camellia-3-7');
		await expect(tab.locator('link[rel="icon"][href*="/favicons/"]')).toHaveCount(0);
		await expect(tab.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png?v=telysta-camellia-3-7');
	}
	await page.reload();
	await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
	await page.goto('/resources/');
	await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
	await page.goBack();
	await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
	expect(legacyRequests).toEqual([]);
});

test('旧角色 favicon 不可用也不影响新的标签页与收藏图标', async ({ page }) => {
	await page.route('**/favicons/*-48.png', route => route.abort());
	const legacyRequests: string[] = [];
	page.on('request', request => { if (/\/favicons\//.test(new URL(request.url()).pathname)) legacyRequests.push(request.url()); });
	await page.goto('/prologue/');
	await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/brand/favicon.svg?v=telysta-camellia-3-7');
	await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png?v=telysta-camellia-3-7');
	expect(legacyRequests).toEqual([]);
});

test('Camellia 标签页图标与正式人物收藏图标均可访问', async ({ request }) => {
	for (const path of [
		'/brand/favicon.ico?v=telysta-camellia-3-7',
		'/brand/favicon.svg?v=telysta-camellia-3-7',
		'/brand/Telysta-Camellia-16.png?v=telysta-camellia-3-7',
		'/brand/Telysta-Camellia-32.png?v=telysta-camellia-3-7',
		'/brand/Telysta-Camellia-48.png?v=telysta-camellia-3-7',
		'/brand/Telysta-Camellia-64.png?v=telysta-camellia-3-7',
		'/apple-touch-icon.png?v=telysta-camellia-3-7',
		'/favicon-192x192.png?v=telysta-camellia-3-7',
	]) {
		const response = await request.get(path);
		expect(response.status(), path).toBe(200);
		expect((await response.body()).byteLength, path).toBeGreaterThan(0);
	}
});

test('序章和列表的桌面导航覆盖展开，版心和当前栏目纹样保持一致', async ({ page }) => {
	await page.setViewportSize({ width: 1324, height: 900 });
	for (const path of ['/prologue/', '/series/', '/library/', '/resources/']) {
		await page.goto(path);
		await page.evaluate(() => document.fonts.ready);
		const nav = page.getByRole('complementary', { name: 'Primary navigation' });
		const toggle = nav.getByRole('button', { name: '展开或收起站点导航（快捷键 [）', exact: true });
		const canvasRect = () => page.locator('#lab-main').evaluate(element => {
			const { x, width } = element.getBoundingClientRect();
			return { x, width, padding: getComputedStyle(element).paddingInline };
		});
		const closed = await canvasRect();
		await toggle.press('Enter');
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(await canvasRect(), path).toEqual(closed);
		const pattern = await nav.evaluate(element => {
			const tile = getComputedStyle(element, '::after');
			const backdrop = getComputedStyle(document.querySelector('[data-pat-layer][data-active="1"]')!, '::after');
			return { tile: tile.maskImage, page: backdrop.maskImage, sameSize: tile.maskSize === backdrop.maskSize, opacity: Number(tile.opacity) };
		});
		expect(pattern.tile).toContain('/patterns/rococo-');
		expect(pattern.tile).toBe(pattern.page);
		expect(pattern.sameSize).toBe(true);
		expect(pattern.opacity).toBeGreaterThan(0.2);
		await nav.getByRole('link', { name: 'About' }).focus();
		await page.keyboard.press('Escape');
		await expect(toggle).toBeFocused();
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(await canvasRect(), path).toEqual(closed);
	}
});

test('移动端点击左上文字标打开导航，不显示 Menu 按钮，并支持 Escape 关闭', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 900 });
	await page.goto('/resources/');
	const menu = page.getByRole('button', { name: '打开站点导航' });
	await expect(menu).toBeVisible();
	await expect(menu.locator('.site-identity__mark')).toHaveText('Telysta');
	await expect(page.locator('.mobile-header')).not.toContainText('Menu');
	await menu.focus();
	await page.keyboard.press('Enter');
	const dialog = page.locator('[data-mobile-drawer]');
	await expect(dialog).toHaveJSProperty('open', true);
	const activePattern = await page.locator('[data-pat-layer][data-active="1"]').evaluate(node => getComputedStyle(node, '::after').maskImage);
	expect(activePattern).toContain('/patterns/rococo-');
	expect(await dialog.evaluate(node => getComputedStyle(node, '::after').maskImage)).toBe(activePattern);
	await verifyCurrent(dialog,'resources');
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveJSProperty('open', false);
	await expect(menu).toBeFocused();
	await expect(page.locator('[data-resource-card]')).toHaveCount(1);
});

test('文章和档案的阅读与目录保留正式地址', async ({ page }) => {
	await page.goto(article);
	await page.locator('[data-article-toc-disclosure] summary:visible').click();
	await page.locator('[data-toc-link="伊斯兰崛起"]:visible').click();
	await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe('#伊斯兰崛起');
	await expect(page.locator('[data-telysta-post]')).toHaveAttribute('data-telysta-post', /WEISER[0-9a-f]{12}/);
	await page.goto('/resources/');
	await page.getByRole('link', { name: '元素法典', exact: true }).click();
	await expect(page).toHaveURL('/resources/quintessence/');
	await expect(page.getByRole('heading', { name: '背景与保存说明' })).toBeVisible();
	const volumes = page.getByRole('navigation', { name: '卷目', exact: true });
	await expect(volumes.getByRole('link')).toHaveText(['元素法典', '第一卷', '第一点五卷', '第二卷', '第二点五卷']);
	await expect(volumes.getByRole('link', { name: '元素法典' })).toHaveAttribute('aria-current', 'page');
	await expect(page.locator('[data-volume-card]')).toHaveCount(4);
	await volumes.getByRole('link', { name: '第一卷', exact: true }).press('Enter');
	await expect(page).toHaveURL(/\/resources\/quintessence\/1\/$/);
	await expect(page.getByRole('heading', { name: '第一卷' })).toBeVisible();
	await expect(page.getByRole('link', { name: '下载原件（DOCX）' })).toHaveAttribute('href', /quintessence-1\.docx$/);
	const firstVolume = volumes.getByRole('link', { name: '第一卷', exact: true });
	await expect(firstVolume).toHaveAttribute('aria-current', 'page');
	await expect(firstVolume).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await expect(volumes.locator('[data-article-toc-disclosure]')).toHaveCount(0);
	await volumes.getByRole('link', { name: '第二卷', exact: true }).click();
	await page.locator('[data-article-toc-disclosure] > summary').click();
	await page.getByRole('navigation', { name: '本页章节' }).getByRole('link', { name: /物象专章$/ }).click();
	await expect(page).toHaveURL(/\/2\/#p0383$/);
	await expect(page.locator('#p0383')).toBeInViewport();
	await volumes.getByRole('link', { name: '元素法典' }).click();
	await expect(page.getByRole('heading', { name: '背景与保存说明' })).toBeVisible();
});

test('档案索引和四个正式卷页只有核定的读本入口', async ({ request }) => {
	for (const volume of ['', '1/', '1-5/', '2/', '2-5/']) {
		const response = await request.get(`/resources/quintessence/${volume}`);
		expect(response.ok()).toBeTruthy();
		const html = await response.text();
		expect(html).not.toMatch(/href="https:\/\/(?:note\.com\/sa1p|github\.com\/aka7774)/i);
		expect(html).toContain('20221120');
	}
});

test('桌面文章的侧栏以覆盖层展开，版心和键盘焦点保持稳定', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(article);
	await page.evaluate(() => document.fonts.ready);
	const toggle = page.getByRole('button', { name: '展开或收起站点导航（快捷键 [）', exact: true });
	const prose = page.locator('.article-page__inner .prose');
	const nav = page.getByRole('navigation', { name: 'Main sections' });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	const before = await prose.boundingBox();
	expect(before!.x + before!.width / 2).toBeCloseTo(720, 0);
	await toggle.press('Enter');
	await expect(nav).toBeVisible();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	expect(await prose.boundingBox()).toEqual(before);
	await nav.getByRole('link').first().focus();
	await page.keyboard.press('Escape');
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	expect(await prose.boundingBox()).toEqual(before);
});

test('旧画廊查询链接和正式静态 API 继续可用', async ({ page, request }) => {
	await page.goto('/resources/?type=illustration#works');
	await expect(page).toHaveURL(/\/gallery\/\?type=illustration#works$/);
	for (const route of ['/system/', '/patterns/', '/library/read/']) {
		expect((await request.get(route)).status(), route).toBe(404);
	}
	const response = await request.get('/api/library-catalog.json');
	expect(response.ok()).toBeTruthy();
	const catalog = await response.json();
	expect(catalog.books).toHaveLength(catalog.publicBooks);
	expect(catalog.totalBooks).toBe(catalog.publicBooks + catalog.protectedBooks);
	expect(catalog.books[0]).toMatchObject({ id: expect.stringMatching(/^WEISER[0-9a-f]{12}$/), ac: 'public' });
	expect((await request.get('/ebooks/' + catalog.books[0].id + '/')).status()).toBe(200);
	const bulletin = await request.get('/api/site-bulletin.json');
	expect(bulletin.ok()).toBeTruthy();
	expect((await bulletin.json()).items).not.toHaveLength(0);
});

test('Series 目录不展示分类筛选，详情及文章链接使用同一目录', async ({ page }) => {
	await page.goto('/series/');
	const rows = page.locator('[data-series-row]');
	const all = await rows.count();
	expect(all).toBeGreaterThan(1);
	await expect(page.locator('[data-series-drawer]')).toHaveCount(0);
	await expect(page.locator('[data-essay-drawer]')).toBeHidden();
	await rows.first().getByRole('link').click();
	await expect(page).toHaveURL(/\/series\/[^/]+\/?$/);
	await expect(page.locator('.series-detail a[href^="/blog/WEISER"]').first()).toBeVisible();
});

test('Library 搜索点击卡片直接进入单开书籍页，返回保留页码与检索状态', async ({ page }) => {
	await page.goto('/library/');
	const search = page.getByRole('searchbox', { name: '搜索书名、作者或出版社' });
	await search.fill('西方哲学史');
	const book = page.locator('[data-lib-list] a.book-card').filter({ hasText: '西方哲学史' }).first();
	await expect(book).toBeVisible();
	const href = await book.getAttribute('href');
	expect(href).toMatch(/^\/ebooks\/WEISER[a-f0-9]{12}\/$/);
	await book.click();
	await expect(page).toHaveURL(href!);
	await expect(page.locator('h1')).toContainText('西方哲学史');
	await expect(page.locator('.ebook-reading-links a').first()).toBeVisible();
	await expect(page.locator('#discussion')).toBeVisible();
});

test('Library 书目请求失败后可恢复全部，保留原生单开页卡片链接', async ({ page }) => {
	await page.goto('/library/');
	await page.route('**/api/library-catalog.json', (route) => route.fulfill({ status: 503 }), { times: 1 });
	await page.getByRole('searchbox', { name: '搜索书名、作者或出版社' }).fill('西方哲学史');
	await expect(page.getByRole('status').filter({ hasText: '暂时无法读取书目' })).toBeVisible();
	await page.getByRole('button', { name: '恢复全部' }).click();
	await expect(page.locator('[data-lib-list] a.book-card')).toHaveCount(20);
	await expect(page.getByRole('status').filter({ hasText: '暂时无法读取书目' })).toHaveCount(0);
	await expect(page.locator('[data-lib-list] a.book-card').first()).toHaveAttribute('href', /^\/ebooks\/WEISER[a-f0-9]{12}\/$/);
});

test('Library 页码随刷新、进入单开页后返回恢复，并兼容旧 ?book= 跳转', async ({ page }) => {
	await page.goto('/library/?page=2');
	const info = page.locator('[data-page-info]');
	const cards = page.locator('[data-lib-list] a.book-card');
	await expect(info).toHaveText(/^2 \/ /);
	const book = await cards.first().getAttribute('data-book-link');
	if (!book) throw new Error('Expected a book on the second page');
	await cards.first().click();
	await expect(page).toHaveURL(`/ebooks/${book}/`);
	await page.goBack();
	await expect(page).toHaveURL(/\/library\/\?page=2$/);
	await expect(info).toHaveText(/^2 \/ /);
	await page.goto(`/library/?book=${book}`);
	await expect(page).toHaveURL(`/ebooks/${book}/`);
});

test('Library 修正越界页码并允许按当前选择重试', async ({ page }) => {
	await page.route('**/api/library-catalog.json', (route) => route.fulfill({ status: 503 }), { times: 1 });
	await page.goto('/library/?q=西方哲学史&page=9999');
	await expect(page.getByRole('status').filter({ hasText: '暂时无法读取书目' })).toBeVisible();
	await page.getByRole('button', { name: '重试', exact: true }).click();
	await expect(page.locator('[data-lib-list] a.book-card').first()).toContainText('西方哲学史');
	await expect(page).not.toHaveURL(/page=/);
	await expect(page.getByRole('searchbox')).toHaveValue('西方哲学史');
});

test('Library 书目结构错误显示可恢复的错误状态', async ({ page }) => {
	await page.route('**/api/library-catalog.json', (route) => route.fulfill({
		json: { books: [{ id: 'malformed-fixture', a: null }] },
	}), { times: 1 });
	await page.goto('/library/?q=西方哲学史');
	await expect(page.getByRole('status').filter({ hasText: '暂时无法读取书目' })).toBeVisible();
	await page.getByRole('button', { name: '重试', exact: true }).click();
	await expect(page.locator('[data-lib-list] a.book-card').first()).toContainText('西方哲学史');
	await expect(page.getByRole('button', { name: '重试', exact: true })).not.toBeVisible();
});

test('Library 快速翻页采用最后状态并保持卡片单开页链接一致', async ({ page }) => {
	await page.goto('/library/');
	const cards = page.locator('[data-lib-list] a.book-card');
	await page.locator('[data-page-next]').evaluate(node => {
		(node as HTMLButtonElement).click();
		(node as HTMLButtonElement).click();
	});
	await expect(page.locator('[data-page-info]')).toHaveText(/^3 \/ /);
	await expect(page).toHaveURL(/page=3$/);
	const secondId = await cards.nth(1).getAttribute('data-book-link');
	await expect(cards.nth(1)).toHaveAttribute('href', `/ebooks/${secondId}/`);
});

test('禁用 JavaScript 后首页、序章、书室、书籍单开页与文章页核心内容及主链接仍可访问', async ({ browser, baseURL }) => {
	const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
	const page = await context.newPage();
	try {
		await page.goto(`${baseURL}/`);
		await expect(page.locator('.stage-noscript a[href="/prologue/"]')).toBeVisible();
		await expect(page.locator('.stage-noscript a[href="/library/"]')).toBeVisible();

		await page.goto(`${baseURL}/prologue/`);
		await expect(page.locator('.daily-book').first()).toHaveAttribute('href', /^\/ebooks\/WEISER[a-f0-9]{12}\/$/);

		await page.goto(`${baseURL}/library/`);
		await expect(page.locator('[data-lib-list] a.book-card')).toHaveCount(20);
		await expect(page.locator('[data-lib-list] a.book-card').first()).toHaveAttribute('href', /^\/ebooks\/WEISER[a-f0-9]{12}\/$/);
		await expect(page.locator('.lib-noscript-nav a[href="/ebooks/clc/A/"]')).toBeVisible();
		await expect(page.locator('.lib-noscript-nav a[href="/ebooks/page/2/"]')).toBeVisible();

		const firstBookHref = await page.locator('[data-lib-list] a.book-card').first().getAttribute('href');
		await page.goto(`${baseURL}${firstBookHref}`);
		await expect(page.locator('h1')).toBeVisible();
		await expect(page.locator('.ebook-formats a').first()).toBeVisible();

		await page.goto(`${baseURL}/blog/WEISER190b0e73295e/`);
		await expect(page.locator('article h1')).toBeVisible();
	} finally {
		await context.close();
	}
});

test('Gallery 保留筛选、放大、关闭和键盘焦点', async ({ page }) => {
	await page.goto('/gallery/');
	const filter = page.getByRole('button', { name: '图片', exact: true });
	await filter.click();
	await expect(filter).toHaveAttribute('aria-pressed', 'true');
	await expect(page.locator('[data-gallery-item][data-type="illustration"]:visible')).toHaveCount(0);
	const image = page.locator('[data-gallery-item][data-type="image"]:visible [data-open-lightbox]').first();
	const pixelArt = page.locator('[data-open-lightbox="minecraft_red"]');
	await expect(pixelArt.locator('img')).toHaveClass(/\bis-pixel\b/);
	await expect(pixelArt.locator('img')).not.toHaveAttribute('srcset');
	await image.focus();
	await image.press('Enter');
	const dialog = page.locator('.pswp--open');
	await expect(dialog).toBeVisible();
	await expect(dialog.locator('a[download]').first()).toBeVisible();
	await page.keyboard.press('Shift+Tab');
	await expect(dialog.locator(':focus')).toHaveCount(1);
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(image).toBeFocused();
	await image.press('Enter');
	await expect(dialog).toHaveCount(1);
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(image).toBeFocused();
	expect(await page.locator('body').evaluate((body) => body.style.overflow)).not.toBe('hidden');
});

for (const [width, scale] of [[390, 2], [768, 1], [1440, 1]] as const) {
	test.describe(`Gallery 缩略图选型 · ${width}px`, () => {
		test.use({ viewport: { width, height: 844 }, deviceScaleFactor: scale });

		test('实际加载与画框匹配的图片，并为首图设置优先级', async ({ page }) => {
			await page.goto('/gallery/');
			const priority = page.locator('[data-gallery-item] img[fetchpriority="high"]');
			await expect(priority).toHaveCount(1);
			await expect(priority).toHaveAttribute('loading', 'eager');
			await expect.poll(() => priority.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
			const selected = await priority.evaluate((img: HTMLImageElement) => {
				const sources = [img, ...img.parentElement!.querySelectorAll('source')];
				const widths = sources.flatMap(source => source.srcset.split(',').map(candidate => {
					const [url, width] = candidate.trim().split(/\s+/);
					return { url: new URL(url, img.baseURI).href, width: Number.parseInt(width, 10) };
				}));
				return {
					asset: widths.find(candidate => candidate.url === img.currentSrc)?.width,
					frame: img.getBoundingClientRect().width,
					maximum: Math.max(...widths.map(candidate => candidate.width)),
				};
			});
			expect(selected.asset).toBeGreaterThanOrEqual(Math.min(selected.maximum, selected.frame * (scale === 2 ? 1.5 : 1)) - 1);
			expect(selected.asset).toBeLessThanOrEqual(selected.frame * scale * 1.35);
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
		});
	});
}

for (const length of [undefined, 7]) {
	test(`正式 Gallery 保留${length ? '七张' : '真实'}组图的顺序、下载和焦点`, async ({ page }) => {
		const id = 'telysta_freestyle';
		if (length) {
			await page.route('**/gallery/', async (route) => {
				const response = await route.fetch();
				const body = (await response.text()).replace(/(<script id="gallery-payload"[^>]*>)([\s\S]*?)(<\/script>)/, (_, open, json, close) => {
					const entries: LightboxEntry[] = JSON.parse(json);
					const entry = entries.find((item) => item.id === id)!;
					const plates = entry.plates;
					entry.plates = Array.from({ length }, (_, index) => {
						const plate = plates[index % plates.length];
						return { ...plate, originalHref: `${plate.originalHref}?test-plate=${index + 1}` };
					});
					return open + JSON.stringify(entries) + close;
				});
				await route.fulfill({ response, body });
			});
		}
		await page.goto('/gallery/');
		const entries: LightboxEntry[] = JSON.parse((await page.locator('#gallery-payload').textContent())!);
		const entry = entries.find((item) => item.id === id)!;
		expect(entry.plates.length).toBeGreaterThan(1);
		if (length) expect(entry.plates).toHaveLength(length);
		const trigger = page.locator(`[data-open-lightbox="${id}"]`);
		await expect(trigger).toHaveAttribute('href', entry.plates[0].src);
		const body = page.locator('body');
		const initialOverflow = await body.evaluate((element) => element.style.overflow);
		const highResolution = page.waitForRequest(entry.plates[0].src);
		await trigger.press('Enter');
		const dialog = page.locator('.pswp--open');
		await expect(dialog).toHaveAttribute('role', 'dialog');
		await highResolution;
		await expect(body).toHaveCSS('overflow', 'hidden');
		const caption = dialog.locator('.pswp__custom-caption');
		const download = dialog.locator('a[download]');
		for (const [index, plate] of entry.plates.entries()) {
			await expect(caption).toHaveText(`${entry.title} · ${index + 1} / ${entry.plates.length}`);
			await expect(download).toHaveAttribute('href', plate.originalHref);
			await expect(download).toHaveAccessibleName(new RegExp(plate.originalFormat));
			if (index + 1 < entry.plates.length) await page.keyboard.press('ArrowRight');
		}
		await page.keyboard.press('ArrowRight');
		await expect(caption).toHaveText(`${entry.title} · ${entry.plates.length} / ${entry.plates.length}`);
		await page.keyboard.press('ArrowLeft');
		await expect(caption).toHaveText(`${entry.title} · ${entry.plates.length - 1} / ${entry.plates.length}`);
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(trigger).toBeFocused();
		expect(await body.evaluate((element) => element.style.overflow)).toBe(initialOverflow);
	});
}

test.describe('无 JavaScript 的正式阅读与导航', () => {
	test.use({ javaScriptEnabled: false });

	test('Gallery 缩略图仍可直接打开原比例预览', async ({ page }) => {
		await page.setViewportSize({ width: 900, height: 900 });
		await page.goto('/gallery/');
		const entries: LightboxEntry[] = JSON.parse((await page.locator('#gallery-payload').textContent())!);
		const image = page.locator('[data-open-lightbox]').filter({ has: page.locator('picture') }).first();
		const id = await image.getAttribute('data-open-lightbox');
		const entry = entries.find(item => item.id === id)!;
		await expect(image).toHaveRole('link');
		await expect(image).toHaveAccessibleName(`放大查看《${entry.title}》`);
		await expect(image).toHaveAttribute('href', entry.plates[0].src);
		const thumbnail = image.locator('img');
		await expect(image.locator('picture source')).toHaveAttribute('type', 'image/avif');
		await expect(thumbnail).toHaveAttribute('src', /^\/_astro\/.*\.webp$/);
		await expect(thumbnail).toHaveAttribute('srcset', /360w,.*540w/);
		await expect.poll(() => thumbnail.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
		const offset = await image.evaluate((link) => {
			const box = link.getBoundingClientRect();
			const thumbnail = link.querySelector('img')!.getBoundingClientRect();
			return Math.abs((box.top + box.bottom) - (thumbnail.top + thumbnail.bottom));
		});
		expect(offset).toBeLessThanOrEqual(2);
	});

	test('桌面关闭 JavaScript 后首页提供静态栏目目录，序章侧栏仍收起并可访问辅助链接', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');
		const stageNav = page.getByRole('navigation', { name: '站点目录' });
		await expect(stageNav).toBeVisible();
		await expect(stageNav).not.toContainText('夜廊');
		await stageNav.getByRole('link', { name: /序章/ }).click();
		await expect(page).toHaveURL('/prologue/');
		await expect(page.locator('html')).toHaveAttribute('data-sidebar', 'collapsed');
		await expect(page.locator('[data-sidebar-toggle]')).toBeDisabled();
		const fallback = page.locator('[data-mobile-navigation-fallback]');
		await fallback.locator('summary').press('Enter');
		await fallback.getByRole('link', { name: 'About' }).press('Enter');
		await expect(page).toHaveURL('/about/');
		await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://telysta.com/about/');
	});

	test('桌面档案的站点导航与卷目可原生键盘操作', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/resources/quintessence/');
		const fallback = page.locator('[data-mobile-navigation-fallback]');
		const logo = fallback.locator('summary');
		await logo.press('Enter');
		await expect(fallback.locator('[data-nav-section]').first()).toBeVisible();
		await logo.press('Enter');
		const volumes = page.getByRole('navigation', { name: '卷目', exact: true });
		await volumes.getByRole('link', { name: '第二卷', exact: true }).press('Enter');
		const outline = page.locator('[data-article-toc-disclosure]');
		await outline.locator(':scope > summary').press('Enter');
		await outline.getByRole('link', { name: /物象专章$/ }).press('Enter');
		await expect(page).toHaveURL(/\/2\/#p0383$/);
	});

	for (const width of [390, 900, 1440]) {
		test('文章目录用原生键盘和锚点导航 · ' + width + 'px', async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(article);
			const drawer = page.locator('[data-article-toc-disclosure]:visible');
			const toggle = drawer.locator('summary');
			const target = drawer.locator('[data-toc-link="伊斯兰崛起"]');
			await expect(toggle).toBeVisible();
			await expect(drawer).toHaveJSProperty('open', false);
			await toggle.focus();
			await page.keyboard.press('Enter');
			await expect(drawer).toHaveJSProperty('open', true);
			await expect(target).toBeVisible();
			await target.focus();
			await page.keyboard.press('Enter');
			await expect.poll(() => decodeURIComponent(new URL(page.url()).hash)).toBe('#伊斯兰崛起');
			await expect(page.locator('[id="伊斯兰崛起"]')).toBeInViewport();
		});
	}

	for (const width of [320, 390, 900]) {
		test('移动端 Logo 提供原生导航 · ' + width + 'px', async ({ page }) => {
			await page.setViewportSize({ width, height: 740 });
			await page.goto('/resources/');
			await expect(page.getByRole('button', { name: '打开站点导航' })).toHaveCount(0);
			const fallback = page.locator('[data-mobile-navigation-fallback]');
			const logo = fallback.locator('summary');
			const target=shown.find(item=>item.id==='gallery')??shown[0];
			const gallery=fallback.locator('[data-nav-section="'+target.id+'"]');
			await expect(logo).toBeVisible();
			await expect(logo.locator('.site-identity__mark')).toHaveText('Telysta');
			await expect(gallery).not.toBeVisible();
			await logo.focus();
			await page.keyboard.press('Enter');
			await expect(fallback).toHaveJSProperty('open', true);
			await verifyCurrent(fallback,'resources');
			await expect(fallback.getByRole('link', { name: 'About', exact: true })).toBeVisible();
			await page.keyboard.press('Enter');
			await expect(fallback).toHaveJSProperty('open', false);
			await expect(logo).toBeFocused();
			await page.keyboard.press('Space');
			await gallery.focus();
			await page.keyboard.press('Enter');
			await expect(page).toHaveURL(target.href);
		});
	}
});

for (const width of [390, 1440]) {
	test('正式文章目录开合稳定、无平移与残留滚动锁 · ' + width + 'px', async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.goto(article);
		const drawer = page.locator('[data-article-toc-disclosure]:visible');
		const toggle = drawer.locator('summary');
		const panel = drawer.locator('[data-article-toc-panel]');
		await toggle.focus();
		await page.keyboard.press('Enter');
		await expect(drawer).toHaveAttribute('data-toc-state', 'open');
		await expect(panel).toHaveCSS('opacity', '1');
		const position = await panel.boundingBox();
		expect(position).not.toBeNull();
		await page.keyboard.press('Escape');
		await expect(drawer).toHaveAttribute('data-toc-state', 'closed');
		await expect(panel).toHaveCSS('opacity', '0');
		await expect(toggle).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(drawer).toHaveAttribute('data-toc-state', 'open');
		await expect(panel).toHaveCSS('opacity', '1');
		await expect(panel).toHaveCSS('transform', 'none');
		const reopened = await panel.boundingBox();
		expect(reopened!.x).toBeCloseTo(position!.x, 0);
		expect(reopened!.y).toBeCloseTo(position!.y, 0);
		await page.keyboard.press('Escape');
		await expect(panel).toHaveJSProperty('inert', true);
		await expect(page.locator('html')).not.toHaveClass(/is-page-scroll-locked|is-article-toc-overlay-open/);
		await page.locator('h1').evaluate(() => window.scrollTo(0, 300));
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
	});
}

test('R2 连续丝绸提花不出现矩形底块覆盖（序章更新、系列列表、文章引用）', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/prologue/');
	const updateLink = page.locator('.bulletin-queue__link').first();
	if (publishedDisplay.autoFill || publishedDisplay.announcements.length) {
		await updateLink.hover();
		await expect(updateLink).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	} else await expect(page.locator('.prologue-updates__feed')).toBeHidden();

	await page.goto('/series/byzantine-civilization/');
	const chapter = page.locator('.chapter-list a').first();
	await chapter.hover();
	await expect(chapter).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

	await page.goto(article);
	const quote = page.locator('.prose blockquote').first();
	if ((await quote.count()) > 0) {
		await expect(quote).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	}
});

test('R5.A 书室数字页码与表单跳页、越界提示和 20 条网格整除', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/library/');
	await expect(page.locator('[data-lib-list] a.book-card')).toHaveCount(20);
	await expect(page.locator('[data-page-numbers] button').first()).toHaveAttribute('aria-current', 'page');

	const jumpInput = page.locator('[data-lib-jump-input]');
	await jumpInput.fill('3');
	await page.locator('[data-lib-jump-form] button[type="submit"]').click();
	await expect(page).toHaveURL(/page=3$/);
	await expect(page.locator('[data-page-info]')).toHaveText(/^3 \/ /);

	await jumpInput.fill('99999');
	await page.locator('[data-lib-jump-form] button[type="submit"]').click();
	await expect(page.locator('[data-lib-jump-error]')).toContainText('1 至');
});

test('R6 元素法典移除文内编者注索引并保留正文编者注与全部插图宽高', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/resources/quintessence/1/');
	await expect(page.locator('.archive-edition-indices')).toHaveCount(0);
	await expect(page.locator('.archive-edition')).toContainText('编者注');
	const missingDims = await page.locator('.archive-edition img').evaluateAll((imgs) =>
		imgs.filter((img) => !img.getAttribute('width') || !img.getAttribute('height')).length,
	);
	expect(missingDims).toBe(0);
});

test('R7 面包屑按五类场景出现或缺席，且含稳定可点击路径', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	for (const topRoute of ['/prologue/', '/essays/', '/series/', '/gallery/', '/library/', '/resources/']) {
		await page.goto(topRoute);
		await expect(page.locator('[data-editorial-breadcrumb]'), topRoute).toHaveCount(0);
	}
	await page.goto(article);
	const articleCrumb = page.locator('[data-editorial-breadcrumb]');
	await expect(articleCrumb).toBeVisible();
	await expect(articleCrumb.getByRole('link', { name: 'Essays' })).toHaveAttribute('href', '/essays/');

	await page.goto('/series/byzantine-civilization/');
	const seriesCrumb = page.locator('[data-editorial-breadcrumb]');
	await expect(seriesCrumb.getByRole('link', { name: 'Essays' })).toHaveAttribute('href', '/essays/');
	await expect(seriesCrumb.getByRole('link', { name: '系列' })).toHaveAttribute('href', '/essays/?view=series');

	await page.goto('/resources/quintessence/');
	await expect(page.locator('[data-editorial-breadcrumb]').getByRole('link', { name: 'Resources' })).toHaveAttribute('href', '/resources/');

	await page.goto('/resources/quintessence/1/');
	const volCrumb = page.locator('[data-editorial-breadcrumb]');
	await expect(volCrumb.getByRole('link', { name: 'Resources' })).toHaveAttribute('href', '/resources/');
	await expect(volCrumb.getByRole('link', { name: '元素法典' })).toHaveAttribute('href', '/resources/quintessence/');
});

test('R8 序章建站夜数按北京时间动态计算并随跨零点递增', async ({ page }) => {
	await page.addInitScript(() => {
		const fixed = Date.parse('2026-12-07T12:00:00+08:00');
		Date.now = () => fixed;
	});
	await page.goto('/prologue/');
	const age = page.locator('time[data-first-star-age]');
	await expect(age).toHaveText('197');
	await expect(age).toHaveAttribute('datetime', 'P197D');
});

test('R9 Essays / Gallery / Series 筛选支持下拉收起、反选复位、重置按钮和浏览器后退', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });

	await page.goto('/essays/');
	await page.locator('[data-essay-drawer] > summary').click();
	const essayCat = page.locator('[data-cat-btn]:not([data-cat-btn="all"])').first();
	const essayCatId = (await essayCat.getAttribute('data-cat-btn'))!;
	await essayCat.click();
	await expect(page).toHaveURL(new RegExp(`category=${essayCatId}`));
	await expect(page.locator('[data-essay-drawer]')).toHaveJSProperty('open', false);
	await expect(page.locator('[data-essay-clear]')).toBeVisible();
	await page.goBack();
	await expect(page).not.toHaveURL(/category=/);
	await expect(page.locator('[data-cat-btn="all"]')).toHaveAttribute('aria-pressed', 'true');

	await page.goto('/gallery/');
	const galleryType = page.locator('[data-g-type="image"]');
	await galleryType.click();
	await expect(page).toHaveURL(/type=image/);
	await expect(page.locator('[data-gallery-clear]')).toBeVisible();
	await page.locator('[data-gallery-clear]').click();
	await expect(page).not.toHaveURL(/type=/);
	await expect(page.locator('[data-g-type="all"]')).toHaveAttribute('aria-pressed', 'true');
});

test('序章导语字重一致、Resources 精简、Essays/Series 单行整合、阅读页去分割线并下移章节目录、法典聚焦历史意义', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });

	await page.goto('/prologue/');
	const letterStyles = await page.locator('.prologue-letter p').evaluateAll((nodes) =>
		nodes.map((node) => {
			const style = getComputedStyle(node);
			return { color: style.color, weight: style.fontWeight };
		}),
	);
	expect(letterStyles.length).toBeGreaterThanOrEqual(9);
	for (const item of letterStyles) {
		expect(item).toEqual(letterStyles[0]);
		expect(item.weight).toBe('400');
	}

	await page.goto('/resources/');
	const card = page.locator('[data-resource-card="quintessence"]');
	await expect(card.locator('.resource-card__title')).toHaveText('元素法典');
	await expect(card.locator('.resource-card__desc')).toBeVisible();
	await expect(card.locator('.resource-card__date')).toHaveText('Nov. 30, 2026');
	await expect(card.locator('.resource-spread, .resource-spread__links, .resource-spread__subtitle')).toHaveCount(0);
	const cardBox = await card.boundingBox();
	const bodyBox = await card.locator('.resource-card__body').boundingBox();
	const titleBox = await card.locator('.resource-card__title').boundingBox();
	const coverBox = await card.locator('[data-resource-cover]').boundingBox();
	const canvasBox = await page.locator('#lab-main').boundingBox();
	expect(cardBox!.width).toBeLessThanOrEqual(320);
	expect(cardBox!.x + cardBox!.width / 2).toBeCloseTo(canvasBox!.x + canvasBox!.width / 2);
	expect(titleBox!.x).toBeLessThan(coverBox!.x);
	expect(coverBox!.width).toBeLessThanOrEqual(92);
	expect(Math.abs(bodyBox!.height - coverBox!.height)).toBeLessThanOrEqual(2);

	await page.goto('/resources/quintessence/');
	await expect(page.getByRole('heading', { name: '三、社群价值：一种自下而上的知识生产方式' })).toBeVisible();
	await expect(page.getByRole('heading', { name: '四、跨语种传播：中文技术社群与日本 AI 绘画社区的交流' })).toBeVisible();
	await expect(page.getByRole('heading', { name: '五、历史评价：从过时的提示词到值得保存的技术文化档案' })).toBeVisible();
	await expect(page.locator('body')).not.toContainText('Anything V3');
	await expect(page.locator('body')).not.toContainText('Yuno779');

	await page.goto('/essays/');
	const essaysTab = page.getByRole('tab', { name: '手记', exact: true });
	const seriesTab = page.getByRole('tab', { name: '系列', exact: true });
	const catTrigger = page.locator('[data-essay-drawer] > summary');
	await expect(essaysTab).toHaveAttribute('aria-selected', 'true');
	await expect(page.locator('.writing-switch sup')).toHaveCount(0);
	const tabBox = await essaysTab.boundingBox();
	const catBox = await catTrigger.boundingBox();
	expect(Math.abs(tabBox!.y - catBox!.y)).toBeLessThan(3);
	await expect(page.locator('[data-essay-item]').first()).toBeVisible();
	await seriesTab.click();
	await expect(page).toHaveURL(/\/essays\/\?view=series$/);
	await expect(seriesTab).toHaveAttribute('aria-selected', 'true');
	await expect(catTrigger).toBeHidden();
	await expect(page.locator('[data-series-row]').first()).toBeVisible();
	await page.goBack();
	await expect(essaysTab).toHaveAttribute('aria-selected', 'true');
	await expect(page.locator('[data-essay-item]').first()).toBeVisible();

	await page.goto(article);
	await expect(page.locator('.article-header__meta')).toHaveCSS('border-bottom-width', '0px');
	const asideBox = await page.locator('[data-article-aside]').boundingBox();
	expect(asideBox!.y).toBeGreaterThanOrEqual(160);

	await page.goto('/links/');
	await expect(page.locator('.links-head')).toHaveCount(0);
	await expect(page.getByRole('heading', { name: '本站关联' })).toBeVisible();
	await expect(page.locator('[data-link-own="annals"]')).toHaveAttribute('href', 'https://annals.telysta.com/');
	await expect(page.locator('[data-link-own="annals"]')).not.toContainText('annals.telysta.com');
	await expect(page.locator('[data-link-own="obsidian-notes"]')).toHaveAttribute('href', 'https://weisertelysta.github.io/ObsedianVaultWeiser/');
	await expect(page.locator('[data-link-own="obsidian-notes"]')).not.toContainText('github.io');
	await expect(page.locator('[data-link-friend="linus-torvalds"]')).toHaveAttribute('href', 'http://torvalds-family.blogspot.com/');
	await expect(page.locator('[data-link-friend="linus-torvalds"]')).not.toContainText('blogspot.com');
	await expect(page.locator('[data-curated-item="acgjc-symphony"] a')).toHaveAttribute('href', 'https://www.acgjc.com/symphony/');
	await expect(page.locator('[data-link-own="annals"]')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await expect(page.getByRole('button', { name: '复制我的名片' })).toBeVisible();
});

test('Links 各分类独立扩展，友链预留头像，页末居中', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/links/');
	const directory = page.locator('.links-directory');
	const [own, friends, curated] = await directory.getByRole('heading').all();
	const annals = directory.getByRole('link', { name: 'Telysta Annals', exact: true });
	const notes = directory.getByRole('link', { name: 'Weiser 笔记馆', exact: true });
	const friend = directory.getByRole('link', { name: "Linus' blog", exact: true });
	await expect(page.getByRole('heading', { name: 'Links', exact: true, level: 1 })).toHaveCSS('clip-path', 'inset(50%)');
	await expect(annals).toHaveAccessibleDescription(/龙冠枯荣/);
	await expect(annals).toHaveCSS('font-family', /LXGW WenKai Lite/);
	await expect(friend.locator('.link-avatar')).toHaveText('L');
	await expect(friend.locator('.link-avatar')).toHaveCSS('width', '40px');
	const [ownWide, friendsWide, curatedWide] = await Promise.all([own.boundingBox(), friends.boundingBox(), curated.boundingBox()]);
	const [annalsWide, notesWide] = await Promise.all([annals.boundingBox(), notes.boundingBox()]);
	expect((await directory.boundingBox())!.width).toBeLessThanOrEqual(704);
	expect(annalsWide!.x).toBeCloseTo(ownWide!.x);
	expect(annalsWide!.x).toBeCloseTo(friendsWide!.x);
	expect(annalsWide!.x).toBeCloseTo(curatedWide!.x);
	expect(notesWide!.x).toBeGreaterThan(annalsWide!.x);
	expect(annalsWide!.y).toBeCloseTo(notesWide!.y);
	expect(annalsWide!.y).toBeLessThan(friendsWide!.y);
	expect(friendsWide!.y).toBeLessThan(curatedWide!.y);
	expect((await friend.boundingBox())!.width).toBeCloseTo(annalsWide!.width);
	const footer = page.locator('.links-exchange');
	await expect(footer).toHaveCSS('text-align', 'center');
	await expect(footer.getByRole('button')).toHaveCount(2);

	await page.setViewportSize({ width: 320, height: 800 });
	const [ownNarrow, friendsNarrow, curatedNarrow] = await Promise.all([own.boundingBox(), friends.boundingBox(), curated.boundingBox()]);
	const [annalsNarrow, notesNarrow] = await Promise.all([annals.boundingBox(), notes.boundingBox()]);
	expect(annalsNarrow!.x).toBeCloseTo(ownNarrow!.x);
	expect(notesNarrow!.x).toBeCloseTo(annalsNarrow!.x);
	expect(annalsNarrow!.y).toBeLessThan(notesNarrow!.y);
	expect(ownNarrow!.x).toBeCloseTo(friendsNarrow!.x);
	expect(friendsNarrow!.x).toBeCloseTo(curatedNarrow!.x);
	expect(ownNarrow!.y).toBeLessThan(friendsNarrow!.y);
	expect(friendsNarrow!.y).toBeLessThan(curatedNarrow!.y);
	await expect(footer.getByRole('button', { name: '交换友情链接' })).toBeVisible();
});

test('无脚本时友情链接可以使用邮件入口', async ({ browser, baseURL }) => {
	const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
	try {
		await page.goto('/links/');
		await expect(page.getByRole('link', { name: '通过邮件交换友情链接' })).toHaveAttribute('href', 'mailto:weiser@telysta.com');
	} finally {
		await page.close();
	}
});

test('名片复制失败时显示正确结果并保留键盘焦点', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(navigator, 'clipboard', { value: undefined });
		Object.defineProperty(document, 'execCommand', { value: () => false });
	});
	await page.goto('/links/');
	const trigger = page.getByRole('button', { name: '复制我的名片' });
	await trigger.press('Enter');
	const card = page.getByRole('dialog', { name: '本站名片' });
	const copy = card.getByRole('button', { name: /^复制站点网址/ });
	await copy.press('Enter');
	await expect(card.getByRole('status')).toHaveText('复制失败，请重试。');
	await expect(copy).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(trigger).toBeFocused();
});
