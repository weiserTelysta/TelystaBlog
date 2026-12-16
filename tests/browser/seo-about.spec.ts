import { test, expect } from '@playwright/test';
import submittedBooklists from '../../data/seo/sitemap-booklists.json' with { type: 'json' };

test('robots 与 sitemap 指向可抓取的正式页面，元信息与 JSON-LD 一致', async ({ request }) => {
	const robots = await request.get('/robots.txt');
	expect(robots.ok()).toBe(true);
	const rules = await robots.text();
	expect(rules).toContain('Sitemap: https://telysta.com/sitemap.xml');
	const general = rules.split('\n\n').find(group => group.startsWith('User-agent: *'));
	expect(rules.match(/^User-agent:/gm)).toHaveLength(1);
	expect(general).toContain('Content-Signal: search=yes,ai-input=yes,ai-train=yes');
	expect(general).toContain('Crawl-delay: 5');
	for (const excludedPath of ['/console', '/telysta-console', '/ebooks/']) {
		expect(general).toContain(`Disallow: ${excludedPath}`);
	}
	const sitemap = await request.get('/sitemap.xml');
	expect(sitemap.ok()).toBe(true);
	const xml = await sitemap.text();
	const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
	const libraryRulePaths = [...rules.matchAll(/^Allow: (\/ebooks\/[^\n$]*)\$$/gm)].map(match => match[1]);
	const libraryUrls = urls.filter(url => url.startsWith('https://telysta.com/ebooks/'));
	const publicIndex = await (await request.get('/ebooks/search-index.json')).json() as Array<{ href: string }>;
	expect(urls).toContain('https://telysta.com/about/');
	expect(urls).not.toContain('https://telysta.com/blog/search-index.json');
	expect(urls).toContain('https://telysta.com/library/');
	expect(urls).toContain('https://telysta.com/links/');
	const expectedBooklists = new Set<string>(submittedBooklists);
	const expectedSitemapLibrary = libraryRulePaths.filter(path =>
		path !== '/ebooks/' && (!path.startsWith('/ebooks/booklists/') || expectedBooklists.has(path))
	);
	expect(libraryUrls.map(url => new URL(url).pathname).sort()).toEqual(expectedSitemapLibrary.sort());
	expect(await (await request.get('/ebooks/')).text()).toContain('rel="canonical" href="https://telysta.com/library/"');
	expect(new Set(libraryRulePaths).size).toBe(libraryRulePaths.length);
	const allowed = new Set(libraryRulePaths);
	expect(publicIndex.every(book => allowed.has(book.href))).toBe(true);
	expect(allowed.has('/ebooks/WEISER2c9bb8942cfd/')).toBe(false);
	expect(libraryRulePaths.some(path => /\/(?:page|read)\//.test(path))).toBe(false);
	const sampledPatterns = submittedBooklists.length > 0
		? [/\/ebooks\/WEISER/, /\/ebooks\/clc\//, /\/ebooks\/booklists\//]
		: [/\/ebooks\/WEISER/, /\/ebooks\/clc\//];
	const sampledLibraryUrls = sampledPatterns
		.map(pattern => libraryUrls.find(url => pattern.test(url)));
	expect(sampledLibraryUrls.every(Boolean)).toBe(true);
	expect(new Set(urls).size).toBe(urls.length);
	for (const url of [...urls.filter(url => !libraryUrls.includes(url)), ...sampledLibraryUrls.filter((url): url is string => !!url)]) {
		const response = await request.get(new URL(url).pathname);
		expect(response.status(), url).toBe(200);
		const html = await response.text();
		expect(html, url).toContain(`rel="canonical" href="${url}"`);
		expect(html, url).toMatch(/<title>[^<]+<\/title>/);
		expect(html, url).toMatch(/name="description" content="[^"]+"/);
		const modified = html.match(/property="article:modified_time" content="([^"]+)"/)?.[1] || html.match(/data-book-lastmod="([^"]+)"/)?.[1];
		if (modified) expect(xml).toContain(`<loc>${url}</loc><lastmod>${modified.replace(/T00:00:00\.000Z$/, '')}</lastmod>`);
		const json = html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)?.[1];
		expect(json, url).toBeTruthy();
		const data = JSON.parse(json!);
		expect(data['@graph'].some((node: { url?: string }) => node.url === url)).toBe(true);
	}
});

test('已撤下的 sitemap 与不存在的页面返回 404', async ({ page }) => {
	const retiredSitemap = await page.request.get('/sitemap-0.xml');
	expect(retiredSitemap.status()).toBe(404);
	const missingPage = await page.goto('/missing-telysta-page/');
	expect(missingPage?.status()).toBe(404);
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
	await expect(page.getByRole('heading', { level: 1, name: '找不到页面' })).toBeVisible();
	const home = new URL('/', page.url()).href;
	await page.getByRole('link', { name: '返回首页', exact: true }).click();
	await expect(page).toHaveURL(home);
});
