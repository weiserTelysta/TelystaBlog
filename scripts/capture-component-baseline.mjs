import { preview } from 'astro';
import { chromium, webkit } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { browserTestOrigin, browserTestPort } from './browser-test-address.mjs';

const output = process.argv[2];
const publicOnly = process.argv.includes('--public-only');
if (!output) throw new Error('Usage: node scripts/capture-component-baseline.mjs <evidence-directory> [--public-only]');
await mkdir(output, { recursive: true });

const dist = resolve(process.env.TELYSTA_PRODUCTION_OUTPUT || 'dist');
const book = (await readdir(resolve(dist, 'ebooks'))).sort().find((name) => /^WEISER[0-9a-f]+$/.test(name));
if (!book) throw new Error('Build the production site before capturing component evidence.');
const navigation = {
	home: '/', essays: '/essays/', series: '/series/', gallery: '/gallery/',
	library: '/library/', resources: '/resources/', about: '/about/',
	'series-detail': '/series/telysta-notes/', 'resource-detail': '/resources/quintessence/',
	'book-detail': '/ebooks/' + book + '/', reader: '/ebooks/read/',
};
const site = 'https://telysta.com';
const server = await preview({
	outDir: dist,
	server: { host: '127.0.0.1', port: browserTestPort },
	vite: { preview: { strictPort: true } },
});

async function capture(page, name, width) {
	const data = await page.evaluate(async () => {
		await document.fonts.ready;
		// The load event does not wait for visible lazy images. Capture both
		// revisions after their first viewport has the same image readiness.
		const visibleImages = Array.from(document.images).filter((image) => {
			const bounds = image.getBoundingClientRect();
			return bounds.width > 0 && bounds.height > 0 && bounds.bottom > 0 && bounds.top < window.innerHeight;
		});
		await Promise.allSettled(visibleImages.map((image) => image.decode()));
		const navigation = performance.getEntriesByType('navigation')[0];
		const resources = performance.getEntriesByType('resource');
		const bytes = { css: 0, js: 0, fonts: 0, images: 0, other: 0 };
		for (const resource of resources) {
			const name = new URL(resource.name).pathname;
			const kind = /\.css$/.test(name) ? 'css' : /\.m?js$/.test(name) ? 'js'
				: /\.woff2?$/.test(name) ? 'fonts' : /\.(png|svg|gif|webp|jpe?g|avif)$/.test(name) ? 'images' : 'other';
			bytes[kind] += resource.decodedBodySize;
		}
		return {
			title: document.title,
			contentWidth: document.documentElement.scrollWidth,
			htmlBytes: navigation?.decodedBodySize,
			domReadyMs: navigation?.domContentLoadedEventEnd,
			cls: window.componentBaselineCLS,
			bytes,
		};
	});
	await page.screenshot({ path: resolve(output, name + '-' + width + '.png'), animations: 'disabled' });
	return { name, width, ...data };
}

async function open(page, url) {
	const response = await page.goto(url, { waitUntil: 'load' });
	if (!response?.ok()) throw new Error('Could not render ' + url + ' (' + response?.status() + ')');
}

async function browserEvidence(engine, name) {
	const browser = await engine.launch();
	const fixture = publicOnly ? undefined
		: await (await import('../tests/helpers/platform-fixture.mjs')).createPlatformFixture();
	try {
		const records = [];
		for (const width of [1440, 900, 390]) {
			const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
			try {
				await context.route('**/*', (route) => route.abort());
				await context.route(browserTestOrigin + '/**', (route) => route.continue());
				await fixture?.attach(context);
				await context.addInitScript(() => {
					if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) return;
					window.componentBaselineCLS = 0;
					new PerformanceObserver((entries) => {
						for (const entry of entries.getEntries()) {
							if (!entry.hadRecentInput) window.componentBaselineCLS += entry.value;
						}
					}).observe({ type: 'layout-shift', buffered: true });
				});
				const page = await context.newPage();
				for (const [screen, route] of Object.entries(navigation)) {
					await open(page, browserTestOrigin + route);
					records.push(await capture(page, name + '-' + screen, width));
				}
				const article = await page.evaluate(async (origin) => {
					const doc = new DOMParser().parseFromString(await (await fetch(origin + '/essays/')).text(), 'text/html');
					return Array.from(doc.querySelectorAll('main a[href]'), (a) => a.getAttribute('href'))
						.find((href) => href?.startsWith('/blog/') && href !== '/blog/');
				}, browserTestOrigin);
				if (!article) throw new Error('No article link in the production Essays page.');
				await open(page, browserTestOrigin + article);
				records.push(await capture(page, name + '-article', width));
				if (fixture) {
					await open(page, site + '/console/');
					await page.locator('#login').waitFor();
					records.push(await capture(page, name + '-console-login', width));
				}
			} finally {
				await context.close();
			}
		}
		if (fixture) for (const [screen, email] of [
			['console-account', 'reader@example.com'],
			['console-workspace', 'weiser@telysta.com'],
		]) {
			const context = await browser.newContext({ reducedMotion: 'reduce' });
			try {
				await context.route('**/*', (route) => route.abort());
				await fixture.attach(context);
				const page = await context.newPage();
				await page.setViewportSize({ width: 1440, height: 900 });
				if (email === 'weiser@telysta.com') {
					await fixture.startOwnerSession(context);
					await open(page, site + '/telysta-console/');
				} else {
					await fixture.login(page, email);
				}
				await page.locator('#account').waitFor();
				await page.locator('#workspace').getByRole('heading').first().waitFor();
				for (const width of [1440, 900, 390]) {
					await page.setViewportSize({ width, height: 900 });
					records.push(await capture(page, name + '-' + screen, width));
				}
			} finally {
				await context.close();
			}
		}
		return { browser: name, version: browser.version(), records };
	} finally {
		await browser.close();
		await fixture?.mf.dispose();
	}
}

try {
	const engines = [];
	for (const [name, engine] of Object.entries({ chromium, webkit })) engines.push(await browserEvidence(engine, name));
	await writeFile(resolve(output, 'render-report.json'), JSON.stringify({
		commit: process.env.TELYSTA_CAPTURE_COMMIT ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
		conditions: 'Local build, external media blocked, reduced motion and decoded first-viewport images. Authenticated Console screenshots use local Miniflare data and share a session per role and engine.',
		engines,
	}, null, 2) + '\n');
} finally {
	await server.stop();
}
