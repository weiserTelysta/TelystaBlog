// Run against the bundled HTML served locally or a Cloudflare Pages preview.
// Frame intervals include paint stalls. Dispatch time isolates the key handler.
// This records observations, not a device-independent animation budget.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const browser = await chromium.launch();
try {
	for (const [width, height, cpu] of [
		[1440, 900, 1],
		[390, 844, 3],
	]) {
		const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' });
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
		for (const visit of ['first', 'repeat']) {
			await page.goto(url);
			// Characters can be hidden by the emergency visibility switch; the stage itself still paints.
			await page.waitForSelector('.shot');
			await page.evaluate(() => document.fonts.ready);
			await page.waitForTimeout(1300);
			const result = await page.evaluate(async () => {
				const nav = performance.getEntriesByType('navigation')[0];
				const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
				const cuts = [];
				const frame = () => new Promise(requestAnimationFrame);
				const count = document.querySelectorAll('#stops>div').length;
				for (let i = 1; i < count; i++) {
					const gaps = [];
					const t0 = await frame();
					let t = t0;
					const start = performance.now();
					document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
					const dispatchMs = Math.round(performance.now() - start);
					while (t < t0 + 1280) {
						const next = await frame();
						gaps.push(next - t);
						t = next;
					}
					gaps.sort((a, b) => a - b);
					cuts.push({
						scene: location.hash.split('&')[0].slice(7),
						dispatchMs,
						p95Ms: Math.round(gaps[Math.floor(0.95 * gaps.length)]),
						slowestMs: Math.round(gaps.at(-1)),
						over50: gaps.filter((t) => t > 50.5).length,
					});
				}
				return {
					loadMs: Math.round(nav.duration),
					fcpMs: Math.round(fcp),
					transferBytes: nav.transferSize,
					htmlBytes: nav.decodedBodySize,
					cuts,
				};
			});
			assert(result.cuts.length > 0 && result.cuts.at(-1).scene === 'links');
			console.log(JSON.stringify({ visit, width, cpu, ...result }));
		}
		await page.close();
	}
} finally {
	await browser.close();
}
