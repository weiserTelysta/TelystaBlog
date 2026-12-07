import ePub from 'epubjs';
import type Contents from 'epubjs/types/contents';
import type { Location } from 'epubjs/types/rendition';
import { createEpubSanitizer } from './readerSanitizer';
import {
	bindReaderNavigation,
	type ReaderCallbacks,
	type ReaderInitialTarget,
	type ReaderOutlineItem,
	type ReaderView,
} from './readerTypes';

function isAllowedManifestAsset(mediaType: string | undefined) {
	const type = mediaType?.toLowerCase().trim() ?? '';
	return (
		type.startsWith('image/') ||
		type === 'text/css' ||
		type.startsWith('font/') ||
		type.startsWith('application/font') ||
		type.startsWith('application/x-font') ||
		type === 'application/vnd.ms-opentype'
	);
}

export async function openEpubReader(
	data: ArrayBuffer,
	stage: HTMLElement,
	callbacks: ReaderCallbacks,
	signal: AbortSignal,
	initialTarget?: ReaderInitialTarget
): Promise<ReaderView> {
	signal.throwIfAborted();
	const book = ePub(data);
	let font = 18, disposed = false;
	let locationsReady = false;
	let lastLocation: Location | undefined;
	const abort = new AbortController();
	const stop = () => { if (!disposed) { disposed = true; abort.abort(); book.destroy(); } };
	signal.addEventListener('abort', stop, { once: true });
	await book.opened;
	if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
	const manifest = await book.loaded.manifest;
	const assetItems = Object.values(manifest).filter(item => isAllowedManifestAsset(item?.type));
	const settled = await Promise.allSettled(assetItems.map(item => book.resources.get(item.href)));
	if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
	const urls: string[] = [];
	for (const [index, result] of settled.entries()) {
		if (result.status === 'fulfilled' && typeof result.value === 'string') {
			urls.push(result.value);
		} else if (result.status === 'rejected') {
			console.warn('[readerEpub] Skipped unreadable EPUB asset:', assetItems[index]?.href);
		}
	}
	const sanitize = createEpubSanitizer(urls);
	book.spine.hooks.serialize.register((html: string, section: { output: string }) => { section.output = sanitize(section.output || html); });
	const rendition = book.renderTo(stage, { width: '100%', height: '100%', flow: 'paginated', spread: 'auto', minSpreadWidth: 960, allowScriptedContent: false });

	function readPalette() {
		const palette = getComputedStyle(stage);
		return {
			text: palette.getPropertyValue('--color-text').trim() || '#241e19',
			bg: palette.getPropertyValue('--color-background-soft').trim() || '#faf6ef',
			accent: palette.getPropertyValue('--color-accent').trim() || '#712f36',
			fontFamily: palette.fontFamily,
		};
	}

	function applyTheme() {
		if (disposed) return;
		const { text, bg, accent, fontFamily } = readPalette();
		rendition.themes.default({
			body: { color: `${text} !important`, background: `${bg} !important`, 'line-height': '1.9', 'font-family': fontFamily },
			a: { color: `${accent} !important` },
			'p, h1, h2, h3, blockquote, ul, ol': { 'max-width': '66ch', 'margin-left': 'auto', 'margin-right': 'auto' },
			'img, svg': { 'max-width': '100%', 'object-fit': 'contain' },
		});
		const loadedContents = rendition.getContents() as unknown as Contents[] | Contents | undefined;
		const list = Array.isArray(loadedContents) ? loadedContents : loadedContents ? [loadedContents] : [];
		for (const item of list) {
			const body = item?.document?.body;
			if (!body) continue;
			body.style.setProperty('color', text, 'important');
			body.style.setProperty('background-color', bg, 'important');
		}
	}

	function emitProgress(location: Location) {
		if (disposed) return;
		lastLocation = location;
		const sectionTotal = book.packaging.spine.length || 1;
		const sectionCurrent = location.start.index + 1;
		const isFirst = Boolean(location.atStart) || (sectionCurrent === 1 && location.start.displayed.page <= 1);
		const isLast = Boolean(location.atEnd) || (sectionCurrent >= sectionTotal && location.end.displayed.page >= location.end.displayed.total);
		const cfi = location.start.cfi;
		const totalLocations = locationsReady ? book.locations.length() : 0;
		if (locationsReady && totalLocations > 0 && cfi) {
			const rawIndex = book.locations.locationFromCfi(cfi);
			const current = Math.max(1, Math.min(totalLocations, (typeof rawIndex === 'number' && Number.isFinite(rawIndex) ? rawIndex : 0) + 1));
			callbacks.progress({
				unit: 'page',
				current,
				total: totalLocations,
				sectionCurrent,
				sectionTotal,
				location: cfi,
				href: location.start.href,
				label: `第 ${current} / ${totalLocations} 页`,
				isFirst,
				isLast,
			});
			return;
		}
		callbacks.progress({
			unit: 'section',
			current: sectionCurrent,
			total: sectionTotal,
			sectionCurrent,
			sectionTotal,
			location: cfi,
			href: location.start.href,
			label: `${sectionCurrent} / ${sectionTotal} · ${location.start.displayed.page} / ${location.start.displayed.total}`,
			isFirst,
			isLast,
		});
	}

	applyTheme();
	rendition.themes.fontSize(font + 'px');
	rendition.hooks.content.register((contents: Contents) => {
		bindReaderNavigation(contents.document, callbacks, abort.signal, stage);
	});
	rendition.on('relocated', (location: Location) => {
		emitProgress(location);
	});

	async function goToPage(target: number) {
		if (disposed) return;
		const totalLocations = locationsReady ? book.locations.length() : 0;
		if (locationsReady && totalLocations > 0) {
			const clamped = Math.max(1, Math.min(totalLocations, Math.trunc(target)));
			const cfi = book.locations.cfiFromLocation(clamped - 1);
			if (cfi) {
				await rendition.display(cfi);
				return;
			}
		}
		const sectionTotal = book.packaging.spine.length || 1;
		const clampedSection = Math.max(1, Math.min(sectionTotal, Math.trunc(target)));
		const spineItem = book.spine.get(clampedSection - 1);
		if (spineItem?.href) await rendition.display(spineItem.href);
	}

	async function goToLocation(loc: string) {
		if (disposed || !loc) return;
		await rendition.display(loc);
	}

	async function goToEdge(edge: 'first' | 'last') {
		if (disposed) return;
		if (edge === 'first') {
			const firstItem = book.spine.get(0);
			await rendition.display(firstItem?.href);
			return;
		}
		const totalLocations = locationsReady ? book.locations.length() : 0;
		if (locationsReady && totalLocations > 0) {
			const lastCfi = book.locations.cfiFromLocation(totalLocations - 1);
			if (lastCfi) {
				await rendition.display(lastCfi);
				return;
			}
		}
		const lastItem = book.spine.get(Math.max(0, (book.packaging.spine.length || 1) - 1));
		if (lastItem?.href) await rendition.display(lastItem.href);
	}

	let initialDisplayed = false;
	if (initialTarget?.loc) {
		try {
			await rendition.display(initialTarget.loc);
			initialDisplayed = true;
		} catch {
			// Fall back to default start when saved CFI is invalid for this format/book.
		}
	}
	if (!initialDisplayed) await rendition.display();
	if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');

	void book.locations.generate(1024).then(async () => {
		if (disposed) return;
		locationsReady = book.locations.length() > 0;
		if (!initialTarget?.loc && initialTarget?.page && initialTarget.page > 1 && locationsReady) {
			await goToPage(initialTarget.page);
			return;
		}
		if (lastLocation) emitProgress(lastLocation);
	}).catch(() => {
		// Keep section fallback mode cleanly if location generation fails.
	});

	void book.loaded.navigation.then(navigation => {
		if (disposed) return;
		function items(entries: typeof navigation.toc): ReaderOutlineItem[] {
			return entries.map(entry => ({ label: entry.label.trim(), href: entry.href, go: () => rendition.display(entry.href), children: items(entry.subitems || []) }));
		}
		callbacks.outline(items(navigation.toc));
	}).catch(() => callbacks.outline([]));

	return {
		previous: () => rendition.prev(),
		next: () => rendition.next(),
		smaller: async () => { font = Math.max(14, font - 2); rendition.themes.fontSize(font + 'px'); },
		larger: async () => { font = Math.min(32, font + 2); rendition.themes.fontSize(font + 'px'); },
		goToPage,
		goToLocation,
		goToEdge,
		syncTheme: applyTheme,
		resize: () => { if (!disposed) rendition.resize(stage.clientWidth, stage.clientHeight); },
		// Book owns the rendition, archive URLs and iframe lifecycle.
		destroy: () => { stop(); signal.removeEventListener('abort', stop); },
	};
}
