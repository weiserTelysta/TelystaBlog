import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { preview } from 'astro';
import { expect } from '@playwright/test';
import { chromium, webkit } from 'playwright';

const PORT = 4334;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const repoRoot = process.cwd();
const shotsDir = path.join(repoRoot, '.tmp/design-lab-p2-after');

fs.rmSync(shotsDir, { recursive: true, force: true });
fs.mkdirSync(shotsDir, { recursive: true });

function checkDirectDownloadHead(urlStr) {
	return new Promise((resolve) => {
		const req = https.request(urlStr, { method: 'HEAD' }, (res) => {
			resolve({
				status: res.statusCode || 0,
				disposition: String(res.headers['content-disposition'] || ''),
				contentType: String(res.headers['content-type'] || ''),
			});
		});
		req.on('error', (err) => resolve({ status: 0, error: err.message }));
		req.end();
	});
}

async function waitImages(page, selector, timeoutMs = 6000) {
	await page
		.waitForFunction(
			(sel) => {
				const imgs = Array.from(document.querySelectorAll(sel));
				return imgs.length > 0 && imgs.slice(0, 16).every((img) => img.complete && img.naturalWidth > 0);
			},
			selector,
			{ timeout: timeoutMs },
		)
		.catch(() => {});
}

async function waitFonts(page, settleMs = 240) {
	await page.evaluate(() => document.fonts?.ready);
	await page.waitForTimeout(settleMs);
}

const report = {
	timestamp: new Date().toISOString(),
	viewportsTested: ['1440x900', '1024x768', '390x844'],
	downloadVerification: null,
	engines: {},
	screenshots: [],
};

const previewServer = await preview({
	root: path.join(repoRoot, 'design-lab'),
	server: { host: '127.0.0.1', port: PORT },
});

try {

	for (const [engineName, browserType] of [
		['chromium', chromium],
		['webkit', webkit],
	]) {
		const browser = await browserType.launch();
		const engineRes = {
			passed: true,
			consoleErrors: [],
			pageErrors: [],
			checks: {},
			errors: [],
		};

		try {
			const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
			const page = await context.newPage();

			page.on('console', (msg) => {
				if (msg.type() === 'error') {
					const text = msg.text();
					// Ignore expected local 127.0.0.1 CORS block when testing R2 binary fetch on /library/read and transient remote R2 503s
					if (
						!text.includes('library-files.telysta.com') &&
						!text.includes('Access-Control-Allow-Origin') &&
						!text.includes('403') &&
						!text.includes('status of 503')
					) {
						engineRes.consoleErrors.push(text);
					}
				}
			});
			page.on('pageerror', (err) => engineRes.pageErrors.push(err.message));

			// 0. Poison localStorage with stale single-pattern ('rococo-lily') to prove the bug fix works!
			await page.goto(`${BASE_URL}/?clean=1`, { waitUntil: 'domcontentloaded' });
			await page.evaluate(() => localStorage.setItem('vt.v3.pattern', 'rococo-lily'));

			// 1. Check all 7 sections have distinct independent background damasks AND identical H1 (x, y) title coordinates!
			const expectedPatterns = {
				'/': 'rococo-filigree',
				'/essays': 'rococo-camellia',
				'/series': 'rococo-trellis',
				'/gallery': 'rococo-lily',
				'/library': 'rococo-acanthus',
				'/resources': 'rococo-celestial',
				'/about': 'rococo-porcelain',
			};
			const actualPatterns = {};
			const h1Coords = {};
			for (const [route, expected] of Object.entries(expectedPatterns)) {
				await page.goto(`${BASE_URL}${route}?clean=1`, { waitUntil: 'domcontentloaded' });
				await waitFonts(page, 180);
				const routeInfo = await page.evaluate(() => {
					const h1 = document.querySelector('main h1');
					const rect = h1 ? h1.getBoundingClientRect() : { x: -999, y: -999 };
					return {
						active: document.documentElement.dataset.activePattern,
						x: Math.round(rect.x),
						y: Math.round(rect.y),
					};
				});
				actualPatterns[route] = routeInfo.active;
				h1Coords[route] = { x: routeInfo.x, y: routeInfo.y };
				if (routeInfo.active !== expected) {
					engineRes.errors.push(`Pattern mismatch on ${route}: expected ${expected}, got ${routeInfo.active}`);
				}
			}
			const xs = Object.values(h1Coords).map((c) => c.x);
			const ys = Object.values(h1Coords).map((c) => c.y);
			const maxH1XDiff = Math.max(...xs) - Math.min(...xs);
			const maxH1YDiff = Math.max(...ys) - Math.min(...ys);
			engineRes.checks.sectionPatterns = actualPatterns;
			engineRes.checks.h1Alignment = { coords: h1Coords, maxH1XDiff, maxH1YDiff };
			if (maxH1XDiff > 1 || maxH1YDiff > 1) {
				engineRes.errors.push(`H1 position drifted across routes: ${JSON.stringify(engineRes.checks.h1Alignment)}`);
			}

			// 2. Prologue (1440x900): Feathered OC Stage, Left Latest Essay + Right Curated Milestone Queue (Zero Gallery Preview), Clean Daily 3 Books
			await page.goto(`${BASE_URL}/?clean=1`, { waitUntil: 'domcontentloaded' });
			await page.evaluate(() => {
				document.querySelectorAll('.daily-book__cover img').forEach((img) => {
					img.loading = 'eager';
				});
			});
			await waitImages(page, '.prologue-oc__slide.is-active img');
			await waitImages(page, '.daily-book__cover img');
			await waitFonts(page, 260);

			const prologueCheck = await page.evaluate(async () => {
				const bodyText = document.body.innerText;
				const bulletinRows = Array.from(document.querySelectorAll('[data-bulletin-item]'));
				const bulletinKinds = new Set(bulletinRows.map((r) => r.getAttribute('data-bulletin-kind')));
				const apiRes = await fetch('/api/site-bulletin.json');
				const apiJson = apiRes.ok ? await apiRes.json() : null;
				return {
					overflow: document.documentElement.scrollWidth > window.innerWidth,
					ocSlides: document.querySelectorAll('[data-oc-slide]').length,
					essayLinksInSection: document.querySelectorAll('.prologue-essay').length,
					latestEssayTitle: document.querySelector('.prologue-essay__title')?.textContent?.trim() || '',
					hasGalleryPreviewSection: Boolean(document.querySelector('[data-prologue-gallery]')),
					bulletinCount: bulletinRows.length,
					hasMultiChannelMilestones:
						bulletinKinds.has('essay') && (bulletinKinds.has('library') || bulletinKinds.has('gallery')),
					apiQueueOk: Boolean(apiJson && Array.isArray(apiJson.items) && apiJson.items.length === 5),
					dailyBooksCount: document.querySelectorAll('.daily-book').length,
					booksHeading: document.querySelector('#prologue-books-heading')?.textContent?.trim() || '',
					latestEssaySummary: document.querySelector('.prologue-essay__summary')?.textContent?.trim() || '',
					hasReadMoreClutter: bodyText.includes('阅读全文') || bodyText.includes('每日三书'),
					hasRedundantBeijingSub: bodyText.includes('每日自 1,027 册'),
					hasRedundantLibLink: bodyText.includes('进入图书室'),
					hasSeriesInSidebar: Boolean(document.querySelector('.sidebar__nav [data-nav-section="series"]')),
				};
			});
			engineRes.checks.prologue = prologueCheck;
			if (
				prologueCheck.overflow ||
				prologueCheck.ocSlides !== 7 ||
				prologueCheck.essayLinksInSection !== 1 ||
				!prologueCheck.latestEssayTitle.includes('人类完蛋啦') ||
				!prologueCheck.latestEssaySummary.startsWith('（说了一些嘲讽的话）') ||
				prologueCheck.booksHeading !== '每日书籍' ||
				prologueCheck.hasReadMoreClutter ||
				prologueCheck.hasGalleryPreviewSection ||
				prologueCheck.bulletinCount !== 5 ||
				!prologueCheck.hasMultiChannelMilestones ||
				!prologueCheck.apiQueueOk ||
				prologueCheck.dailyBooksCount !== 3 ||
				prologueCheck.hasRedundantBeijingSub ||
				prologueCheck.hasRedundantLibLink ||
				!prologueCheck.hasSeriesInSidebar
			) {
				engineRes.errors.push(`Prologue check failed: ${JSON.stringify(prologueCheck)}`);
			}

			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-prologue-1440.png');
				await page.screenshot({ path: f, fullPage: true });
				report.screenshots.push(f);
				const fHero = path.join(shotsDir, 'after-prologue-viewport-1440x900.png');
				await page.screenshot({ path: fHero, fullPage: false });
				report.screenshots.push(fHero);
			} else {
				const f = path.join(shotsDir, 'webkit-prologue-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}

			const sidebar = page.locator('.sidebar__brand-link');
			const expandedBrand = sidebar.locator('.brand-mark__b-full');
			const collapsedBrand = sidebar.locator('.brand-mark__b-mini');
			await expect(expandedBrand).toHaveCSS('opacity', '1');
			await expect(expandedBrand.locator('.brand-mark__b-art')).toHaveCSS('mask-image', /telysta-silhouette-clean\.png/);
			await expect(expandedBrand.locator('.brand-mark__b-word')).toHaveCSS('font-family', /MonteCarlo/);
			await page.locator('[data-sidebar-toggle]').click();
			await expect(expandedBrand).toHaveCSS('opacity', '0');
			await expect(collapsedBrand).toHaveCSS('opacity', '1');
			await expect(collapsedBrand).toHaveCSS('mask-image', /telysta-profile-mark\.png/);
			await page.locator('[data-sidebar-toggle]').click();
			await expect(expandedBrand).toHaveCSS('opacity', '1');

			// The caption appears over the portrait on hover and tracks the decoded artwork.
			const caption = page.locator('[data-oc-caption]');
			const portrait = page.locator('[data-oc-switch]');
			await page.mouse.move(0, 0);
			await expect(caption).toHaveCSS('opacity', '0');
			await portrait.hover();
			await expect(caption).toHaveCSS('opacity', '1');
			const previousName = await caption.textContent();
			await portrait.click();
			await page.waitForFunction((name) => {
				const current = document.querySelector('.prologue-oc__slide.is-active')?.getAttribute('data-oc-name');
				return current && current !== name && document.querySelector('[data-oc-caption]')?.textContent === current;
			}, previousName);
			await page.mouse.move(0, 0);
			await expect(caption).toHaveCSS('opacity', '0');

			// 3. Essays (/essays & /essays/[slug]): OS Shortcut Search, No Tag/Series Clutter, Opening Prose, Whole-Card Click, Collapsible Scroll-Spy TOC, Series Footer & Vertical Back-to-Top
			await page.goto(`${BASE_URL}/essays?clean=1`, { waitUntil: 'domcontentloaded' });
			await waitFonts(page, 240);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-essays-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const essaysDomCheck = await page.evaluate(() => {
				const kbdText = document.querySelector('[data-search-kbd]')?.textContent?.trim() || '';
				const firstExcerpt = document.querySelector('.essay-card__excerpt')?.textContent?.trim() || '';
				const firstCardText = document.querySelector('.essay-card')?.textContent || '';
				const timelineWidth = Math.round(document.querySelector('.essays-timeline')?.getBoundingClientRect().width || 9999);
				const bttLabel = document.querySelector('.back-to-top__label');
				const bttMark = document.querySelector('.back-to-top__mark');
				return {
					hasRedundantSub: document.body.innerText.includes('共收录 23 篇'),
					hasTagFilterClutter: Boolean(document.querySelector('[data-tags-drawer]')),
					hasSeriesFilterClutter: Boolean(document.querySelector('[data-series-select]')),
					hasShortcutBadge: kbdText === '⌘ K' || kbdText === 'Ctrl K',
					usesOpeningProseNotMetaSummary:
						firstExcerpt.startsWith('（说了一些嘲讽的话）') &&
						!firstExcerpt.includes('一篇关于技术、无力感和人类能否相互理解的随笔'),
					airyTimelineWidth: timelineWidth,
					hasCardMetaClutter: firstCardText.includes('随笔与思考') || firstCardText.includes('#AI'),
					totalPosts: document.querySelectorAll('[data-essay-item]:not([hidden])').length,
					yearGroups: document.querySelectorAll('[data-year-group]:not([hidden])').length,
					hasVerticalBackToTopOrnament:
						Boolean(bttMark) && (bttLabel ? getComputedStyle(bttLabel).writingMode.includes('vertical') : false),
				};
			});

			// Test Ctrl+K / Cmd+K shortcut focuses search input
			await page.keyboard.press('Control+k');
			const shortcutFocusedSearch = await page.evaluate(
				() => document.activeElement?.id === 'essays-search-input',
			);
			await page.keyboard.press('Escape');

			await page.locator('[data-cat-btn="reading"]').click();
			const catFiltered = await page.locator('[data-essay-item]:not([hidden])').count();
			await page.locator('[data-cat-btn="all"]').click();
			const essaySearch = page.locator('#essays-search-input');
			await essaySearch.fill('低价螺旋');
			const queryFiltered = await page.locator('[data-essay-item]:not([hidden])').count();
			await page.getByRole('button', { name: '清除搜索词' }).click();
			if (await essaySearch.inputValue() || new URL(page.url()).searchParams.has('q')) {
				engineRes.errors.push('Clearing essay search did not restore the list and remove the query.');
			}

			// Scroll down to test Beautified Vertical Back-to-Top
			await page.evaluate(() => window.scrollTo(0, 620));
			await page.waitForTimeout(220);
			const backToTopVisible = await page.locator('[data-back-to-top].is-visible').count();
			await page.locator('[data-back-to-top]').click();
			await page.waitForTimeout(500);
			const scrolledTop = await page.evaluate(() => window.scrollY < 20);

			// Filter to《低价螺旋》and click the real (x, y) coordinates of its EXCERPT paragraph (NOT the title!) to prove whole-card click works!
			await essaySearch.fill('低价螺旋');
			await page.waitForTimeout(120);
			const targetExcerpt = page.locator('[data-essay-item]:not([hidden]) .essay-card__excerpt').first();
			const excerptBox = await targetExcerpt.boundingBox();
			if (excerptBox) {
				await Promise.all([
					page.waitForURL(/\/essays\/WEISER/),
					page.mouse.click(excerptBox.x + excerptBox.width / 2, excerptBox.y + excerptBox.height / 2),
				]);
			}
			await page.waitForLoadState('domcontentloaded');
			await waitFonts(page, 220);
			const wholeCardNavigated = page.url().includes('/essays/WEISER');

			// Verify Article Detail: Collapsible Scroll-Spy Multi-Level TOC + Clean Series Footer + Vertical BackToTop
			await page.evaluate(() => window.scrollTo(0, 560));
			await page.waitForTimeout(260);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-essay-detail-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const activeMid = await page
				.locator('.desktop-toc [data-toc-link][aria-current="location"]')
				.getAttribute('data-toc-link');

			// Collapse desktop TOC -> verify ZERO article layout shift, single-anchor toggle in place, hidden scrollbar, and clean reopen!
			const articleRectBefore = await page.evaluate(() => {
				const r = document.querySelector('.essay-article')?.getBoundingClientRect();
				const t = document.querySelector('[data-toc-toggle]')?.getBoundingClientRect();
				return r && t ? { x: Math.round(r.x), width: Math.round(r.width), toggleY: Math.round(t.y), toggleX: Math.round(t.x) } : null;
			});
			await page.locator('[data-toc-toggle]').click();
			await page.waitForTimeout(260);
			const tocCollapseState = await page.evaluate(() => {
				const layout = document.querySelector('[data-essay-layout]');
				const body = document.querySelector('[data-desktop-toc-body]');
				const toggle = document.querySelector('[data-toc-toggle]');
				const art = document.querySelector('.essay-article')?.getBoundingClientRect();
				const tr = toggle?.getBoundingClientRect();
				return {
					collapsedAttr: layout?.getAttribute('data-toc-collapsed') === '1',
					bodyHidden: body ? getComputedStyle(body).visibility === 'hidden' && body.inert : false,
					toggleVisible: toggle ? getComputedStyle(toggle).visibility === 'visible' && toggle.getAttribute('aria-expanded') === 'false' : false,
					toggleX: tr ? Math.round(tr.x) : -1,
					toggleY: tr ? Math.round(tr.y) : -1,
					artX: art ? Math.round(art.x) : -1,
					artW: art ? Math.round(art.width) : -1,
				};
			});
			const tocCollapsedOk =
				tocCollapseState.collapsedAttr &&
				tocCollapseState.bodyHidden &&
				tocCollapseState.toggleVisible &&
				Boolean(articleRectBefore) &&
				articleRectBefore.x === tocCollapseState.artX &&
				articleRectBefore.width === tocCollapseState.artW &&
				articleRectBefore.toggleX === tocCollapseState.toggleX &&
				articleRectBefore.toggleY === tocCollapseState.toggleY;
			await page.locator('[data-toc-toggle]').click();
			await page.waitForTimeout(260);
			const tocReopenedOk = await page.evaluate(() => {
				const layout = document.querySelector('[data-essay-layout]');
				const body = document.querySelector('[data-desktop-toc-body]');
				return (
					!layout?.hasAttribute('data-toc-collapsed') &&
					Boolean(body && getComputedStyle(body).visibility === 'visible' && !body.inert)
				);
			});

			// Scroll to bottom of article -> verify TOC active heading updates & clean Series Colophon Nav
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			await page.waitForTimeout(280);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-essay-series-nav-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const detailBottomCheck = await page.evaluate(() => {
				const activeEnd = document
					.querySelector('.desktop-toc [data-toc-link][aria-current="location"]')
					?.getAttribute('data-toc-link');
				const tocScroll = document.querySelector('[data-toc-scroll]');
				const overflowY = tocScroll ? getComputedStyle(tocScroll).overflowY : '';
				const headText = document.querySelector('.article-head')?.textContent || '';
				const bodyText = document.body.innerText;
				const toggle = document.querySelector('[data-toc-toggle]');
				return {
					activeEnd,
					tocIsScrollableContainer: overflowY === 'auto',
					tocToggleCleanTextOnly:
						toggle?.textContent?.trim() === 'Contents' &&
						!toggle?.querySelector('svg') &&
						!toggle?.querySelector('.desktop-toc__mark') &&
						!toggle?.hasAttribute('title'),
					hasHeaderNoise:
						Boolean(document.querySelector('.article-head__en')) ||
						Boolean(document.querySelector('.essay-crumb')) ||
						headText.includes('分钟阅读') ||
						headText.includes('书简'),
					hasTableRendered: Boolean(document.querySelector('.article-prose table.essay-table')),
					hasOldSeriesClutter:
						bodyText.includes('收录于专题') ||
						bodyText.includes('查看全部章节') ||
						Boolean(document.querySelector('.series-nav__count')),
					hasCleanSeriesNav: Boolean(document.querySelector('.series-nav__controls')),
				};
			});

			// Verify Hoja Skeb essay (standalone): raw HTML white SVG <img> render as dark-plate figures + ZERO bottom pager
			await page.goto(`${BASE_URL}/essays/WEISERa234f883ebff?clean=1`, { waitUntil: 'domcontentloaded' });
			await waitFonts(page, 220);
			const hojaCheck = await page.evaluate(() => {
				const prose = document.querySelector('.article-prose');
				const imgs = Array.from(prose?.querySelectorAll('img') || []);
				return {
					rawImgTextCount: (prose?.textContent?.match(/<img\b/gi) || []).length,
					imgCount: imgs.length,
					darkPlateCount: prose?.querySelectorAll('.t-media--dark-plate').length || 0,
					hasStandaloneBottomPager: Boolean(document.querySelector('.essay-pager, .series-nav')),
				};
			});

			engineRes.checks.essays = {
				...essaysDomCheck,
				shortcutFocusedSearch,
				catFiltered,
				queryFiltered,
				backToTopVisible,
				scrolledTop,
				wholeCardNavigated,
				tocScrollSpyChanged: Boolean(activeMid && detailBottomCheck.activeEnd && activeMid !== detailBottomCheck.activeEnd),
				tocCollapsedOk,
				tocCollapseState,
				tocReopenedOk,
				...detailBottomCheck,
				hojaCheck,
			};
			if (
				essaysDomCheck.hasRedundantSub ||
				essaysDomCheck.hasTagFilterClutter ||
				essaysDomCheck.hasSeriesFilterClutter ||
				!essaysDomCheck.hasShortcutBadge ||
				!essaysDomCheck.usesOpeningProseNotMetaSummary ||
				essaysDomCheck.airyTimelineWidth > 680 ||
				essaysDomCheck.hasCardMetaClutter ||
				!essaysDomCheck.hasVerticalBackToTopOrnament ||
				essaysDomCheck.totalPosts < 20 ||
				essaysDomCheck.yearGroups < 1 ||
				!shortcutFocusedSearch ||
				catFiltered < 1 ||
				queryFiltered < 1 ||
				backToTopVisible !== 1 ||
				!scrolledTop ||
				!wholeCardNavigated ||
				!tocCollapsedOk ||
				!tocReopenedOk ||
				!detailBottomCheck.tocIsScrollableContainer ||
				!detailBottomCheck.tocToggleCleanTextOnly ||
				detailBottomCheck.hasHeaderNoise ||
				!detailBottomCheck.hasTableRendered ||
				detailBottomCheck.hasOldSeriesClutter ||
				!detailBottomCheck.hasCleanSeriesNav ||
				activeMid === detailBottomCheck.activeEnd ||
				hojaCheck.rawImgTextCount !== 0 ||
				hojaCheck.imgCount !== 12 ||
				hojaCheck.darkPlateCount !== 2 ||
				hojaCheck.hasStandaloneBottomPager
			) {
				engineRes.errors.push(`Essays check failed: ${JSON.stringify(engineRes.checks.essays)}`);
			}

			// 4. Series (/series & /series/[id]): Unified Taxonomy Ledger, Pure 2-Column Periodical Rhythm (No Odd-Length Auto Lead), Frameless Natural Artworks
			await page.goto(`${BASE_URL}/series?clean=1`, { waitUntil: 'domcontentloaded' });
			await page.evaluate(() => {
				document.querySelectorAll('.series-card__cover img').forEach((img) => {
					img.loading = 'eager';
				});
			});
			await waitImages(page, '.series-card__cover img');
			await waitFonts(page, 240);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-series-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
				await page.evaluate(() => window.scrollTo(0, 480));
				await page.waitForTimeout(160);
				const fScrolled = path.join(shotsDir, 'after-series-scrolled-1440x900.png');
				await page.screenshot({ path: fScrolled, fullPage: false });
				report.screenshots.push(fScrolled);
				await page.evaluate(() => window.scrollTo(0, 0));
			} else {
				const f = path.join(shotsDir, 'webkit-series-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const seriesCheck = await page.evaluate(() => {
				const rows = Array.from(document.querySelectorAll('.series-row'));
				const firstCard = document.querySelector('.series-card');
				const firstImg = document.querySelector('.series-card__cover img');
				const bg = firstCard ? getComputedStyle(firstCard).backgroundColor : '';
				const imgBorder = firstImg ? getComputedStyle(firstImg).borderTopWidth : '99px';
				const r0 = rows[0]?.getBoundingClientRect();
				const r8 = rows[8]?.getBoundingClientRect();
				return {
					cards: document.querySelectorAll('.series-card').length,
					autoLeadRows: document.querySelectorAll('.series-row.is-lead').length,
					firstAndLastSameColWidth: Boolean(r0 && r8 && Math.abs(r0.width - r8.width) < 2 && Math.abs(r0.left - r8.left) < 2),
					rangeAll: document.querySelector('[data-series-range]')?.textContent?.trim() || '',
					zeroCardBg: bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent',
					framelessCover: imgBorder === '0px',
					hasIndexNums: document.querySelectorAll('[data-series-num]').length === 9,
					hasExpandedChaptersOnIndex: document.querySelectorAll('.series-card ol').length > 0,
					hasVolClutter: document.body.innerText.includes('卷 01'),
					sidebarSeriesActive: document.querySelector('.sidebar__nav [data-nav-section="series"]')?.getAttribute('aria-current'),
				};
			});
			// Test category filter rhythm: 'notes' (2 items: square + tall vertical -> range '01 — 02') & 'portraits' (3 items: landscape + portrait -> range '01 — 03')
			await page.locator('[data-s-cat="notes"]').click();
			await page.waitForTimeout(160);
			const notesRange = await page.locator('[data-series-range]').textContent();
			if (engineName === 'chromium') {
				const fEven = path.join(shotsDir, 'after-series-2items-1440x900.png');
				await page.screenshot({ path: fEven, fullPage: false });
				report.screenshots.push(fEven);
			}
			await page.locator('[data-s-cat="portraits"]').click();
			await page.waitForTimeout(160);
			const portraitsRange = await page.locator('[data-series-range]').textContent();
			const portraitsOddAligned = await page.evaluate(() => {
				const vis = Array.from(document.querySelectorAll('.series-row:not([hidden])'));
				if (vis.length !== 3) return false;
				const b0 = vis[0].getBoundingClientRect();
				const b2 = vis[2].getBoundingClientRect();
				return Math.abs(b0.width - b2.width) < 2 && Math.abs(b0.left - b2.left) < 2;
			});
			if (engineName === 'chromium') {
				const fOdd = path.join(shotsDir, 'after-series-3items-1440x900.png');
				await page.screenshot({ path: fOdd, fullPage: false });
				report.screenshots.push(fOdd);
			}
			await page.locator('[data-s-cat="all"]').click();

			await page.locator('.series-card').first().click();
			await page.waitForLoadState('domcontentloaded');
			const seriesDetailCheck = await page.evaluate(() => ({
				chapters: document.querySelectorAll('.chapter-list li').length,
				hasReadStatusClutter: document.body.innerText.includes('本地阅读进度') || document.body.innerText.includes('未读'),
			}));
			engineRes.checks.series = {
				...seriesCheck,
				notesRange: notesRange?.trim(),
				portraitsRange: portraitsRange?.trim(),
				portraitsOddAligned,
				...seriesDetailCheck,
			};
			if (
				seriesCheck.cards !== 9 ||
				seriesCheck.autoLeadRows !== 0 ||
				!seriesCheck.firstAndLastSameColWidth ||
				seriesCheck.rangeAll !== '01 — 09' ||
				!seriesCheck.zeroCardBg ||
				!seriesCheck.framelessCover ||
				!seriesCheck.hasIndexNums ||
				notesRange?.trim() !== '01 — 02' ||
				portraitsRange?.trim() !== '01 — 03' ||
				!portraitsOddAligned ||
				seriesCheck.hasExpandedChaptersOnIndex ||
				seriesCheck.hasVolClutter ||
				seriesCheck.sidebarSeriesActive !== 'page' ||
				seriesDetailCheck.chapters < 1 ||
				seriesDetailCheck.hasReadStatusClutter
			) {
				engineRes.errors.push(`Series check failed: ${JSON.stringify(engineRes.checks.series)}`);
			}

			// 5. Gallery (/gallery): Natural-Size Masonry Waterfall, Series-Only Lightbox, Download Icon Button, Wheel & Keyboard Response
			await page.goto(`${BASE_URL}/gallery?clean=1`, { waitUntil: 'domcontentloaded' });
			await waitImages(page, '.gallery-frame img');
			await waitFonts(page, 260);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-gallery-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			} else {
				const f = path.join(shotsDir, 'webkit-gallery-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const galleryDom = await page.evaluate(() => {
				const tabs = Array.from(document.querySelectorAll('[data-g-type]')).map((b) => b.textContent?.trim());
				const cols = Array.from(document.querySelectorAll('[data-masonry-col]')).filter(
					(c) => getComputedStyle(c).display !== 'none',
				);
				const cells = Array.from(document.querySelectorAll('[data-gallery-item]'));
				const maxArError = cells.reduce((maxErr, cell) => {
					const expectedAr = Number(cell.getAttribute('data-ar') || 1);
					const frame = cell.querySelector('.gallery-frame');
					const rect = frame ? frame.getBoundingClientRect() : { width: 1, height: 1 };
					const actualAr = rect.width / Math.max(1, rect.height);
					return Math.max(maxErr, Math.abs(actualAr - expectedAr));
				}, 0);
				const heights = cells.map((c) => Math.round(c.getBoundingClientRect().height));
				const heightSpread = heights.length ? Math.max(...heights) - Math.min(...heights) : 0;
				return {
					tabs,
					visibleCols: cols.length,
					allColsPopulated: cols.every((c) => c.querySelectorAll('[data-gallery-item]').length > 0),
					total: cells.length,
					maxArError: Number(maxArError.toFixed(3)),
					heightSpread,
					hasRedundantSub: document.body.innerText.includes('收录 28 组公开插画'),
				};
			});
			await page.locator('[data-g-type="image"]').click();
			const imageTypeCount = await page.locator('[data-gallery-item]:not([hidden])').count();
			await page.locator('[data-g-type="illustration"]').click();
			const illustTypeCount = await page.locator('[data-gallery-item]:not([hidden])').count();
			await page.locator('[data-g-type="all"]').click();

			// 5a. Open Single-Plate Artwork (Mirelle · 礼魂插画) -> NO prev/next arrows, NO 1/57 counter, Download is Icon Button!
			await page.locator('[data-open-lightbox="mirelle_official_illustration_01"]').click();
			await page.waitForFunction(
				() => {
					const imgs = Array.from(document.querySelectorAll('.pswp__img:not(.pswp__img--placeholder)'));
					return imgs.some((img) => img.complete && img.naturalWidth > 0);
				},
				{ timeout: 10000 },
			);
			await page.waitForTimeout(200);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-gallery-lightbox-single-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const singleLbData = await page.evaluate(() => {
				const dl = document.querySelector('.pswp__download-btn');
				return {
					arrowsOnSingle: document.querySelectorAll('.pswp__series-arrow').length,
					hasGlobalCounter: Boolean(document.querySelector('.pswp__counter')?.textContent?.trim()),
					dlHasSvgIcon: Boolean(dl?.querySelector('svg')) && (dl?.textContent?.trim() || '') === '',
					dlHref: dl?.getAttribute('href') || '',
					caption: document.querySelector('.pswp__custom-caption')?.textContent || '',
				};
			});
			// ArrowRight on single-plate work must NOT jump to another artwork
			await page.keyboard.press('ArrowRight');
			await page.waitForTimeout(160);
			const singleCaptionAfterKey = await page.locator('.pswp__custom-caption').textContent();
			// Close via Escape key
			await page.keyboard.press('Escape');
			await page.waitForTimeout(260);
			const closedSingleByEsc = (await page.locator('.pswp--open').count()) === 0;

			// 5b. Open Multi-Plate Series (Telysta · 新服饰设计 · 4 plates) -> Test Mouse Wheel + Keyboard Arrows + Zoom Keys + Backdrop Close
			await page.locator('[data-open-lightbox="telysta_freestyle"]').click();
			await page.waitForFunction(
				() => {
					const imgs = Array.from(document.querySelectorAll('.pswp__img:not(.pswp__img--placeholder)'));
					return imgs.some((img) => img.complete && img.naturalWidth > 0);
				},
				{ timeout: 10000 },
			);
			await page.waitForTimeout(220);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-gallery-lightbox-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const seriesStartCaption = await page.locator('.pswp__custom-caption').textContent();
			const seriesArrowCount = await page.locator('.pswp__series-arrow').count();

			// Mouse wheel step: 1 / 4 -> 2 / 4
			await page.mouse.move(720, 450);
			await page.mouse.wheel(0, 120);
			await page.waitForTimeout(340);
			const captionAfterWheel = await page.locator('.pswp__custom-caption').textContent();

			// Keyboard ArrowRight step: 2 / 4 -> 3 / 4
			await page.keyboard.press('ArrowRight');
			await page.waitForTimeout(260);
			const captionAfterRightKey = await page.locator('.pswp__custom-caption').textContent();

			// Keyboard ArrowLeft step: 3 / 4 -> 2 / 4
			await page.keyboard.press('ArrowLeft');
			await page.waitForTimeout(260);
			const captionAfterLeftKey = await page.locator('.pswp__custom-caption').textContent();

			// Keyboard '+' zoom in & '0' reset zoom
			await page.keyboard.press('+');
			await page.waitForTimeout(240);
			const zoomLabelAfterPlus = await page.locator('.pswp__zoom-btn').getAttribute('aria-label');
			await page.keyboard.press('0');
			await page.waitForTimeout(240);

			// Click dark outer margin (24, 24) outside landscape slide padding to close
			await page.mouse.click(24, 24);
			await page.waitForTimeout(280);
			const closedAfterBgClick = (await page.locator('.pswp--open').count()) === 0;

			engineRes.checks.gallery = {
				...galleryDom,
				illustTypeCount,
				imageTypeCount,
				singleLbData,
				singleStayedPut: singleCaptionAfterKey === singleLbData.caption,
				closedSingleByEsc,
				seriesArrowCount,
				seriesStartCaption,
				captionAfterWheel,
				captionAfterRightKey,
				captionAfterLeftKey,
				zoomWorkedByKey: zoomLabelAfterPlus === '还原大小',
				closedAfterBgClick,
			};
			if (
				galleryDom.tabs.join(',') !== '全部,插画,图片' ||
				galleryDom.visibleCols !== 3 ||
				!galleryDom.allColsPopulated ||
				galleryDom.maxArError > 0.03 ||
				galleryDom.heightSpread < 40 ||
				galleryDom.hasRedundantSub ||
				illustTypeCount !== 26 ||
				imageTypeCount !== 2 ||
				singleLbData.arrowsOnSingle !== 0 ||
				singleLbData.hasGlobalCounter ||
				!singleLbData.dlHasSvgIcon ||
				!singleLbData.dlHref.startsWith('https://') ||
				singleCaptionAfterKey !== singleLbData.caption ||
				!closedSingleByEsc ||
				seriesArrowCount !== 2 ||
				!seriesStartCaption?.includes('1 / 4') ||
				!captionAfterWheel?.includes('2 / 4') ||
				!captionAfterRightKey?.includes('3 / 4') ||
				!captionAfterLeftKey?.includes('2 / 4') ||
				zoomLabelAfterPlus !== '还原大小' ||
				!closedAfterBgClick
			) {
				engineRes.errors.push(`Gallery check failed: ${JSON.stringify(engineRes.checks.gallery)}`);
			}

			// 6. Library (/library & /library/read): Archival Folder Classification (Root -> Subcategory -> Leaf), Collapsible CLC, Damask Drawer, Real Download & Read
			await page.goto(`${BASE_URL}/library?clean=1&format=PDF`, { waitUntil: 'domcontentloaded' });
			await page.waitForFunction(() => !new URLSearchParams(location.search).has('format'));
			await waitImages(page, '.book-card__cover img');
			await waitFonts(page, 260);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-library-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const rootFoldersHidden = await page.locator('[data-folders-section]').isHidden();
			const coverGridCheck = await page.locator('[data-lib-list]').evaluate((list) => {
				const cover = list.querySelector('.book-card__cover');
				const fields = Array.from(list.querySelectorAll('.book-card__body > *'));
				return {
					columns: getComputedStyle(list).gridTemplateColumns.split(' ').length,
					coverWidth: cover?.getBoundingClientRect().width,
					singleLine: fields.length > 0 && fields.every((field) => {
						const style = getComputedStyle(field);
						return style.whiteSpace === 'nowrap' && style.textOverflow === 'ellipsis';
					}),
				};
			});
			const formatFilterRemoved = await page.getByRole('group', { name: '文件格式筛选' }).count() === 0;
			const clcStartsClosed = await page.locator('[data-clc-drawer]').evaluate((d) => !d.open);
			await page.locator('.clc-drawer__summary').click();
			await page.waitForTimeout(160);
			const clcOpened = await page.locator('[data-clc-drawer]').evaluate((d) => d.open);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-library-clc-open-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			await page.locator('[data-clc="K"]').click();
			const kFoldersStartClosed = await page.locator('[data-folders-section]').evaluate(d => !d.open);
			await page.locator('.lib-folders-section__summary').click();
			await waitImages(page, '.lib-folder__pocket img');
			await waitImages(page, '.book-card__cover img');
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-library-subfolders-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const kSubfolderCount = await page.locator('[data-folder-booklist]').count();
			const majorLabel = await page.locator('[data-clc-current]').innerText();
			const subfolderHeading = await page.locator('.lib-folders-section__summary').innerText();

			// Drill into first K Subcategory Booklist Folder (e.g. K0 · 史学理论)
			await page.locator('[data-folder-booklist]').first().click();
			await page.waitForTimeout(220);
			await waitImages(page, '.book-card__cover img');
			const leafLabel = await page.locator('[data-clc-current]').innerText();
			const upButton = page.getByRole('button', { name: '返回上级' });
			const canReturnToParent = await upButton.isVisible();
			const clcClosedOnSelect = await page.locator('[data-clc-drawer]').evaluate((d) => !d.open);

			// Open Book Detail Drawer
			await page.locator('[data-open-book]').first().click();
			const bookDrawer = page.locator('[data-book-drawer]');
			await bookDrawer.waitFor({ state: 'visible' });
			const drawerEntranceDuration = await bookDrawer.evaluate((dialog) =>
				dialog.getAnimations().find((animation) => animation.effect?.target === dialog)
					?.effect?.getTiming().duration ?? 0,
			);
			await page.waitForTimeout(260);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-library-drawer-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const libDrawerCheck = await page.evaluate(() => {
				const drawer = document.querySelector('[data-book-drawer]');
				const drawerText = drawer?.innerText || '';
				const pageText = document.body.innerText;
				const beforeMask = drawer ? getComputedStyle(drawer, '::before').webkitMaskImage || getComputedStyle(drawer, '::before').maskImage : '';
				const readHref = drawer?.querySelector('.btn-read')?.getAttribute('href') || '';
				const dlHref = drawer?.querySelector('[data-download-link]')?.getAttribute('href') || '';
				return {
					open: Boolean(drawer?.open),
					hasAcanthusDamask: beforeMask.includes('rococo-acanthus.webp'),
					hasUuid: /WEISER[a-f0-9]{8,}/i.test(drawerText),
					hasReadStatus: drawerText.includes('本地阅读状态') || drawerText.includes('未读'),
					hasCloseEscText: drawerText.includes('Close (Esc)'),
					hasDailyBooksNoise: pageText.includes('今日三书') || pageText.includes('Reader Shell'),
					readHref,
					dlHref,
				};
			});

			if (!report.downloadVerification && libDrawerCheck.dlHref.startsWith('https://')) {
				report.downloadVerification = await checkDirectDownloadHead(libDrawerCheck.dlHref);
			}

			await page.keyboard.press('Escape');
			await page.waitForTimeout(240);
			const drawerClosedByEsc = await page.locator('[data-book-drawer]').evaluate((d) => !d.open);

			await upButton.click();
			const returnedToParent =
				(await page.locator('[data-clc-current]').innerText()) === majorLabel &&
				!(await upButton.isVisible()) &&
				new URL(page.url()).searchParams.get('booklist') === null;

			engineRes.checks.library = {
				rootFoldersHidden,
				coverGridCheck,
				formatFilterRemoved,
				kFoldersStartClosed,
				drawerEntranceDuration,
				kSubfolderCount,
				majorLabel,
				subfolderHeading,
				leafLabel,
				canReturnToParent,
				returnedToParent,
				clcStartsClosed,
				clcOpened,
				clcClosedOnSelect,
				...libDrawerCheck,
				drawerClosedByEsc,
			};
			if (
				!rootFoldersHidden ||
				coverGridCheck.columns !== 5 ||
				!(coverGridCheck.coverWidth >= 120) ||
				!coverGridCheck.singleLine ||
				!formatFilterRemoved ||
				!kFoldersStartClosed ||
				drawerEntranceDuration !== 260 ||
				kSubfolderCount < 5 ||
				majorLabel !== 'K · 历史、地理' ||
				subfolderHeading.trim() !== '细分类书单' ||
				!leafLabel.startsWith('K0 · ') ||
				!canReturnToParent ||
				!returnedToParent ||
				!clcStartsClosed ||
				!clcOpened ||
				!clcClosedOnSelect ||
				!libDrawerCheck.open ||
				!libDrawerCheck.hasAcanthusDamask ||
				libDrawerCheck.hasUuid ||
				libDrawerCheck.hasReadStatus ||
				libDrawerCheck.hasCloseEscText ||
				libDrawerCheck.hasDailyBooksNoise ||
				!libDrawerCheck.readHref ||
				!libDrawerCheck.dlHref.includes('download=1') ||
				!drawerClosedByEsc
			) {
				engineRes.errors.push(`Library check failed: ${JSON.stringify(engineRes.checks.library)}`);
			}

			// Check /library/read clean reader page
			await page.goto(`${BASE_URL}/library/read?book=WEISER6bb9ba5d75fa&format=EPUB&clean=1`, { waitUntil: 'domcontentloaded' });
			await waitFonts(page, 260);
			const readerHasDl = await page.locator('[data-r-download]:not([hidden])').count();
			if (readerHasDl !== 1) engineRes.errors.push('Reader top download button missing');

			// 7. Resources Scenario A (/resources -> /resources/quintessence/ -> /resources/quintessence/1/)
			await page.goto(`${BASE_URL}/resources?clean=1`, { waitUntil: 'domcontentloaded' });
			await waitImages(page, '[data-resource-cover] img');
			await waitFonts(page, 220);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-resources-directory-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			} else {
				const f = path.join(shotsDir, 'webkit-resources-directory-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const resIndexCheck = await page.evaluate(() => {
				const card = document.querySelector('[data-resource-card="quintessence"]');
				const link = card?.querySelector('.compact-card');
				const image = card?.querySelector('[data-resource-cover] img');
				const grid = document.querySelector('[data-resources-grid]');
				const box = image?.getBoundingClientRect();
				const imageStyle = image && getComputedStyle(image);
				return {
					cards: document.querySelectorAll('[data-resource-card]').length,
					compactLeftAligned: Boolean(box && box.width === 232 && box.height === 145
						&& box.left === grid?.getBoundingClientRect().left),
					transparentCard: link && getComputedStyle(link).backgroundColor === 'rgba(0, 0, 0, 0)',
					squareLazyCover: imageStyle?.borderRadius === '0px' && image.getAttribute('loading') === 'lazy',
					coverFocus: imageStyle?.objectFit === 'cover' && imageStyle.objectPosition === '50% 12%',
					title: card?.querySelector('.compact-title span')?.textContent?.trim(),
					metadata: card?.querySelector('.compact-meta')?.textContent?.trim(),
					paragraphs: card?.querySelectorAll('p').length,
					hasSearchOrFilterBar: Boolean(document.querySelector('[data-compact-toolbar]')),
					vocaloidLeakedInProd: Boolean(document.querySelector('[data-resource-card="vocaloid"]')),
				};
			});

			await page.locator('[data-resource-card="quintessence"] a').click();
			await page.waitForLoadState('domcontentloaded');
			await waitFonts(page, 200);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-resources-quintessence-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const resDetailVols = await page.locator('[data-volume-card]').count();

			await page.locator('[data-volume-card="1"] .volume-card__main').click();
			await page.waitForLoadState('domcontentloaded');
			await waitFonts(page, 220);
			if (engineName === 'chromium') {
				const f = path.join(shotsDir, 'after-resources-vol1-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			} else {
				const f = path.join(shotsDir, 'webkit-resources-vol1-1440x900.png');
				await page.screenshot({ path: f, fullPage: false });
				report.screenshots.push(f);
			}
			const volCheck = await page.evaluate(() => ({
				frontispiece: Boolean(document.querySelector('.codex-frontispiece')),
				headings: document.querySelectorAll('.codex-h').length,
				hasLeftDirectory: Boolean(document.querySelector('.codex-left .codex-vol-list')),
				hasRightTagRail: document.querySelectorAll('.codex-tag-rail a').length > 20,
				hasRedundantTopDownloadNoise: document.body.innerText.includes('下载原件 (DOCX)'),
				hasPromptDashboardNoise: document.body.innerText.includes('Positive Tag'),
			}));

			engineRes.checks.resources = {
				...resIndexCheck,
				resDetailVols,
				...volCheck,
			};
			if (
				resIndexCheck.cards !== 1 ||
				!resIndexCheck.compactLeftAligned ||
				!resIndexCheck.transparentCard ||
				!resIndexCheck.squareLazyCover ||
				!resIndexCheck.coverFocus ||
				resIndexCheck.title !== '元素法典' ||
				resIndexCheck.metadata !== '互联网档案 · 2022 年 · 四卷本' ||
				resIndexCheck.paragraphs !== 1 ||
				resIndexCheck.hasSearchOrFilterBar ||
				resIndexCheck.vocaloidLeakedInProd ||
				resDetailVols !== 4 ||
				!volCheck.frontispiece ||
				volCheck.headings < 20 ||
				!volCheck.hasLeftDirectory ||
				!volCheck.hasRightTagRail ||
				volCheck.hasRedundantTopDownloadNoise ||
				volCheck.hasPromptDashboardNoise
			) {
				engineRes.errors.push(`Resources check failed: ${JSON.stringify(engineRes.checks.resources)}`);
			}

			await context.close();

			// 8. Stage 4 Responsive Validation: Tablet 1024x768 & Mobile 390x844
			for (const [vpLabel, vp] of [
				['tablet-1024x768', { width: 1024, height: 768 }],
				['mobile-390x844', { width: 390, height: 844 }],
			]) {
				const rCtx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
				const rPage = await rCtx.newPage();
				for (const route of ['/', '/essays', '/series', '/gallery', '/library', '/resources', '/resources/quintessence/1']) {
					await rPage.goto(`${BASE_URL}${route}?clean=1`, { waitUntil: 'domcontentloaded' });
					await waitFonts(rPage, 160);
					if (route === '/series') await waitImages(rPage, '.series-card__cover img');
					if (vpLabel === 'mobile-390x844') {
						const homeLink = rPage.locator('.mobile-header').getByRole('link', { name: 'Telysta 首页' });
						const mark = homeLink.locator('.site-identity__mark');
						await expect(mark).toBeVisible();
						await expect(mark).toHaveCSS('mask-image', /telysta-silhouette-clean\.png/);
						await expect(homeLink).toHaveText('');
					}
					if (route === '/series' && vpLabel === 'mobile-390x844') {
						const mSeriesFullWidthCopy = await rPage.evaluate(() => {
							const card = document.querySelector('.series-card');
							const content = document.querySelector('.series-card__content');
							return Boolean(
								card &&
									content &&
									Math.abs(card.getBoundingClientRect().width - content.getBoundingClientRect().width) < 2,
							);
						});
						if (!mSeriesFullWidthCopy) {
							engineRes.errors.push('Mobile /series still squeezing title/copy horizontally next to thumbnail');
						}
					}
					if (route === '/resources') {
						await waitImages(rPage, '[data-resource-cover] img');
						if (vp.width === 390) {
							const brand = rPage.getByRole('button', { name: '打开站点导航' });
							const drawer = rPage.locator('[data-mobile-drawer]');
							const textMenu = await rPage.getByRole('button', { name: 'Menu', exact: true }).isVisible();
							await brand.click();
							await drawer.waitFor({ state: 'visible' });
							const canGoHome = await drawer.getByRole('link', { name: 'Prologue' }).isVisible();
							await rPage.keyboard.press('Escape');
							await drawer.waitFor({ state: 'hidden' });
							await rPage.locator('[data-mobile-open][aria-expanded="false"]:focus').waitFor();
							if (textMenu || !canGoHome) {
								engineRes.errors.push('The mobile brand must be the sole site menu button and regain focus on close.');
							}
							await brand.click();
							await drawer.getByRole('link', { name: 'Prologue' }).click();
							await rPage.waitForURL(`${BASE_URL}/`);
							await rPage.goBack({ waitUntil: 'domcontentloaded' });
							await drawer.waitFor({ state: 'hidden' });
							if (await brand.getAttribute('aria-expanded') !== 'false') {
								engineRes.errors.push('Browser Back restored an open mobile menu.');
							}
						}
					}
					const overflow = await rPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
					if (overflow) engineRes.errors.push(`Horizontal overflow at ${vpLabel} on ${route}`);
					if (engineName === 'chromium' && ['/', '/series', '/gallery', '/library', '/resources'].includes(route)) {
						const slug = route === '/' ? 'prologue' : route.slice(1);
						const f = path.join(shotsDir, `${vpLabel}-${slug}.png`);
						await rPage.screenshot({ path: f, fullPage: false });
						report.screenshots.push(f);
					}
				}
				await rCtx.close();
			}

			// 9. Reduced Motion Verification (OC auto-rotation stopped & 0s transitions)
			const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
			const rmPage = await rmCtx.newPage();
			await rmPage.goto(`${BASE_URL}/?clean=1`, { waitUntil: 'domcontentloaded' });
			const rmCheck = await rmPage.evaluate(() => {
				const slide = document.querySelector('.prologue-oc__slide');
				const dur = slide ? parseFloat(getComputedStyle(slide).transitionDuration) : 99;
				return { transitionDur: dur };
			});
			engineRes.checks.reducedMotion = rmCheck;
			if (rmCheck.transitionDur > 0.001) {
				engineRes.errors.push(`Reduced motion failed: duration=${rmCheck.transitionDur}`);
			}
			await rmCtx.close();

			if (engineRes.consoleErrors.length > 0) {
				engineRes.errors.push(`Console errors: ${engineRes.consoleErrors.join(' | ')}`);
			}
			if (engineRes.pageErrors.length > 0) {
				engineRes.errors.push(`Page errors: ${engineRes.pageErrors.join(' | ')}`);
			}
		} finally {
			await browser.close();
		}

		engineRes.passed = engineRes.errors.length === 0;
		report.engines[engineName] = engineRes;
	}

	if (!report.downloadVerification || report.downloadVerification.status !== 200) {
		report.engines.chromium.passed = false;
		report.engines.chromium.errors.push(`Download HEAD check failed: ${JSON.stringify(report.downloadVerification)}`);
	}
} finally {
	await previewServer.stop();
}

const reportPath = path.join(shotsDir, 'p2-ux-correction-report.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(
	JSON.stringify(
		{
			chromiumPassed: report.engines.chromium?.passed,
			webkitPassed: report.engines.webkit?.passed,
			chromiumErrors: report.engines.chromium?.errors,
			webkitErrors: report.engines.webkit?.errors,
			sectionPatterns: report.engines.chromium?.checks?.sectionPatterns,
			h1Alignment: report.engines.chromium?.checks?.h1Alignment,
			downloadVerification: report.downloadVerification,
			screenshotCount: report.screenshots.length,
		},
		null,
		2,
	),
);

if (!report.engines.chromium?.passed || !report.engines.webkit?.passed) {
	process.exit(1);
}
