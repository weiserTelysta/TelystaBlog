// Run with node src/vespers/check.mjs dist/index.html.
// Load the bundle at an intercepted origin so this test never opens the live site.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const html = await readFile(process.argv[2], 'utf8');
const origin = 'https://vespers.test/';
const routes = ['prologue', 'essays', 'gallery', 'library', 'resources', 'links'];
const ids = [...routes];
const sizes = [
	[320, 568],
	[390, 844],
	[768, 1024],
	[900, 460],
	[667, 375],
	[568, 320],
	[621, 714],
	[1000, 720],
	[1440, 900],
	[1920, 1080],
];
async function audit(engine) {
	const browser = await engine.launch();
	try {
		const errors = [];
		const page = await browser.newPage({
			viewport: { width: 1440, height: 900 },
			reducedMotion: 'reduce',
			hasTouch: true,
		});
		page.setDefaultTimeout(4500);
		page.on('pageerror', (e) => errors.push(e.message));
		page.on('console', (e) => {
			if (e.type() === 'error') errors.push(e.text().slice(0, 130));
		});
		let content = html;
		await page.route('**/*', (route) => {
			if (route.request().isNavigationRequest() && route.request().url().startsWith(origin))
				return route.fulfill({ contentType: 'text/html', body: content });
			errors.push(route.request().url().slice(0, 120));
			return route.abort();
		});
		await page.goto(origin);
		await page.evaluate(() => document.fonts.ready);
		const active = page.locator('.shot:not([inert])');
		const chapter = () => active.getAttribute('data-chapter');
		const key = (k) => page.keyboard.press(k);
		const silhouettes = (await page.locator('html').getAttribute('data-silhouettes')) === 'shown';
		assert.equal(await page.title(), 'Telysta — Vademecum Telystae · 随笔、画廊、书室与数字档案');
		assert.equal(await page.locator('meta[name="robots"]').count(), 0);
		assert(!html.includes('夜廊'), 'Homepage bundle must not contain retired 夜廊 wording');
		assert.equal(await page.locator('html').getAttribute('data-sky'), 'candle');
		assert.equal(await page.locator('.brand').getAttribute('href'), '/prologue/');
		assert.equal(await page.locator('#stops>div').count(), ids.length);
		assert.equal(await page.locator('#rail button').count(), ids.length);
		assert.equal(await page.locator('footer,.enter').count(), 0);
		assert.equal(await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href'), '/brand/favicon.svg?v=telysta-camellia-3-7');
		assert.equal(await page.locator('link[rel="icon"][type="image/png"][sizes="32x32"]').getAttribute('href'), '/brand/Telysta-Camellia-32.png?v=telysta-camellia-3-7');
		assert.equal(await page.locator('link[rel="icon"][href*="/favicons/"]').count(), 0);
		assert.equal(await page.locator('link[rel="apple-touch-icon"]').getAttribute('href'), '/apple-touch-icon.png?v=telysta-camellia-3-7');
		if (!silhouettes) {
			// Emergency hide: no character actors or silhouette-derived paint is rendered or shipped.
			assert.equal(await page.locator('.cast,.person,.contour,.rim,.figure').count(), 0);
			assert(!html.includes('silhouettes.webp') && !html.includes('data:image/webp'), 'Hidden silhouettes must not be embedded in the page');
		}
		const problems = [];
		for (const [width, height] of sizes) {
			await page.setViewportSize({ width, height });
			await key('Home');
			for (const [i, id] of ids.entries()) {
				if (i) await key('ArrowDown');
				const result = await page.evaluate(async () => {
					await document.fonts.ready;
					const $ = (s) => document.querySelector(s);
					const cast = $('.cast');
					const r = cast?.getBoundingClientRect() ?? null;
					const headerBottom = $('header').getBoundingClientRect().bottom;
					const rail = $('#rail');
					const railRect = rail.getBoundingClientRect();
					const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
					const invalid = [...document.querySelectorAll('h1 span,.chapter,p,.cast,header button:not([hidden])')]
						.filter((el) => {
							const b = el.getBoundingClientRect();
							if (!b.width) return false;
							return (
								b.left < -1 ||
								b.right > innerWidth + 1 ||
								b.bottom > innerHeight + 1 ||
								b.top < -1 ||
								(!el.closest('header') && b.top < headerBottom - 1) ||
								(el.closest('article') && ((r && overlaps(b, r)) || overlaps(b, railRect)))
							);
						})
						.map((el) => el.tagName + ':' + el.className);
					if (
						railRect.left < -1 ||
						railRect.right > innerWidth + 1 ||
						railRect.top < headerBottom - 1 ||
						railRect.bottom > innerHeight + 1 ||
						(r && overlaps(railRect, r))
					) {
						invalid.push('NAV:rail');
					}
					const circles = [...document.querySelectorAll('.shot ellipse')].filter(
						(el) => el.getAttribute('rx') === el.getAttribute('ry') && Number(el.getAttribute('rx')) > 60,
					);
					const stretched = circles.some((el) => {
						const m = el.getScreenCTM();
						return Math.abs(Math.hypot(m.a, m.b) - Math.hypot(m.c, m.d)) > 0.001;
					});
					return {
						id: $('.shot').dataset.chapter,
						hasCast: Boolean(cast),
						white: !cast || getComputedStyle($('.person .figure')).backgroundColor === 'rgb(255, 255, 255)',
						link: cast?.href ?? null,
						bad: invalid,
						stretched,
						clickable: Boolean(r) && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a') === cast,
						overflow: document.documentElement.scrollWidth > innerWidth,
					};
				});
				assert.equal(result.id, id);
				assert(result.white);
				assert.equal(result.hasCast, silhouettes, `${width}×${height} ${id}: silhouette visibility mismatch`);
				assert.equal(await active.locator('.portal-ring').count(), 1);
				if (id === 'gallery') assert.equal(await active.locator('.mountain-city').count(), 1);
				if (id === 'library') {
					assert.equal(await active.locator('use[href="#rotunda"]').count(), 1);
					assert.equal(await page.locator('#stencils #rotunda').count(), 1);
					assert.equal(await page.locator('#rotunda use[href="#book-wall"]').count(), 2);
					assert.equal(await page.locator('#rotunda use[href="#stair"]').count(), 2);
					// A wider view of the distant shelves on phones must not pull
					// the ground plane away from the reader.
					const centered = await active.evaluate((scene) => {
						const center = (el) => el.left + el.width / 2;
						const reader = scene.querySelector('.cast')?.getBoundingClientRect() ?? null;
						const floor = scene.querySelector('use[href="#reading-dais"]').getBoundingClientRect();
						const pool = scene.querySelector('.portal-pool').getBoundingClientRect();
						const caption = scene.querySelector('article').getBoundingClientRect();
						return (
							Math.abs(pool.top + pool.height / 2 - (floor.top + floor.height / 2)) < 2 &&
							Math.abs(center(pool) - center(caption)) < 1 &&
							(!reader ||
								(Math.abs(center(reader) - center(floor)) < 1 &&
									Math.abs(center(reader) - center(caption)) < 1 &&
									reader.bottom < caption.top))
						);
					});
					assert(centered, `${width}×${height}: library platform or caption misaligned`);
				}
				if (silhouettes) assert.equal(result.link, origin + (routes[i] ? routes[i] + '/' : ''));
				if (result.bad.length || result.overflow || (silhouettes && !result.clickable) || result.stretched)
					problems.push({ width, id, ...result });
			}
		}
		if (problems.length) console.log(engine.name(), JSON.stringify(problems));
		await page.setViewportSize({ width: 1360, height: 850 });
		await key('Home');
		await page.mouse.move(515, 460);
		await page.mouse.wheel(0, 82);
		await page.waitForTimeout(240);
		assert.equal(await chapter(), 'essays');
		// Simulate a long macOS trackpad inertia stream: must advance strictly ONE chapter (never 2+).
		await page.evaluate(async () => {
			const main = document.querySelector('main');
			const inertia = [75, 62, 50, 40, 32, 25, 19, 15, 11, 8, 6, 5, 4, 3, 2, 2, 1, 1, 1, 1, 1];
			for (const d of inertia) {
				main.dispatchEvent(new WheelEvent('wheel', { deltaY: d, cancelable: true, bubbles: true }));
				await new Promise((r) => setTimeout(r, 16));
			}
		});
		assert.equal(await chapter(), 'gallery');
		// After a genuine pause (>120ms), the next deliberate wheel gesture responds immediately.
		await page.waitForTimeout(160);
		await page.mouse.wheel(0, 72);
		assert.equal(await chapter(), 'library');
		await page.click('#open-sky');
		assert.equal(await page.locator('#pick-sky button').count(), 3);
		await page.click('#pick-sky [data-sky=winter]');
		await key('Escape');
		await page.goto(origin);
		assert.equal(await page.locator('html').getAttribute('data-sky'), 'winter');
		await page.click('#menu');
		await page.locator('dialog .entry button').nth(4).click();
		assert.equal(await chapter(), 'resources');
		await page.locator('#rail button').nth(2).click();
		assert.equal(await chapter(), 'gallery');
		assert.equal(await page.locator('#rail button[aria-current="step"]').count(), 1);
		assert.equal(await page.locator('#rail button').nth(2).getAttribute('aria-current'), 'step');
		await key('End');
		await key('ArrowDown');
		assert.equal(await chapter(), 'links');
		await key('Home');
		await key('ArrowUp');
		assert.equal(await chapter(), 'prologue');
		await key('0');
		assert.equal(await page.locator('html').getAttribute('data-sky'), 'candle');
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.goto(origin + '?motion');
		await page.waitForFunction(() => !matchMedia('(prefers-reduced-motion:reduce)').matches);
		if (silhouettes) {
			// Only the backlight pulses. The new silhouettes stay white.
			const samples = await page.evaluate(() => {
				const pulses = document
					.querySelector('.cast')
					.getAnimations({ subtree: true })
					.filter((anim) => anim.animationName === 'breathe');
				for (const pulse of pulses) pulse.pause();
				const opacity = (selector) => Number(getComputedStyle(document.querySelector(selector)).opacity);
				return [0, 0.46, 1].map((progress) => {
					for (const pulse of pulses) pulse.currentTime = progress * pulse.effect.getTiming().duration;
					return { glow: opacity('.rim'), color: getComputedStyle(document.querySelector('.person .figure')).backgroundColor, body: opacity('.person') };
				});
			});
			assert.deepEqual(samples[0], samples[2]);
			assert(samples[0].glow < samples[1].glow);
			assert(samples.every((sample) => sample.color === 'rgb(255, 255, 255)'));
			assert(samples.every((sample) => sample.body === 1));
			const lighting = () =>
				active.evaluate((shot) =>
					['.contour', '.portal-ring', '.portal-pool'].map((s) => Number(getComputedStyle(shot.querySelector(s)).opacity)),
				);
			await page.mouse.move(10, 10);
			const idle = await lighting();
			await active.locator('.cast').hover({ force: true });
			await page.waitForTimeout(1100);
			const lit = await lighting();
			assert(lit.every((value, i) => value > idle[i]) && lit[1] < 0.7 && lit[2] < 0.4);
			await page.mouse.move(10, 10);
			await page.waitForTimeout(1350);
			assert.deepEqual(await lighting(), idle);
			const sequence = await page.evaluate(() => {
				document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
				const actors = [...document.querySelectorAll('.cast')];
				if (actors.length !== 2)
					throw new Error('Expected outgoing and incoming figures, got ' + actors.length + ' at ' + location.hash);
				const timing = (el) =>
					el
						.getAnimations()
						.find((anim) => anim.effect.getTiming().iterations === 1)
						?.effect.getTiming();
				return [
					timing(actors[0])?.duration,
					timing(document.querySelector('.props'))?.duration,
					timing(actors[1])?.delay,
				];
			});
			console.log(engine.name(), 'exit figure / props / next figure starts (ms)', sequence);
			assert(sequence[0] < sequence[1] && sequence[0] < sequence[2]);
		} else {
			assert.equal(await page.locator('.cast,.person,.contour,.rim,.figure').count(), 0);
			assert.equal(await active.locator('.portal-ring').count(), 1);
			await key('ArrowDown');
		}
		assert.equal(await page.locator('.shot[inert] .far').evaluate((el) => el.getAnimations().length), 0);
		await page.waitForTimeout(350);
		assert.equal(await active.locator('.moon').count(), 5);
		assert.equal(await active.locator('.libra').count(), 1);
		assert.equal(await active.locator('.mirror').count(), 0);
		await key('ArrowDown');
		await key('ArrowRight');
		await key('End');
		await page.waitForTimeout(1700);
		assert.equal(await page.locator('.shot').count(), 1);
		assert.equal(await chapter(), 'links');
		assert.equal(await active.locator('.flight-path').count(), 1);
		assert.equal(await active.locator('use[href="#palace"]').count(), 0);
		const wheel = active.locator('.wheel').first();
		const rotation = () => wheel.evaluate((node) => getComputedStyle(node).transform);
		const angle = await rotation();
		await page.waitForTimeout(250);
		assert.notEqual(await rotation(), angle);
		await page.click('#open-sky');
		await page.click('#motion');
		assert.equal(await wheel.evaluate((node) => getComputedStyle(node).animationPlayState), 'paused');
		await page.click('#motion');
		await key('Escape');
		await key('Home');
		// Stress hover + rapid cross-scene transitions across all 6 acts in motion mode (WebKit stability).
		for (let step = 0; step < ids.length; step++) {
			await page.locator('#rail button').nth(step).click();
			await page.waitForTimeout(260);
			if (silhouettes) {
				await active.locator('.cast').hover({ force: true });
				await page.waitForTimeout(140);
			}
		}
		await page.locator('#rail button').nth(0).click();
		await page.waitForTimeout(700);
		assert.equal(await page.locator('.shot').count(), 1);
		// Stress only the test fixture, with new destinations sharing existing scenery.
		content = html.replace(
			'const scenes =',
			'for(let n=7;n<=12;n++)pages.push({...pages[2],id:"folio-"+n,href:"/folio-"+n+"/"}); const scenes =',
		);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto(origin + '?extended');
		await key('End');
		assert.equal(await chapter(), 'folio-12');
		assert.equal(await active.locator('.chapter').textContent(), 'XII');
		if (silhouettes) {
			assert.equal(await active.locator('.cast').getAttribute('href'), '/folio-12/');
		} else {
			assert.equal(await active.locator('.cast,.figure').count(), 0);
			assert.equal(await page.locator('dialog .entry a').last().getAttribute('href'), '/folio-12/');
		}
		assert.equal(await page.locator('dialog .entry').count(), 12);
		assert.equal(await page.locator('#rail button').count(), 12);
		assert.equal(await page.locator('#rail').getAttribute('data-dense'), 'true');
		for (const [w, h] of [
			[1360, 850],
			[320, 568],
			[568, 320],
		]) {
			await page.setViewportSize({ width: w, height: h });
			const railFits = await page.evaluate(() => {
				const rail = document.querySelector('#rail').getBoundingClientRect();
				const headerBottom = document.querySelector('header').getBoundingClientRect().bottom;
				return rail.left >= -1 && rail.right <= innerWidth + 1 && rail.top >= headerBottom - 1 && rail.bottom <= innerHeight + 1;
			});
			assert(railFits, `Extended 12-chapter rail overflowed at ${w}x${h}`);
		}
		await page.setViewportSize({ width: 1360, height: 850 });
		await page.click('#menu');
		await page.locator('dialog .entry button').nth(6).click();
		assert.equal(await chapter(), 'folio-7');
		assert.deepEqual(errors, []);
		assert.deepEqual(problems, []);
		console.log(
			engine.name(),
			sizes.length * ids.length,
			'layouts, navigation, themes, motion and extended catalogue passed',
		);
	} finally {
		await browser.close();
	}
}
for (const engine of [chromium, webkit]) await audit(engine);
