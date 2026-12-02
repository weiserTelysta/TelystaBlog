import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'astro';
import { chromium } from 'playwright';

const repoRoot = process.cwd();
const shotsDir = path.join(repoRoot, '.tmp/design-lab-scenario-b');

fs.rmSync(shotsDir, { recursive: true, force: true });
fs.mkdirSync(shotsDir, { recursive: true });

function buildWithEnv(extraEnv = {}) {
	execSync('npx astro build --root design-lab', {
		cwd: repoRoot,
		env: { ...process.env, ...extraEnv },
		stdio: 'pipe',
	});
}

const errors = [];

// ============================================================================
// PART 1 — SCENARIO B: 2 Heterogeneous Resources (Quintessence + Coverless Vocaloid)
// ============================================================================
buildWithEnv({ LAB_SCENARIO_B_VOCALOID: '1', LAB_SCENARIO_C_MANY: '' });

const serverB = await preview({
	root: path.join(repoRoot, 'design-lab'),
	server: { host: '127.0.0.1', port: 4336 },
});

try {
	const browser = await chromium.launch();
	try {
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
		const page = await ctx.newPage();

		await page.goto('http://127.0.0.1:4336/resources?clean=1', { waitUntil: 'networkidle' });
		await page.evaluate(() => document.fonts?.ready);
		await page.waitForTimeout(240);

		const indexStateB = await page.evaluate(() => {
			const cards = Array.from(document.querySelectorAll('[data-resource-card]'));
			const grid = document.querySelector('[data-resources-grid]');
			const gridW = grid ? grid.getBoundingClientRect().width : 1;
			const rects = cards.map((c) => c.getBoundingClientRect());
			const imprint = document.querySelector('[data-resource-card="vocaloid"] .res-folio-imprint');
			const imprintRect = imprint ? imprint.getBoundingClientRect() : { width: 0, height: 999 };
			return {
				slugs: cards.map((c) => c.getAttribute('data-resource-card')),
				verticalStack: rects.length === 2 ? rects[1].top > rects[0].bottom - 2 : false,
				bothFullWidth: rects.every((r) => Math.abs(r.width - gridW) < 2),
				compactFolioImprint: Boolean(imprint && imprintRect.width <= 96 && imprintRect.height <= 40),
				dockHidden: getComputedStyle(document.querySelector('.lab-dock') || document.body).display === 'none',
				overflow: document.documentElement.scrollWidth > window.innerWidth,
			};
		});
		if (
			indexStateB.slugs.length !== 2 ||
			indexStateB.slugs[0] !== 'quintessence' ||
			indexStateB.slugs[1] !== 'vocaloid' ||
			!indexStateB.verticalStack ||
			!indexStateB.bothFullWidth ||
			!indexStateB.compactFolioImprint ||
			!indexStateB.dockHidden ||
			indexStateB.overflow
		) {
			errors.push(`Scenario B /resources vertical archive failed: ${JSON.stringify(indexStateB)}`);
		}
		await page.screenshot({ path: path.join(shotsDir, 'scenario-b-resources-2items-1440x900.png'), fullPage: false });
		await page.screenshot({ path: path.join(shotsDir, 'scenario-b-resources-2items-full-1440.png'), fullPage: true });

		// Click Quintessence -> verify 4 volumes & DOCX links untouched
		await page.locator('[data-resource-card="quintessence"] a').click();
		await page.waitForLoadState('networkidle');
		const qVols = await page.locator('[data-volume-card]').count();
		if (qVols !== 4) errors.push(`Expected 4 volumes on quintessence detail, got ${qVols}`);

		// Go back to /resources, click Vocaloid -> verify independent Vocaloid detail with ZERO Quintessence content mixed in!
		await page.goto('http://127.0.0.1:4336/resources?clean=1', { waitUntil: 'networkidle' });
		await page.locator('[data-resource-card="vocaloid"] a').click();
		await page.waitForLoadState('networkidle');
		await page.waitForTimeout(200);
		const vocaloidCheck = await page.evaluate(() => {
			const txt = document.body.innerText;
			return {
				hasVocaloidTitle: txt.includes('Vocaloid 调校与工程资料集'),
				hasSections: txt.includes('发音辞典与音素对照') && txt.includes('基础工程模板'),
				mixedQuintessence: txt.includes('元素法典') || txt.includes('第一点五卷') || txt.includes('NovelAI'),
			};
		});
		if (!vocaloidCheck.hasVocaloidTitle || !vocaloidCheck.hasSections || vocaloidCheck.mixedQuintessence) {
			errors.push(`Scenario B Vocaloid isolation check failed: ${JSON.stringify(vocaloidCheck)}`);
		}
		await page.screenshot({ path: path.join(shotsDir, 'scenario-b-vocaloid-detail-1440x900.png') });
		await ctx.close();

		// Mobile 390x844 check for Scenario B
		const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
		const mPage = await mCtx.newPage();
		await mPage.goto('http://127.0.0.1:4336/resources?clean=1', { waitUntil: 'networkidle' });
		await mPage.waitForTimeout(220);
		const mCheck = await mPage.evaluate(() => {
			const cards = Array.from(document.querySelectorAll('[data-resource-card]'));
			const rects = cards.map((c) => c.getBoundingClientRect());
			return {
				stackedSingleCol: rects.length === 2 ? rects[1].top > rects[0].bottom - 2 : false,
				overflow: document.documentElement.scrollWidth > window.innerWidth,
			};
		});
		if (!mCheck.stackedSingleCol || mCheck.overflow) {
			errors.push(`Scenario B mobile single-column stack failed: ${JSON.stringify(mCheck)}`);
		}
		await mPage.screenshot({ path: path.join(shotsDir, 'scenario-b-resources-2items-390x844.png'), fullPage: true });
		await mCtx.close();
	} finally {
		await browser.close();
	}
} finally {
	await serverB.stop();
}

// ============================================================================
// PART 2 — SCENARIO C: 8 Heterogeneous Archive Records (Order & Rhythm Without Premature Search/Filter)
// ============================================================================
buildWithEnv({ LAB_SCENARIO_C_MANY: '1', LAB_SCENARIO_B_VOCALOID: '' });

const serverC = await preview({
	root: path.join(repoRoot, 'design-lab'),
	server: { host: '127.0.0.1', port: 4337 },
});

try {
	const browser = await chromium.launch();
	try {
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
		const page = await ctx.newPage();
		await page.goto('http://127.0.0.1:4337/resources?clean=1', { waitUntil: 'networkidle' });
		await page.evaluate(() => {
			document.querySelectorAll('.res-archive-plate img').forEach((img) => {
				img.loading = 'eager';
			});
		});
		await page.waitForTimeout(380);
		const checkC = await page.evaluate(() => {
			const cards = Array.from(document.querySelectorAll('[data-resource-card]'));
			const rects = cards.map((c) => c.getBoundingClientRect());
			let monotonic = true;
			for (let i = 1; i < rects.length; i++) {
				if (rects[i].top < rects[i - 1].bottom - 2) monotonic = false;
			}
			return {
				count: cards.length,
				monotonic,
				imprints: document.querySelectorAll('.res-folio-imprint').length,
				covers: document.querySelectorAll('.res-archive-plate img').length,
				hasPrematureFilterOrSearch:
					Boolean(document.querySelector('input[type="search"]')) || Boolean(document.querySelector('[data-res-cat]')),
				overflow: document.documentElement.scrollWidth > window.innerWidth,
			};
		});
		if (
			checkC.count !== 8 ||
			!checkC.monotonic ||
			checkC.imprints !== 3 ||
			checkC.covers !== 5 ||
			checkC.hasPrematureFilterOrSearch ||
			checkC.overflow
		) {
			errors.push(`Scenario C 8-resource scalability check failed: ${JSON.stringify(checkC)}`);
		}
		await page.screenshot({ path: path.join(shotsDir, 'scenario-c-resources-8items-1440x900.png'), fullPage: false });
		await page.evaluate(() => window.scrollTo(0, 860));
		await page.waitForTimeout(180);
		await page.screenshot({ path: path.join(shotsDir, 'scenario-c-resources-scrolled-1440x900.png'), fullPage: false });
		await page.evaluate(() => window.scrollTo(0, 0));
		await page.screenshot({ path: path.join(shotsDir, 'scenario-c-resources-8items-full-1440.png'), fullPage: true });
		await ctx.close();

		const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
		const mPage = await mCtx.newPage();
		await mPage.goto('http://127.0.0.1:4337/resources?clean=1', { waitUntil: 'networkidle' });
		await mPage.waitForTimeout(260);
		const mOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
		if (mOverflow) errors.push('Scenario C mobile horizontal overflow');
		await mPage.screenshot({ path: path.join(shotsDir, 'scenario-c-resources-8items-390x844.png'), fullPage: false });
		await mCtx.close();
	} finally {
		await browser.close();
	}
} finally {
	await serverC.stop();
}

// ============================================================================
// PART 3 — RESTORE CLEAN SCENARIO A BUILD (Zero Test Fixtures Persisted!)
// ============================================================================
buildWithEnv({ LAB_SCENARIO_B_VOCALOID: '', LAB_SCENARIO_C_MANY: '' });

console.log(JSON.stringify({ scenarioBC_Passed: errors.length === 0, errors }, null, 2));
if (errors.length > 0) process.exit(1);
