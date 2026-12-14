// Run with node src/vespers/check.mjs dist/vespers/index.html.
// Load the bundle at an intercepted origin so this test never opens the live site.
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const html = await readFile(process.argv[2], 'utf8');
const origin = 'https://vespers.test/';
const routes = ['about', 'essays', 'gallery', 'library', 'resources', 'links'];
const ids = ['prologue', ...routes.slice(1)];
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
		assert.equal(await page.locator('html').getAttribute('data-sky'), 'candle');
		assert.equal(await page.locator('dialog .entry').count(), ids.length);
		assert.equal(await page.locator('footer,.enter').count(), 0);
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
					const r = cast.getBoundingClientRect();
					const ink = getComputedStyle(cast.querySelector('.figure'));
					const hasAlpha = ink.maskImage !== 'none' && ink.backgroundImage === 'none';
					const edge = getComputedStyle(cast.querySelector('.contour'));
					const missesCorner = document.elementFromPoint(r.x + 1, r.y + r.height - 1)?.closest('a') !== cast;
					const masked = missesCorner && hasAlpha && edge.maskImage !== 'none' && parseFloat(edge.left) < 0;
					const invalid = [...document.querySelectorAll('h1 span,.chapter,p,.cast,header button:not([hidden])')]
						.filter((el) => {
							const b = el.getBoundingClientRect();
							if (!b.width) return false;
							return (
								b.left < -1 ||
								b.right > innerWidth + 1 ||
								b.bottom > innerHeight + 1 ||
								b.top < -1 ||
								(!el.closest('header') && b.top < $('header').getBoundingClientRect().bottom - 1) ||
								(el.closest('article') && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top)
							);
						})
						.map((el) => el.tagName + ':' + el.className);
					const circles = [...document.querySelectorAll('.shot ellipse')].filter(
						(el) => el.getAttribute('rx') === el.getAttribute('ry') && Number(el.getAttribute('rx')) > 60,
					);
					const stretched = circles.some((el) => {
						const m = el.getScreenCTM();
						return Math.abs(Math.hypot(m.a, m.b) - Math.hypot(m.c, m.d)) > 0.001;
					});
					return {
						id: $('.shot').dataset.chapter,
						link: cast.href,
						bad: invalid,
						stretched,
						clickable:
							masked && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a') === cast,
						overflow: document.documentElement.scrollWidth > innerWidth,
					};
				});
				assert.equal(result.id, id);
				if (id === 'gallery') assert.equal(await active.locator('.mountain-city').count(), 1);
				assert.equal(result.link, origin + routes[i] + '/');
				if (result.bad.length || result.overflow || !result.clickable || result.stretched)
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
		await page.mouse.wheel(0, 132);
		await page.waitForTimeout(230);
		assert.equal(await chapter(), 'gallery');
		await key('ArrowRight');
		await page.click('#open-sky');
		for (const backdrop of ['dome', 'arcade', 'sky', 'worlds']) {
			await page.click('#setting [data-set="' + backdrop + '"]');
			assert.equal(await active.getAttribute('data-set'), backdrop);
		}
		await page.click('#pick-sky [data-sky=lapis]');
		await key('Escape');
		await page.goto(origin);
		assert.equal(await page.locator('html').getAttribute('data-sky'), 'lapis');
		await page.click('#menu');
		await page.locator('dialog .entry button').nth(4).click();
		assert.equal(await chapter(), 'resources');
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
		await key('Escape');
		await key('Home');
		assert.equal(await page.locator('.shot').count(), 1);
		// Reopen the reported deep link. Neither picker may add or remove a
		// root scrollbar while a wheel sequence is in flight in WebKit.
		await page.goto(origin + '#scene=resources&sky=lapis');
		assert.equal(await chapter(), 'resources');
		const stable = () =>
			page.evaluate(() => {
				const root = document.documentElement;
				return (
					root.clientHeight === root.scrollHeight &&
					getComputedStyle(root).scrollSnapType === 'none' &&
					getComputedStyle(root).overflowY === 'hidden'
				);
			});
		assert(await stable());
		assert.equal(await active.locator('.pulse').evaluate((el) => getComputedStyle(el).animationName), 'breathe');
		await page.mouse.move(530, 470);
		await page.mouse.wheel(0, -125);
		await page.click('#open-sky');
		assert(await stable());
		await page.click('#pick-sky [data-sky=camellia]');
		await page.click('#menu');
		assert(await stable());
		await page.getByRole('button', { name: '切换至资源' }).click();
		await page.waitForTimeout(1050);
		assert.equal(await chapter(), 'resources');
		assert(await stable());
		for (const [x, y, expected] of [
			[0, 85, 'library'],
			[-85, 0, 'resources'],
		]) {
			await page.evaluate(
				([dx, dy]) => {
					const target = document.querySelector('main');
					for (const type of ['touchstart', 'touchend']) {
						const touch =
							type === 'touchstart' ? { clientX: 100, clientY: 150 } : { clientX: 100 + dx, clientY: 150 + dy };
						const e = new Event(type, { bubbles: true });
						Object.defineProperty(e, type === 'touchstart' ? 'touches' : 'changedTouches', { value: [touch] });
						target.dispatchEvent(e);
					}
				},
				[x, y],
			);
			assert.equal(await chapter(), expected);
		}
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
		assert.equal(await active.locator('.cast').getAttribute('href'), '/folio-12/');
		assert.equal(await page.locator('dialog .entry').count(), 12);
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
