import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dev } from 'astro';
import { chromium, webkit } from 'playwright';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const labRoot = path.join(repoRoot, 'design-lab');
const shotsDir = path.join(repoRoot, '.tmp', 'design-lab-v2-shots');
const reportPath = path.join(repoRoot, '.tmp', 'design-lab-p1-v2-report.json');
const PORT = 4331;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const DIRECTIONS = ['editorial', 'stone', 'nocturne'];
const SECTIONS = ['prologue', 'essays', 'gallery', 'library', 'resources', 'salon', 'links'];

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

			// 1. Verify brand masks, featured art & painted Rococo seamless patterns return HTTP 200
			for (const assetPath of [
				'/brand/telysta-silhouette-clean.png',
				'/brand/telysta-profile-mark.png',
				'/featured/weiser-artnouveau.webp',
				'/patterns/rococo-filigree.webp',
				'/patterns/rococo-camellia.webp',
				'/patterns/wind-paper.svg',
			]) {
				const resp = await page.request.get(`${BASE_URL}${assetPath}`);
				engineResult.assets[assetPath] = resp.status();
				if (resp.status() !== 200) engineResult.errors.push(`Asset ${assetPath} returned ${resp.status()}`);
			}

			// 2. Mandatory Naked Design Test (Zero OC/featured images, zero gradients, zero patterns, zero animations)
			await page.goto(`${BASE_URL}/?clean=1&naked=1&direction=editorial&pattern=none&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await page.evaluate(() => document.fonts.ready);
			await page.waitForTimeout(120);
			const nakedCheck = await page.evaluate(() => {
				const nonNaked = Array.from(document.querySelectorAll('[data-non-naked]'));
				const allHidden = nonNaked.every((el) => getComputedStyle(el).display === 'none');
				const patternHidden = getComputedStyle(document.querySelector('.pattern-backdrop')).display === 'none';
				const atmoHidden = getComputedStyle(document.querySelector('.atmosphere-layer')).display === 'none';
				return {
					allHidden,
					patternHidden,
					atmoHidden,
					overflow: document.documentElement.scrollWidth > window.innerWidth,
				};
			});
			engineResult.interactions.nakedTest = nakedCheck;
			if (!nakedCheck.allHidden || !nakedCheck.patternHidden || !nakedCheck.atmoHidden || nakedCheck.overflow) {
				engineResult.errors.push(`Naked test failed: ${JSON.stringify(nakedCheck)}`);
			}
			if (engineName === 'chromium') {
				const file = path.join(shotsDir, 'v2-naked-editorial-1440.png');
				await page.screenshot({ path: file, fullPage: true });
				summary.screenshots.push(file);
			}

			// 3. All 3 Directions with Soft Atmospheric Gradients + Whisper Painted Rococo Filigree on Prologue & Essay
			for (const dir of DIRECTIONS) {
				const defaultPat = dir === 'stone' ? 'rococo-filigree' : dir === 'nocturne' ? 'rococo-camellia' : 'rococo-filigree';
				await page.goto(`${BASE_URL}/?clean=1&direction=${dir}&pattern=${defaultPat}&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await page.evaluate(async () => {
					await document.fonts.ready;
					await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
				});
				await page.waitForTimeout(180);

				const pageCheck = await page.evaluate(() => {
					const imgs = Array.from(document.querySelectorAll('img'));
					const broken = imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src);
					const navLinks = Array.from(document.querySelectorAll('.sidebar__nav .nav-link__full')).map((el) =>
						el.textContent?.trim(),
					);
					const hasCjkInNav = navLinks.some((t) => /[\u4e00-\u9fff]/.test(t || ''));
					const navIcons = document.querySelectorAll('.sidebar__nav svg').length;
					return {
						overflow: document.documentElement.scrollWidth > window.innerWidth,
						broken,
						hasCjkInNav,
						navIcons,
					};
				});
				if (pageCheck.overflow) engineResult.errors.push(`Overflow on / (${dir}) @1440`);
				if (pageCheck.broken.length) engineResult.errors.push(`Broken images on / (${dir}): ${pageCheck.broken.join(', ')}`);
				if (pageCheck.hasCjkInNav || pageCheck.navIcons > 0) {
					engineResult.errors.push(`Nav purity violated on ${dir}`);
				}

				if (engineName === 'chromium') {
					const homeShot = path.join(shotsDir, `v2-home-${dir}-1440.png`);
					await page.screenshot({ path: homeShot, fullPage: true });
					summary.screenshots.push(homeShot);

					await page.goto(`${BASE_URL}/essay?clean=1&direction=${dir}&pattern=${defaultPat}&logo=silhouette`, {
						waitUntil: 'networkidle',
					});
					await page.evaluate(() => document.fonts.ready);
					await page.waitForTimeout(140);
					const essayShot = path.join(shotsDir, `v2-essay-${dir}-1440.png`);
					await page.screenshot({ path: essayShot, fullPage: false });
					summary.screenshots.push(essayShot);
				} else if (dir === 'editorial' || dir === 'nocturne') {
					const wkHome = path.join(shotsDir, `v2-webkit-home-${dir}-1440.png`);
					await page.screenshot({ path: wkHome, fullPage: false });
					summary.screenshots.push(wkHome);
				}
			}

			// 4. Explicit Side-by-Side Zero-Pattern vs Rococo Camellia comparison on Editorial Prologue
			if (engineName === 'chromium') {
				await page.goto(`${BASE_URL}/?clean=1&direction=editorial&pattern=none&logo=silhouette`, { waitUntil: 'networkidle' });
				await page.evaluate(async () => {
					await document.fonts.ready;
					await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
				});
				await page.waitForTimeout(140);
				const zeroPat = path.join(shotsDir, 'v2-home-editorial-nopattern-1440.png');
				await page.screenshot({ path: zeroPat, fullPage: false });
				summary.screenshots.push(zeroPat);

				await page.goto(`${BASE_URL}/?clean=1&direction=editorial&pattern=rococo-camellia&logo=silhouette`, {
					waitUntil: 'networkidle',
				});
				await page.evaluate(async () => {
					await document.fonts.ready;
					await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
				});
				await page.waitForTimeout(140);
				const camShot = path.join(shotsDir, 'v2-home-editorial-camellia-1440.png');
				await page.screenshot({ path: camShot, fullPage: false });
				summary.screenshots.push(camShot);
			}

			// 5. Patterns Page (Chromium & WebKit)
			await page.goto(`${BASE_URL}/patterns?clean=1&direction=editorial&pattern=rococo-filigree&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await page.evaluate(() => document.fonts.ready);
			await page.waitForTimeout(160);
			const maskApplied = await page.evaluate(() => {
				const el = document.querySelector('.pattern-backdrop__mask');
				if (!el) return false;
				const cs = getComputedStyle(el);
				return (cs.maskImage || cs.webkitMaskImage || '').includes('rococo-filigree');
			});
			engineResult.interactions.patternMaskApplied = maskApplied;
			if (!maskApplied) engineResult.errors.push(`Painted Rococo mask-image not applied in ${engineName}`);
			const patShot = path.join(shotsDir, `v2-patterns-${engineName}-1440.png`);
			await page.screenshot({ path: patShot, fullPage: true });
			summary.screenshots.push(patShot);

			// 6. Identity Page & Full 21-State Canvas sRGB WCAG Matrix
			await page.goto(`${BASE_URL}/identity?clean=1&direction=editorial&pattern=rococo-filigree&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await page.evaluate(() => document.fonts.ready);
			await page.waitForTimeout(260);
			if (engineName === 'chromium') {
				const idShot = path.join(shotsDir, 'v2-identity-editorial-1440.png');
				await page.screenshot({ path: idShot, fullPage: true });
				summary.screenshots.push(idShot);
			}

			for (const dir of DIRECTIONS) {
				for (const sec of SECTIONS) {
					const sampled = await page.evaluate(
						({ d, s }) => {
							const root = document.documentElement;
							root.dataset.direction = d;
							root.dataset.section = s;
							root.dataset.naked = '1';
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
						{ d: dir, s: sec },
					);
					const bodyRatio = contrastRatio(sampled.ink, sampled.bg);
					const secondaryRatio = contrastRatio(sampled.sec, sampled.bg);
					const mutedRatio = contrastRatio(sampled.muted, sampled.bg);
					const accentRatio = contrastRatio(sampled.accent, sampled.bg);
					const pass = bodyRatio >= 4.5 && secondaryRatio >= 4.5 && mutedRatio >= 4.5 && accentRatio >= 4.5;
					if (engineName === 'chromium') {
						summary.contrastMatrix.push({
							direction: dir,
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
						const msg = `[${engineName}] Contrast fail ${dir}/${sec}: body=${bodyRatio} sec=${secondaryRatio} muted=${mutedRatio} accent=${accentRatio}`;
						summary.contrastFailures.push(msg);
						engineResult.errors.push(msg);
					}
				}
			}

			// 7. Sidebar Collapse / Expand & '[' Keyboard Shortcut
			await page.goto(`${BASE_URL}/?direction=editorial&pattern=rococo-filigree&logo=silhouette`, { waitUntil: 'networkidle' });
			const expandedWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			await page.locator('[data-sidebar-toggle]').click();
			await page.waitForTimeout(280);
			const collapsedWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			if (engineName === 'chromium') {
				const colShot = path.join(shotsDir, 'v2-sidebar-collapsed-1440.png');
				await page.screenshot({ path: colShot, fullPage: false });
				summary.screenshots.push(colShot);
			}
			await page.keyboard.press('[');
			await page.waitForTimeout(280);
			const restoredWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			engineResult.interactions.sidebar = { expandedWidth, collapsedWidth, restoredWidth };
			if (!(expandedWidth <= 210 && expandedWidth >= 180 && collapsedWidth <= 64 && restoredWidth === expandedWidth)) {
				engineResult.errors.push(`Sidebar widths unexpected: ${JSON.stringify(engineResult.interactions.sidebar)}`);
			}

			engineResult.viewports['1440x900'] = { overflow: false };
			await desktopContext.close();

			// 8. Tablet 1024x768
			const tabletCtx = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
			const tabletPage = await tabletCtx.newPage();
			await tabletPage.goto(`${BASE_URL}/?clean=1&direction=editorial&pattern=rococo-filigree&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await tabletPage.evaluate(async () => {
				await document.fonts.ready;
				await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
			});
			const tabletOverflow = await tabletPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			engineResult.viewports['1024x768'] = { overflow: tabletOverflow };
			if (tabletOverflow) engineResult.errors.push('Overflow @1024x768');
			if (engineName === 'chromium') {
				const tShot = path.join(shotsDir, 'v2-tablet-1024-editorial.png');
				await tabletPage.screenshot({ path: tShot, fullPage: false });
				summary.screenshots.push(tShot);
			}
			await tabletCtx.close();

			// 9. Mobile 390x844 + Drawer + Escape Focus Restore
			const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
			const mobilePage = await mobileCtx.newPage();
			await mobilePage.goto(`${BASE_URL}/?clean=1&direction=editorial&pattern=rococo-filigree&logo=silhouette`, {
				waitUntil: 'networkidle',
			});
			await mobilePage.evaluate(async () => {
				await document.fonts.ready;
				await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => {})));
			});
			await mobilePage.waitForTimeout(140);
			const mobileOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			engineResult.viewports['390x844'] = { overflow: mobileOverflow };
			if (mobileOverflow) engineResult.errors.push('Overflow @390x844');
			if (engineName === 'chromium') {
				const mShot = path.join(shotsDir, 'v2-mobile-390-editorial.png');
				await mobilePage.screenshot({ path: mShot, fullPage: true });
				summary.screenshots.push(mShot);
			} else {
				const wmShot = path.join(shotsDir, 'v2-webkit-mobile-390-editorial.png');
				await mobilePage.screenshot({ path: wmShot, fullPage: false });
				summary.screenshots.push(wmShot);
			}

			const mobileBtn = mobilePage.locator('[data-mobile-open]');
			await mobileBtn.click();
			await mobilePage.waitForTimeout(100);
			const drawerOpen = await mobilePage.locator('[data-mobile-drawer]').evaluate((d) => d.open);
			if (engineName === 'chromium') {
				const dShot = path.join(shotsDir, 'v2-mobile-390-drawer.png');
				await mobilePage.screenshot({ path: dShot, fullPage: false });
				summary.screenshots.push(dShot);
			}
			await mobilePage.keyboard.press('Escape');
			await mobilePage.waitForTimeout(100);
			const focusRestored = await mobileBtn.evaluate((el) => document.activeElement === el);
			engineResult.interactions.mobileDrawer = { drawerOpen, focusRestored };
			if (!drawerOpen || !focusRestored) {
				engineResult.errors.push(`Mobile drawer failed: ${JSON.stringify(engineResult.interactions.mobileDrawer)}`);
			}
			await mobileCtx.close();

			// 10. Reduced Motion Check
			const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
			const rmPage = await rmCtx.newPage();
			await rmPage.goto(`${BASE_URL}/?clean=1&direction=editorial`, { waitUntil: 'networkidle' });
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
