import { preview } from 'astro';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';

const [outputDirectory, reportPath, verify] = process.argv.slice(2);
if (!outputDirectory || !reportPath) throw new Error('Usage: node scripts/measure-site.mjs <dist> <report.json> [--verify-budgets]');
const port = Number(process.env.TELYSTA_MEASUREMENT_PORT ?? 4462);
const origin = 'http://127.0.0.1:' + port;
const server = await preview({
	outDir: resolve(outputDirectory),
	server: { host: '127.0.0.1', port },
	vite: { preview: { strictPort: true } },
});
let browser;
try {
	browser = await chromium.launch();
	const measurements = [];
	for (const width of [390, 1440]) {
		for (const route of [
			'/',
			'/prologue/',
			'/essays/',
			'/gallery/',
			'/library/',
			'/resources/',
			'/series/',
			'/blog/WEISER190b0e73295e/',
			'/ebooks/WEISER82d055db40bc/',
		]) {
			const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
			const remoteRequests = new Set();
			await context.route('**/*', (requestRoute) => {
				const { href, origin: requestOrigin } = new URL(requestRoute.request().url());
				if (requestOrigin === origin) return requestRoute.continue();
				remoteRequests.add(href);
				return requestRoute.abort('blockedbyclient');
			});
			await context.addInitScript(() => {
				window.measurement = { cls: 0, lcp: null, fcp: null };
				if (PerformanceObserver.supportedEntryTypes.includes('paint')) {
					new PerformanceObserver((observations) => {
						for (const entry of observations.getEntries()) {
							if (entry.name === 'first-contentful-paint') window.measurement.fcp = Math.round(entry.startTime);
						}
					}).observe({ type: 'paint', buffered: true });
				}
				if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
					new PerformanceObserver((observations) => {
						for (const entry of observations.getEntries()) {
							if (!entry.hadRecentInput) window.measurement.cls += entry.value;
						}
					}).observe({ type: 'layout-shift', buffered: true });
				}
				if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
					new PerformanceObserver((observations) => {
						for (const entry of observations.getEntries()) {
							window.measurement.lcp = Math.round(entry.startTime);
						}
					}).observe({ type: 'largest-contentful-paint', buffered: true });
				}
			});
			try {
				const page = await context.newPage();
				const navigation = await page.goto(origin + route, { waitUntil: 'networkidle' });
				if (!navigation?.ok()) throw new Error('Failed to measure ' + route);
				await page.evaluate(() => document.fonts.ready);
				const values = await page.evaluate(() => {
					const sizes = { html: 0, js: 0, css: 0, images: 0, fonts: 0, other: 0 };
					for (const entry of performance.getEntriesByType('resource')) {
						const url = new URL(entry.name);
						if (url.origin !== location.origin) continue;
						const file = url.pathname;
						const key = /\.m?js$/.test(file) ? 'js' : /\.css$/.test(file) ? 'css'
							: /\.(?:woff2?|ttf)$/.test(file) ? 'fonts'
							: /\.(?:webp|png|jpe?g|svg|gif|avif|ico)$/.test(file) ? 'images' : 'other';
						sizes[key] += entry.decodedBodySize;
					}
					const load = performance.getEntriesByType('navigation')[0];
					sizes.html = load.decodedBodySize;
					return {
						...window.measurement,
						sizes,
						ttfb: Math.round(load.responseStart),
						domContentLoaded: Math.round(load.domContentLoadedEventEnd),
					};
				});
				measurements.push({ route, width, ...values, remoteRequests: remoteRequests.size });
			} finally {
				await context.close();
			}
		}
	}
	await writeFile(reportPath, JSON.stringify({
		browser: browser.version(),
		conditions: 'Cold Chromium contexts, local origin, external requests blocked, reduced motion.',
		measurements,
	}, null, 2) + '\n');
	if (verify === '--verify-budgets') {
		const budgets = JSON.parse(await readFile(new URL('../docs/engineering/performance-budgets.json', import.meta.url), 'utf8'));
		const breaches = measurements.flatMap(({ route, width, cls, sizes }) => {
			const limit = { ...budgets, ...(budgets.routes?.[route] ?? {}) };
			return Object.entries({ ...sizes, cls })
				.filter(([metric, value]) => typeof limit[metric] === 'number' && value > limit[metric])
				.map(([metric, value]) => `${route} at ${width}px · ${metric} ${value} > ${limit[metric]}`);
		});
		if (breaches.length) throw new Error(breaches.join('\n'));
		console.log('Local resource and layout budgets passed for ' + measurements.length + ' visits.');
	}
} finally {
	await browser?.close();
	await server.stop();
}
