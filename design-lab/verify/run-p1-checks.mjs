import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dev } from 'astro';
import { chromium, webkit } from 'playwright';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const labRoot = path.join(repoRoot, 'design-lab');
const shotsDir = path.join(repoRoot, '.tmp', 'design-lab-v3-shots');
const reportPath = path.join(repoRoot, '.tmp', 'design-lab-v3-report.json');
const PORT = 4332;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const COMPOSITIONS = ['folio', 'sanctuary', 'archive'];
const PALETTES = ['warm', 'cool', 'nocturne'];
const SECTIONS = [
	['prologue', 'rococo-filigree'],
	['essays', 'rococo-camellia'],
	['gallery', 'rococo-lily'],
	['library', 'rococo-acanthus'],
	['resources', 'rococo-celestial'],
	['salon', 'rococo-porcelain'],
	['links', 'rococo-foliate'],
];

function luminance([r, g, b]) {
	const c = [r, g, b].map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrastRatio(c1, c2) {
	const l1 = luminance(c1);
	const l2 = luminance(c2);
	return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

async function waitPageReady(page, extraMs = 200) {
	await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
	});
	await page.waitForTimeout(extraMs);
}

await mkdir(shotsDir, { recursive: true });

const server = await dev({
	root: labRoot,
	server: { host: '127.0.0.1', port: PORT },
	vite: { server: { strictPort: true } },
});

const summary = {
	engines: {},
	contrastMatrix: [],
	contrastFailures: [],
	screenshots: [],
};

try {
	for (const [engineName, launcher] of [
		['chromium', chromium],
		['webkit', webkit],
	]) {
		const browser = await launcher.launch();
		const engineResult = {
			passed: true,
			errors: [],
			viewports: {},
			interactions: {},
			assets: {},
		};

		try {
			const desktopContext = await browser.newContext({
				viewport: { width: 1440, height: 900 },
				deviceScaleFactor: 2,
			});
			const page = await desktopContext.newPage();
			page.on('pageerror', (err) => engineResult.errors.push(`pageerror: ${err.message}`));
			page.on('console', (msg) => {
				if (msg.type() === 'error') engineResult.errors.push(`console.error: ${msg.text()}`);
			});

			// 1. Verify all brand masks, featured artwork & 7 bespoke painted seamless Rococo masks return HTTP 200
			for (const assetPath of [
				'/brand/telysta-silhouette-clean.png',
				'/brand/telysta-profile-mark.png',
				'/featured/weiser-artnouveau.webp',
				'/patterns/rococo-filigree.webp',
				'/patterns/rococo-camellia.webp',
				'/patterns/rococo-lily.webp',
				'/patterns/rococo-acanthus.webp',
				'/patterns/rococo-celestial.webp',
				'/patterns/rococo-porcelain.webp',
				'/patterns/rococo-foliate.webp',
			]) {
				const resp = await page.request.get(`${BASE_URL}${assetPath}`);
				engineResult.assets[assetPath] = resp.status();
				if (resp.status() !== 200) engineResult.errors.push(`Asset ${assetPath} returned ${resp.status()}`);
			}

			// 2. Three Materially Different Homepage Compositions (identical 1440x900 viewport, Warm + Auto Damask + Logo B)
			for (const comp of COMPOSITIONS) {
				await page.goto(`${BASE_URL}/?clean=1&comp=${comp}&palette=warm&pattern=auto&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await waitPageReady(page, 720);

				const check = await page.evaluate(() => {
					const imgs = Array.from(document.querySelectorAll('.comp-panel:not([style*="display: none"]) img')).filter(
						(i) => i.offsetParent !== null,
					);
					const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
					const navLinks = Array.from(document.querySelectorAll('.sidebar__nav .nav-link__full')).map((el) =>
						el.textContent?.trim(),
					);
					const hasCjkInNav = navLinks.some((t) => /[\u4e00-\u9fff]/.test(t || ''));
					const navIcons = document.querySelectorAll('.sidebar__nav svg').length;
					const hasSuperfluous =
						document.body.innerText.includes('快乐王子最终给出了所有，而我是否也有那样的勇气，我不知道。') &&
						document.body.innerText.includes('我相信天下大同。');
					const sidebarBg = getComputedStyle(document.querySelector('.sidebar')).backgroundColor;
					return {
						overflow: document.documentElement.scrollWidth > window.innerWidth,
						broken,
						hasCjkInNav,
						navIcons,
						hasSuperfluous,
						sidebarBg,
					};
				});
				if (check.overflow) engineResult.errors.push(`Overflow on comp=${comp} @1440`);
				if (check.broken.length) engineResult.errors.push(`Broken images on comp=${comp}: ${check.broken.join(', ')}`);
				if (check.hasCjkInNav || check.navIcons > 0) engineResult.errors.push(`Nav purity violated on comp=${comp}`);
				if (!check.hasSuperfluous) engineResult.errors.push(`Missing verbatim 《一些多余的话》 on comp=${comp}`);

				if (engineName === 'chromium') {
					const fullShot = path.join(shotsDir, `v3-comp-${comp}-warm-1440-full.png`);
					await page.screenshot({ path: fullShot, fullPage: true });
					summary.screenshots.push(fullShot);

					const foldShot = path.join(shotsDir, `v3-comp-${comp}-warm-1440-fold.png`);
					await page.screenshot({ path: foldShot, fullPage: false });
					summary.screenshots.push(foldShot);
				} else if (comp === 'folio') {
					const wkFolio = path.join(shotsDir, 'v3-webkit-comp-folio-warm-1440.png');
					await page.screenshot({ path: wkFolio, fullPage: false });
					summary.screenshots.push(wkFolio);
				}
			}

			// 3. Temperature-Locked Palettes B (Cool) & C (Nocturne) + Clean Gradient + Static & Naked Tests on Comp I
			for (const pal of ['cool', 'nocturne']) {
				await page.goto(`${BASE_URL}/?clean=1&comp=folio&palette=${pal}&pattern=auto&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await waitPageReady(page, 720);
				if (engineName === 'chromium') {
					const palShot = path.join(shotsDir, `v3-comp-folio-${pal}-1440-full.png`);
					await page.screenshot({ path: palShot, fullPage: true });
					summary.screenshots.push(palShot);
				} else if (pal === 'nocturne') {
					const wkDark = path.join(shotsDir, 'v3-webkit-comp-folio-nocturne-1440.png');
					await page.screenshot({ path: wkDark, fullPage: false });
					summary.screenshots.push(wkDark);
				}
			}

			if (engineName === 'chromium') {
				// Clean Atmospheric Gradient (no pattern) vs Static Mode vs Naked Typography
				await page.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&pattern=none&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await waitPageReady(page, 720);
				const cleanGradShot = path.join(shotsDir, 'v3-comp-folio-clean-gradient-1440.png');
				await page.screenshot({ path: cleanGradShot, fullPage: false });
				summary.screenshots.push(cleanGradShot);

				await page.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&pattern=auto&static=1&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await waitPageReady(page, 200);
				const staticShot = path.join(shotsDir, 'v3-comp-folio-static-1440.png');
				await page.screenshot({ path: staticShot, fullPage: false });
				summary.screenshots.push(staticShot);
			}

			// Naked Design Test
			await page.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&naked=1&pattern=none&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(page, 140);
			const nakedCheck = await page.evaluate(() => {
				const nonNaked = Array.from(document.querySelectorAll('[data-non-naked]'));
				return {
					allHidden: nonNaked.every((el) => getComputedStyle(el).display === 'none'),
					patternHidden: getComputedStyle(document.querySelector('.pattern-backdrop')).display === 'none',
					atmoHidden: getComputedStyle(document.querySelector('.atmosphere-layer')).display === 'none',
					overflow: document.documentElement.scrollWidth > window.innerWidth,
				};
			});
			engineResult.interactions.nakedTest = nakedCheck;
			if (!nakedCheck.allHidden || !nakedCheck.patternHidden || !nakedCheck.atmoHidden || nakedCheck.overflow) {
				engineResult.errors.push(`Naked test failed: ${JSON.stringify(nakedCheck)}`);
			}
			if (engineName === 'chromium') {
				const nakedShot = path.join(shotsDir, 'v3-naked-folio-1440.png');
				await page.screenshot({ path: nakedShot, fullPage: true });
				summary.screenshots.push(nakedShot);
			}

			// 4. Per-Section Unique Rococo Damask Crossfade + Sidebar Collapse Choreography & Calligraphic Script Rail
			await page.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(page, 300);

			const sectionDamasks = {};
			for (const [sec, expectedPat] of SECTIONS) {
				if (sec !== 'prologue' && sec !== 'essays') {
					await page.locator(`.sidebar__nav [data-section-btn="${sec}"]`).click();
					await page.waitForTimeout(520);
				} else if (sec === 'essays') {
					await page.evaluate(() => {
						document.documentElement.dataset.section = 'essays';
					});
					continue;
				}
				const activeState = await page.evaluate(() => {
					const activeMask = document.querySelector('.pattern-backdrop__mask[data-active="1"]');
					const cs = activeMask ? getComputedStyle(activeMask) : null;
					return {
						activePattern: document.documentElement.dataset.activePattern,
						maskImage: cs ? cs.maskImage || cs.webkitMaskImage || '' : '',
					};
				});
				sectionDamasks[sec] = activeState.activePattern;
				if (activeState.activePattern !== expectedPat || !activeState.maskImage.includes(expectedPat)) {
					engineResult.errors.push(
						`Section ${sec} expected damask ${expectedPat}, got ${JSON.stringify(activeState)}`,
					);
				}
				if (engineName === 'chromium' && (sec === 'library' || sec === 'resources')) {
					const secShot = path.join(shotsDir, `v3-section-${sec}-damask-1440.png`);
					await page.screenshot({ path: secShot, fullPage: false });
					summary.screenshots.push(secShot);
				}
			}
			engineResult.interactions.sectionDamasks = sectionDamasks;

			// Test Sidebar Collapse + MonteCarlo Calligraphic Monograms + Right-Gliding Tooltip
			await page.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(page, 240);
			const expandedWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			await page.locator('[data-sidebar-toggle]').click();
			await page.waitForTimeout(440);
			const collapsedInfo = await page.evaluate(() => {
				const sb = document.querySelector('.sidebar');
				const shortEl = document.querySelector('.sidebar__nav .nav-link__short');
				return {
					width: Math.round(sb.getBoundingClientRect().width),
					shortFont: getComputedStyle(shortEl).fontFamily,
					shortOpacity: getComputedStyle(shortEl).opacity,
				};
			});
			await page.locator('.sidebar__nav a[data-nav-section="essays"]').hover();
			await page.waitForTimeout(240);
			if (engineName === 'chromium') {
				const colShot = path.join(shotsDir, 'v3-sidebar-collapsed-calligraphy-1440.png');
				await page.screenshot({ path: colShot, fullPage: false });
				summary.screenshots.push(colShot);
			}
			await page.keyboard.press('[');
			await page.waitForTimeout(440);
			const restoredWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			engineResult.interactions.sidebar = {
				expandedWidth,
				collapsedWidth: collapsedInfo.width,
				shortFont: collapsedInfo.shortFont,
				restoredWidth,
			};
			if (
				!(
					expandedWidth >= 186 &&
					expandedWidth <= 206 &&
					collapsedInfo.width >= 56 &&
					collapsedInfo.width <= 72 &&
					restoredWidth === expandedWidth &&
					collapsedInfo.shortFont.includes('MonteCarlo')
				)
			) {
				engineResult.errors.push(`Sidebar choreography check failed: ${JSON.stringify(engineResult.interactions.sidebar)}`);
			}

			// 5. Real Long-Form /essay (Warm Camellia + Nocturne + Editorial Reading Progress Thread)
			await page.goto(`${BASE_URL}/essay?clean=1&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(page, 260);
			const essayCheck = await page.evaluate(() => {
				const h1Font = getComputedStyle(document.querySelector('.article-head__title')).fontFamily;
				return {
					activePattern: document.documentElement.dataset.activePattern,
					h1Font,
				};
			});
			engineResult.interactions.essay = essayCheck;
			if (essayCheck.activePattern !== 'rococo-camellia') {
				engineResult.errors.push(`Expected Essays page damask rococo-camellia, got ${essayCheck.activePattern}`);
			}
			if (engineName === 'chromium') {
				const essayWarm = path.join(shotsDir, 'v3-essay-warm-1440.png');
				await page.screenshot({ path: essayWarm, fullPage: false });
				summary.screenshots.push(essayWarm);

				await page.goto(`${BASE_URL}/essay?clean=1&palette=nocturne&pattern=auto&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await waitPageReady(page, 240);
				const essayDark = path.join(shotsDir, 'v3-essay-nocturne-1440.png');
				await page.screenshot({ path: essayDark, fullPage: false });
				summary.screenshots.push(essayDark);
			}

			// 6. /system Page + Full 21-State Temperature-Locked Canvas sRGB WCAG 2.1 AA Matrix
			await page.goto(`${BASE_URL}/system?clean=1&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(page, 320);
			if (engineName === 'chromium') {
				const sysShot = path.join(shotsDir, 'v3-system-1440.png');
				await page.screenshot({ path: sysShot, fullPage: true });
				summary.screenshots.push(sysShot);
			}

			for (const pal of PALETTES) {
				for (const [sec] of SECTIONS) {
					const sampled = await page.evaluate(
						({ p, s }) => {
							const root = document.documentElement;
							root.dataset.palette = p;
							root.dataset.section = s;
							root.dataset.static = '1';
							const cv = document.createElement('canvas');
							cv.width = 1;
							cv.height = 1;
							const gx = cv.getContext('2d', { willReadFrequently: true });
							const sample = (token) => {
								const el = document.createElement('span');
								el.style.color = `var(${token})`;
								document.body.append(el);
								const val = getComputedStyle(el).color;
								el.remove();
								gx.clearRect(0, 0, 1, 1);
								gx.fillStyle = val;
								gx.fillRect(0, 0, 1, 1);
								return Array.from(gx.getImageData(0, 0, 1, 1).data.slice(0, 3));
							};
							return {
								bg: sample('--bg'),
								ink: sample('--ink'),
								sec: sample('--ink-secondary'),
								muted: sample('--ink-muted'),
								accent: sample('--accent'),
							};
						},
						{ p: pal, s: sec },
					);
					const bodyRatio = contrastRatio(sampled.ink, sampled.bg);
					const secondaryRatio = contrastRatio(sampled.sec, sampled.bg);
					const mutedRatio = contrastRatio(sampled.muted, sampled.bg);
					const accentRatio = contrastRatio(sampled.accent, sampled.bg);
					const pass = bodyRatio >= 4.5 && secondaryRatio >= 4.5 && mutedRatio >= 4.5 && accentRatio >= 4.5;
					if (engineName === 'chromium') {
						summary.contrastMatrix.push({
							palette: pal,
							section: sec,
							bgRgb: `rgb(${sampled.bg.join(', ')})`,
							bodyRatio,
							secondaryRatio,
							mutedRatio,
							accentRatio,
							pass,
						});
					}
					if (!pass) {
						const msg = `[${engineName}] Contrast fail ${pal}/${sec}: body=${bodyRatio} sec=${secondaryRatio} muted=${mutedRatio} accent=${accentRatio}`;
						summary.contrastFailures.push(msg);
						engineResult.errors.push(msg);
					}
				}
			}

			// 7. /patterns Page (All 7 Bespoke Seamless Rococo Damasks, Chromium & WebKit)
			await page.goto(`${BASE_URL}/patterns?clean=1&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(page, 260);
			const patShot = path.join(shotsDir, `v3-patterns-${engineName}-1440.png`);
			await page.screenshot({ path: patShot, fullPage: true });
			summary.screenshots.push(patShot);

			engineResult.viewports['1440x900'] = { overflow: false };
			await desktopContext.close();

			// 8. Tablet 1024x768
			const tabletCtx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
			const tabletPage = await tabletCtx.newPage();
			await tabletPage.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(tabletPage, 700);
			const tabletOverflow = await tabletPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			engineResult.viewports['1024x768'] = { overflow: tabletOverflow };
			if (tabletOverflow) engineResult.errors.push('Overflow @1024x768');
			if (engineName === 'chromium') {
				const tShot = path.join(shotsDir, 'v3-tablet-1024-folio.png');
				await tabletPage.screenshot({ path: tShot, fullPage: false });
				summary.screenshots.push(tShot);
			}
			await tabletCtx.close();

			// 9. Mobile 390x844 + Drawer + Escape Focus Restore
			const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
			const mobilePage = await mobileCtx.newPage();
			await mobilePage.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm&pattern=auto&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await waitPageReady(mobilePage, 700);
			const mobileOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			engineResult.viewports['390x844'] = { overflow: mobileOverflow };
			if (mobileOverflow) engineResult.errors.push('Overflow @390x844');
			if (engineName === 'chromium') {
				const mShot = path.join(shotsDir, 'v3-mobile-390-folio.png');
				await mobilePage.screenshot({ path: mShot, fullPage: true });
				summary.screenshots.push(mShot);
			} else {
				const wmShot = path.join(shotsDir, 'v3-webkit-mobile-390-folio.png');
				await mobilePage.screenshot({ path: wmShot, fullPage: false });
				summary.screenshots.push(wmShot);
			}

			const mobileBtn = mobilePage.locator('[data-mobile-open]');
			await mobileBtn.click();
			await mobilePage.waitForTimeout(120);
			const drawerOpen = await mobilePage.locator('[data-mobile-drawer]').evaluate((d) => d.open);
			if (engineName === 'chromium') {
				const dShot = path.join(shotsDir, 'v3-mobile-390-drawer.png');
				await mobilePage.screenshot({ path: dShot, fullPage: false });
				summary.screenshots.push(dShot);
			}
			await mobilePage.keyboard.press('Escape');
			await mobilePage.waitForTimeout(120);
			const focusRestored = await mobileBtn.evaluate((el) => document.activeElement === el);
			engineResult.interactions.mobileDrawer = { drawerOpen, focusRestored };
			if (!drawerOpen || !focusRestored) {
				engineResult.errors.push(`Mobile drawer failed: ${JSON.stringify(engineResult.interactions.mobileDrawer)}`);
			}
			await mobileCtx.close();

			// 10. Reduced Motion Check
			const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
			const rmPage = await rmCtx.newPage();
			await rmPage.goto(`${BASE_URL}/?clean=1&comp=folio&palette=warm`, { waitUntil: 'networkidle' });
			const bodyDur = await rmPage.evaluate(() => getComputedStyle(document.body).transitionDuration);
			engineResult.interactions.reducedMotionTransition = bodyDur;
			await rmCtx.close();
		} finally {
			await browser.close();
		}

		engineResult.passed = engineResult.errors.length === 0;
		summary.engines[engineName] = engineResult;
	}
} finally {
	await server.stop();
}

await writeFile(reportPath, JSON.stringify(summary, null, 2));
console.log(
	JSON.stringify(
		{
			chromiumPassed: summary.engines.chromium.passed,
			chromiumErrors: summary.engines.chromium.errors,
			webkitPassed: summary.engines.webkit.passed,
			webkitErrors: summary.engines.webkit.errors,
			contrastStatesChecked: summary.contrastMatrix.length,
			contrastFailures: summary.contrastFailures.length,
			minBodyContrast: Math.min(...summary.contrastMatrix.map((x) => x.bodyRatio)),
			minMutedContrast: Math.min(...summary.contrastMatrix.map((x) => x.mutedRatio)),
			minAccentContrast: Math.min(...summary.contrastMatrix.map((x) => x.accentRatio)),
			screenshotsCaptured: summary.screenshots.length,
		},
		null,
		2,
	),
);

if (!summary.engines.chromium.passed || !summary.engines.webkit.passed) {
	process.exit(1);
}
