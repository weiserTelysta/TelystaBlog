import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dev } from 'astro';
import { chromium, webkit } from 'playwright';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const labRoot = path.join(repoRoot, 'design-lab');
const shotsDir = path.join(repoRoot, '.tmp', 'design-lab-shots');
const reportPath = path.join(repoRoot, '.tmp', 'design-lab-p1-report.json');
const PORT = 4331;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const DIRECTIONS = ['atelier', 'shoji', 'sanctuary', 'folio', 'nocturne'];
const SECTIONS = ['prologue', 'essays', 'gallery', 'library', 'resources', 'salon', 'links'];

function parseRgb(str) {
	const m = str.match(/[\d.]+/g);
	if (!m || m.length < 3) return [0, 0, 0];
	return [Number(m[0]), Number(m[1]), Number(m[2])];
}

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
			patterns: {},
		};

		try {
			// 1. Desktop 1440x900 checks & clean 5-direction captures
			const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
			const page = await desktopContext.newPage();
			page.on('pageerror', (err) => engineResult.errors.push(`pageerror: ${err.message}`));
			page.on('console', (msg) => {
				if (msg.type() === 'error') engineResult.errors.push(`console.error: ${msg.text()}`);
			});

			// 1A. Fair 5-direction captures (clean mode, identical real content & structure)
			for (const dir of DIRECTIONS) {
				await page.goto(`${BASE_URL}/?clean=1&direction=${dir}&section=prologue`, { waitUntil: 'networkidle' });
				await page.evaluate(() => document.fonts.ready);
				await page.waitForTimeout(120);

				const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
				const imgLoaded = await page.evaluate(() => {
					const img = document.querySelector('[data-oc-img]');
					return Boolean(img && img.complete && img.naturalWidth > 0);
				});
				if (overflow) engineResult.errors.push(`Horizontal overflow on ${dir} @1440`);
				if (!imgLoaded) engineResult.errors.push(`OC portrait failed to load on ${dir}`);

				if (engineName === 'chromium') {
					const file = path.join(shotsDir, `dir-${dir}-1440.png`);
					await page.screenshot({ path: file, fullPage: true });
					summary.screenshots.push(file);
				} else if (dir === 'atelier' || dir === 'nocturne') {
					const file = path.join(shotsDir, `webkit-dir-${dir}-1440.png`);
					await page.screenshot({ path: file, fullPage: false });
					summary.screenshots.push(file);
				}
			}

			// Capture Direction V (Nocturne) daylight study room on Essays section
			if (engineName === 'chromium') {
				await page.goto(`${BASE_URL}/?clean=1&direction=nocturne&section=essays`, { waitUntil: 'networkidle' });
				await page.evaluate(() => document.fonts.ready);
				await page.waitForTimeout(120);
				const file = path.join(shotsDir, 'dir-nocturne-essays-1440.png');
				await page.screenshot({ path: file, fullPage: true });
				summary.screenshots.push(file);
			}

			// 1B. Full 35-state WCAG 2.1 Real sRGB Contrast Matrix
			await page.goto(`${BASE_URL}/navigation?clean=1`, { waitUntil: 'networkidle' });
			await page.evaluate(() => document.fonts.ready);
			for (const dir of DIRECTIONS) {
				for (const sec of SECTIONS) {
					const colors = await page.evaluate(
						({ d, s }) => {
							const root = document.documentElement;
							root.dataset.direction = d;
							root.dataset.section = s;
							root.dataset.reducedMotion = '1';
							const probe = (token) => {
								const el = document.createElement('span');
								el.style.color = `var(${token})`;
								el.style.position = 'fixed';
								el.style.visibility = 'hidden';
								document.body.append(el);
								const val = getComputedStyle(el).color;
								el.remove();
								return val;
							};
							return {
								bg: probe('--surface-bg'),
								ink: probe('--ink'),
								muted: probe('--ink-muted'),
								accent: probe('--accent'),
							};
						},
						{ d: dir, s: sec },
					);
					const bgRgb = parseRgb(colors.bg);
					const bodyRatio = contrastRatio(parseRgb(colors.ink), bgRgb);
					const mutedRatio = contrastRatio(parseRgb(colors.muted), bgRgb);
					const accentRatio = contrastRatio(parseRgb(colors.accent), bgRgb);
					const pass = bodyRatio >= 4.5 && mutedRatio >= 4.5 && accentRatio >= 4.5;
					if (engineName === 'chromium') {
						summary.contrastMatrix.push({ direction: dir, section: sec, bg: colors.bg, bodyRatio, mutedRatio, accentRatio, pass });
					}
					if (!pass) {
						const msg = `[${engineName}] Contrast fail ${dir}/${sec}: body=${bodyRatio} muted=${mutedRatio} accent=${accentRatio}`;
						summary.contrastFailures.push(msg);
						engineResult.errors.push(msg);
					}
				}
			}

			// 1C. Interactive Sidebar Collapse/Expand + '[' shortcut + 5-OC Switcher
			await page.goto(`${BASE_URL}/?direction=atelier&section=prologue`, { waitUntil: 'networkidle' });
			const expandedWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			await page.locator('[data-sidebar-toggle]').click();
			await page.waitForTimeout(340);
			const collapsedWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			if (engineName === 'chromium') {
				const file = path.join(shotsDir, 'nav-collapsed-1440.png');
				await page.screenshot({ path: file, fullPage: false });
				summary.screenshots.push(file);
			}
			await page.keyboard.press('[');
			await page.waitForTimeout(340);
			const restoredWidth = await page.locator('.sidebar').evaluate((el) => Math.round(el.getBoundingClientRect().width));
			engineResult.interactions.sidebar = { expandedWidth, collapsedWidth, restoredWidth };
			if (!(expandedWidth > 220 && collapsedWidth <= 80 && restoredWidth > 220)) {
				engineResult.errors.push(`Sidebar collapse widths unexpected: ${JSON.stringify(engineResult.interactions.sidebar)}`);
			}

			// Test clicking all 5 OC characters on stage
			const ocChecks = {};
			for (const id of ['rhaelysa', 'alice', 'mirelle', 'weiser', 'telysta']) {
				await page.locator(`[data-oc-select="${id}"]`).click();
				await page.waitForTimeout(260);
				const ok = await page.evaluate(() => {
					const img = document.querySelector('[data-oc-img]');
					return Boolean(img && img.complete && img.naturalWidth > 0);
				});
				ocChecks[id] = ok;
				if (!ok) engineResult.errors.push(`OC switch failed for ${id}`);
			}
			engineResult.interactions.ocSwitcher = ocChecks;

			// 1D. Seamless Pattern Lab verification (4 patterns, mask-image + inline SVG)
			const patternResponses = {};
			for (const pat of ['lattice', 'camellia', 'astrolabe', 'shippo']) {
				const resp = await page.request.get(`${BASE_URL}/patterns/${pat}.svg`);
				patternResponses[pat] = resp.status();
				if (resp.status() !== 200) engineResult.errors.push(`Pattern ${pat}.svg returned ${resp.status()}`);
			}
			await page.goto(`${BASE_URL}/patterns?clean=1&direction=atelier`, { waitUntil: 'networkidle' });
			await page.evaluate(() => document.fonts.ready);
			await page.waitForTimeout(120);
			const maskApplied = await page.evaluate(() => {
				const el = document.querySelector('.board-tile__mask');
				if (!el) return false;
				const cs = getComputedStyle(el);
				const maskVal = cs.maskImage || cs.webkitMaskImage || '';
				return maskVal.includes('.svg');
			});
			engineResult.patterns = { responses: patternResponses, maskApplied };
			if (!maskApplied) engineResult.errors.push(`mask-image not applied in ${engineName}`);
			const patShot = path.join(shotsDir, `patterns-${engineName}-1440.png`);
			await page.screenshot({ path: patShot, fullPage: true });
			summary.screenshots.push(patShot);

			// 1E. Stages & Navigation & Motion pages
			if (engineName === 'chromium') {
				await page.goto(`${BASE_URL}/stages?clean=1&direction=atelier`, { waitUntil: 'networkidle' });
				await page.waitForTimeout(150);
				const stagesShot = path.join(shotsDir, 'stages-1440.png');
				await page.screenshot({ path: stagesShot, fullPage: true });
				summary.screenshots.push(stagesShot);

				await page.goto(`${BASE_URL}/navigation?clean=1&direction=atelier`, { waitUntil: 'networkidle' });
				await page.waitForTimeout(150);
				const navShot = path.join(shotsDir, 'navigation-logo-1440.png');
				await page.screenshot({ path: navShot, fullPage: true });
				summary.screenshots.push(navShot);
			}

			// Test Motion page dialog focus restoration
			await page.goto(`${BASE_URL}/motion?clean=1`, { waitUntil: 'networkidle' });
			const openDialogBtn = page.locator('[data-open-demo-dialog]');
			await openDialogBtn.click();
			await page.waitForTimeout(80);
			const dialogOpen = await page.locator('[data-demo-dialog]').evaluate((d) => d.open);
			await page.keyboard.press('Escape');
			await page.waitForTimeout(80);
			const focusRestored = await openDialogBtn.evaluate((el) => document.activeElement === el);
			engineResult.interactions.motionDialog = { dialogOpen, focusRestored };
			if (!dialogOpen || !focusRestored) {
				engineResult.errors.push(`Motion dialog focus restore failed: ${JSON.stringify(engineResult.interactions.motionDialog)}`);
			}
			if (engineName === 'chromium') {
				const motionShot = path.join(shotsDir, 'motion-1440.png');
				await page.screenshot({ path: motionShot, fullPage: true });
				summary.screenshots.push(motionShot);
			}

			engineResult.viewports['1440x900'] = { overflow: false };
			await desktopContext.close();

			// 2. Tablet 1024x768
			const tabletContext = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });
			const tabletPage = await tabletContext.newPage();
			await tabletPage.goto(`${BASE_URL}/?clean=1&direction=atelier`, { waitUntil: 'networkidle' });
			const tabletOverflow = await tabletPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			engineResult.viewports['1024x768'] = { overflow: tabletOverflow };
			if (tabletOverflow) engineResult.errors.push('Horizontal overflow @1024x768');
			if (engineName === 'chromium') {
				const file = path.join(shotsDir, 'tablet-1024-atelier.png');
				await tabletPage.screenshot({ path: file, fullPage: false });
				summary.screenshots.push(file);
			}
			await tabletContext.close();

			// 3. Mobile 390x844 + focus-trapped drawer + Escape restoration
			const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
			const mobilePage = await mobileContext.newPage();
			await mobilePage.goto(`${BASE_URL}/?clean=1&direction=atelier`, { waitUntil: 'networkidle' });
			await mobilePage.evaluate(() => document.fonts.ready);
			await mobilePage.waitForTimeout(120);
			const mobileOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
			engineResult.viewports['390x844'] = { overflow: mobileOverflow };
			if (mobileOverflow) engineResult.errors.push('Horizontal overflow @390x844');
			if (engineName === 'chromium') {
				const file = path.join(shotsDir, 'mobile-390-atelier.png');
				await mobilePage.screenshot({ path: file, fullPage: true });
				summary.screenshots.push(file);
			} else {
				const file = path.join(shotsDir, 'webkit-mobile-390-atelier.png');
				await mobilePage.screenshot({ path: file, fullPage: false });
				summary.screenshots.push(file);
			}

			// Open mobile drawer & verify Escape restores focus
			const mobileTrigger = mobilePage.locator('[data-mobile-menu-open]');
			await mobileTrigger.click();
			await mobilePage.waitForTimeout(100);
			const drawerOpened = await mobilePage.locator('[data-mobile-drawer]').evaluate((d) => d.open);
			if (engineName === 'chromium') {
				const file = path.join(shotsDir, 'mobile-390-drawer.png');
				await mobilePage.screenshot({ path: file, fullPage: false });
				summary.screenshots.push(file);
			}
			await mobilePage.keyboard.press('Escape');
			await mobilePage.waitForTimeout(100);
			const mobileFocusRestored = await mobileTrigger.evaluate((el) => document.activeElement === el);
			engineResult.interactions.mobileDrawer = { drawerOpened, mobileFocusRestored };
			if (!drawerOpened || !mobileFocusRestored) {
				engineResult.errors.push(`Mobile drawer focus failed: ${JSON.stringify(engineResult.interactions.mobileDrawer)}`);
			}
			await mobileContext.close();

			// 4. Reduced Motion Media Query check
			const rmContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
			const rmPage = await rmContext.newPage();
			await rmPage.goto(`${BASE_URL}/?clean=1&direction=sanctuary&stage=archway`, { waitUntil: 'networkidle' });
			const orbitDur = await rmPage.locator('.oc-stage__orbit').evaluate((el) => getComputedStyle(el).animationDuration);
			engineResult.interactions.reducedMotionOrbitDuration = orbitDur;
			await rmContext.close();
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
console.log(JSON.stringify({
	chromiumPassed: summary.engines.chromium.passed,
	chromiumErrors: summary.engines.chromium.errors,
	webkitPassed: summary.engines.webkit.passed,
	webkitErrors: summary.engines.webkit.errors,
	contrastStatesChecked: summary.contrastMatrix.length,
	contrastFailures: summary.contrastFailures.length,
	screenshotsCaptured: summary.screenshots.length,
	minBodyContrast: Math.min(...summary.contrastMatrix.map((x) => x.bodyRatio)),
	minMutedContrast: Math.min(...summary.contrastMatrix.map((x) => x.mutedRatio)),
	minAccentContrast: Math.min(...summary.contrastMatrix.map((x) => x.accentRatio)),
}, null, 2));

if (!summary.engines.chromium.passed || !summary.engines.webkit.passed) {
	process.exit(1);
}
