import PhotoSwipe from 'photoswipe';
import 'photoswipe/style.css';
import '../styles/lightbox.css';
import '@site/styles/reactions.scss';
import { createReactionControl } from '@site/lib/reactionsClient';

export interface LightboxPlate {
	src: string;
	thumbSrc?: string;
	originalHref: string;
	originalFormat: string;
	width: number;
	height: number;
	alt: string;
}

export interface LightboxEntry {
	id: string;
	title: string;
	coverSrc: string;
	pixelArt?: boolean;
	plates: LightboxPlate[];
}

interface SlideItem {
	src: string;
	msrc?: string;
	width: number;
	height: number;
	alt: string;
	title: string;
	originalHref: string;
	originalFormat: string;
	pixelArt?: boolean;
}

const svgIcon = (d: string) =>
	`<svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICONS = {
	download: svgIcon('M16 6v14m-5-5 5 5 5-5M8 23v3h16v-3'),
	zoomIn: svgIcon('M14.5 6.5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM20.5 20.5 26 26M14.5 11.5v6M11.5 14.5h6'),
	zoomOut: svgIcon('M14.5 6.5a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM20.5 20.5 26 26M11.5 14.5h6'),
	close: svgIcon('m10 10 12 12M22 10 10 22'),
	prev: svgIcon('m19 9-7 7 7 7'),
	next: svgIcon('m13 9 7 7-7 7'),
};

/**
 * Deliberate wheel gesture detector (ported from production galleryWheel.ts):
 * one wheel flick = one slide step; trackpad inertia settles cleanly before re-arming.
 */
function createSeriesWheel() {
	let last = -Infinity;
	let total = 0;
	let consumed = false;
	return (delta: number, mode: number, now: number): number => {
		if (now - last > 220) {
			total = 0;
			consumed = false;
		}
		last = now;
		if (consumed) return 0;
		const pixels = delta * (mode === 1 ? 18 : mode === 2 ? 600 : 1);
		if (Math.sign(pixels) !== Math.sign(total)) total = 0;
		total += pixels;
		if (Math.abs(total) < 50) return 0;
		consumed = true;
		return Math.sign(total);
	};
}

interface ModalIsolationEntry {
	el: HTMLElement;
	hadInert: boolean;
	prevAriaHidden: string | null;
}

const boundGalleryContainers = new WeakMap<
	HTMLElement,
	{
		entries: LightboxEntry[];
		cleanup: () => void;
	}
>();

const boundZoomContainers = new WeakMap<
	HTMLElement,
	{
		selector: string;
		cleanup: () => void;
	}
>();

let activeViewer: { pswp: PhotoSwipe; container: HTMLElement } | null = null;
let modalLockDepth = 0;
let savedBodyOverflow = '';

/**
 * Acquires background scroll lock + background DOM isolation (inert + aria-hidden)
 * for an open modal dialog. Reference-counted so overlapping or rapid open/close
 * sequences can never clobber the original body overflow state.
 */
function acquireModalEnvironment(root: HTMLElement): () => void {
	if (modalLockDepth === 0) {
		savedBodyOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
	}
	modalLockDepth += 1;

	const isolated: ModalIsolationEntry[] = [];
	for (const child of Array.from(document.body.children)) {
		if (!(child instanceof HTMLElement) || child === root || child.contains(root)) continue;
		isolated.push({
			el: child,
			hadInert: child.inert,
			prevAriaHidden: child.getAttribute('aria-hidden'),
		});
		child.inert = true;
		child.setAttribute('aria-hidden', 'true');
	}

	let released = false;
	return () => {
		if (released) return;
		released = true;

		for (const item of isolated) {
			if (!item.el.isConnected) continue;
			item.el.inert = item.hadInert;
			if (item.prevAriaHidden === null) item.el.removeAttribute('aria-hidden');
			else item.el.setAttribute('aria-hidden', item.prevAriaHidden);
		}

		modalLockDepth = Math.max(0, modalLockDepth - 1);
		if (modalLockDepth === 0) {
			document.body.style.overflow = savedBodyOverflow;
		}
	};
}

function getModalFocusables(root: HTMLElement): HTMLElement[] {
	return Array.from(
		root.querySelectorAll<HTMLElement>('a.pswp__icon-btn[href], button.pswp__icon-btn:not([disabled])'),
	).filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
}

function trapModalTabKey(ev: KeyboardEvent, root: HTMLElement) {
	ev.preventDefault();
	ev.stopImmediatePropagation();
	const focusables = getModalFocusables(root);
	if (focusables.length === 0) {
		root.focus({ preventScroll: true });
		return;
	}
	const curIdx = focusables.indexOf(document.activeElement as HTMLElement);
	const nextIdx =
		curIdx < 0
			? ev.shiftKey
				? focusables.length - 1
				: 0
			: (curIdx + (ev.shiftKey ? -1 : 1) + focusables.length) % focusables.length;
	focusables[nextIdx].focus({ preventScroll: true });
}

function attachFocusInGuard(root: HTMLElement, signal: AbortSignal) {
	document.addEventListener(
		'focusin',
		(ev) => {
			const target = ev.target;
			if (target instanceof Node && !root.contains(target)) {
				const focusables = getModalFocusables(root);
				(focusables[0] ?? root).focus({ preventScroll: true });
			}
		},
		{ capture: true, signal },
	);
}

export function bindGalleryLightbox(element: HTMLElement | null, entries: LightboxEntry[]): () => void {
	if (!element || entries.length === 0) return () => {};
	const container = element;

	const existing = boundGalleryContainers.get(container);
	if (existing) {
		existing.entries = entries;
		return existing.cleanup;
	}

	const containerAbort = new AbortController();
	const record = {
		entries,
		cleanup: () => {
			containerAbort.abort();
			boundGalleryContainers.delete(container);
			if (activeViewer?.container === container) {
				activeViewer.pswp.destroy();
			}
		},
	};
	boundGalleryContainers.set(container, record);

	function openEntry(targetId: string, trigger: HTMLElement) {
		if (activeViewer) return;
		const item = record.entries.find((e) => e.id === targetId);
		if (!item || item.plates.length === 0) return;

		// Scoped strictly to THIS artwork's own series/plates (1 for single work, N for series/set)
		const slides: SlideItem[] = item.plates.map((p, idx) => ({
			src: p.src,
			msrc: p.thumbSrc || (idx === 0 ? item.coverSrc : undefined),
			width: p.width,
			height: p.height,
			alt: p.alt || (item.plates.length > 1 ? `${item.title} · ${idx + 1}` : item.title),
			title: item.plates.length > 1 ? `${item.title} · ${idx + 1} / ${item.plates.length}` : item.title,
			originalHref: p.originalHref,
			originalFormat: p.originalFormat,
			pixelArt: item.pixelArt,
		}));

		const reduced =
			window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
			document.documentElement.dataset.static === '1';

		const abort = new AbortController();
		const wheelStep = createSeriesWheel();
		let pendingIndex: number | undefined;
		let pendingClose = false;
		let prevBtn: HTMLButtonElement | undefined;
		let nextBtn: HTMLButtonElement | undefined;
		let zoomBtn: HTMLButtonElement | undefined;
		let downloadLink: HTMLAnchorElement | undefined;
		let captionEl: HTMLElement | undefined;
		let releaseModal: (() => void) | null = null;

		const pswp = new PhotoSwipe({
			dataSource: slides,
			index: 0,
			mainClass: 'telysta-pswp',
			bgOpacity: 0.96,
			loop: false,
			preload: [1, 2],
			counter: false,
			zoom: false,
			close: false,
			arrowPrev: false,
			arrowNext: false,
			// Handled via document capture listener & deterministic focus restoration
			escKey: false,
			arrowKeys: false,
			returnFocus: false,
			paddingFn: (vp) => ({
				top: vp.x < 640 ? 54 : 44,
				bottom: vp.x < 640 ? 48 : 52,
				left: vp.x < 640 ? 12 : 48,
				right: vp.x < 640 ? 12 : 48,
			}),
			showHideAnimationType: reduced ? 'none' : 'fade',
			showAnimationDuration: reduced ? 0 : 180,
			hideAnimationDuration: reduced ? 0 : 160,
			zoomAnimationDuration: reduced ? 0 : 200,
			imageClickAction: 'zoom',
			doubleTapAction: 'zoom',
			bgClickAction: () => closeViewer(),
			tapAction: (_pt, e) => {
				const target = e.target as HTMLElement | null;
				if (!target?.closest('.pswp__img, .pswp__actions-bar, .pswp__series-arrow')) {
					closeViewer();
				}
			},
			initialZoomLevel: (zoomLevelObject) => {
				const data = zoomLevelObject.itemData as SlideItem | undefined;
				if (data?.pixelArt && zoomLevelObject.elementSize && zoomLevelObject.panAreaSize) {
					return Math.max(
						1,
						Math.floor(
							Math.min(
								6,
								zoomLevelObject.panAreaSize.x / zoomLevelObject.elementSize.x,
								zoomLevelObject.panAreaSize.y / zoomLevelObject.elementSize.y,
							),
						),
					);
				}
				return zoomLevelObject.fit;
			},
		});

		activeViewer = { pswp, container };

		function closeViewer() {
			if (pswp.opener.isOpening) pendingClose = true;
			else pswp.close();
		}

		function navigate(delta: number) {
			if (slides.length < 2) return;
			const nextIdx = Math.max(0, Math.min(slides.length - 1, (pendingIndex ?? pswp.currIndex) + delta));
			if (pswp.opener.isOpening) pendingIndex = nextIdx;
			else if (nextIdx !== pswp.currIndex) pswp.goTo(nextIdx);
		}

		function stepZoom(factor: number, centerPoint?: { x: number; y: number }) {
			const slide = pswp.currSlide;
			if (!slide) return;
			const minZ = Math.min(slide.zoomLevels.initial, slide.zoomLevels.fit);
			const maxZ = Math.max(slide.zoomLevels.max, slide.zoomLevels.initial * 3);
			const targetZ = Math.max(minZ, Math.min(maxZ, slide.currZoomLevel * factor));
			const pt = centerPoint || {
				x: pswp.viewportSize.x / 2,
				y: pswp.viewportSize.y / 2,
			};
			slide.zoomTo(targetZ, pt, reduced ? 0 : 160);
		}

		function syncUi() {
			const cur = pswp.currSlide?.data as SlideItem | undefined;
			if (cur && downloadLink) {
				downloadLink.href = cur.originalHref;
				const label = `下载原图 (${cur.originalFormat})`;
				downloadLink.setAttribute('aria-label', label);
				downloadLink.title = label;
			}
			if (cur && captionEl) {
				captionEl.textContent = cur.title;
			}
			if (prevBtn) prevBtn.disabled = pswp.currIndex <= 0;
			if (nextBtn) nextBtn.disabled = pswp.currIndex >= slides.length - 1;
			syncZoomIcon();
		}

		function syncZoomIcon() {
			const slide = pswp.currSlide;
			if (!zoomBtn || !slide) return;
			const isZoomed = slide.currZoomLevel > slide.zoomLevels.initial + 0.02;
			zoomBtn.innerHTML = isZoomed ? ICONS.zoomOut : ICONS.zoomIn;
			zoomBtn.title = isZoomed ? '还原大小' : '放大查看';
			zoomBtn.setAttribute('aria-label', isZoomed ? '还原大小' : '放大查看');
		}

		pswp.on('uiRegister', () => {
			pswp.ui?.registerElement({
				name: 'actions-bar',
				order: 9,
				isButton: false,
				appendTo: 'root',
				className: 'pswp__actions-bar',
				onInit: (bar) => {
					bar.setAttribute('role', 'group');
					bar.setAttribute('aria-label', '画廊查看器操作');
					if (container.hasAttribute('data-gallery-reactions')) {
						bar.append(createReactionControl('gallery', targetId, abort.signal));
					}

					// 1. Download Original Icon Button
					const dl = document.createElement('a');
					dl.className = 'pswp__icon-btn pswp__download-btn';
					dl.target = '_blank';
					dl.rel = 'noopener noreferrer';
					dl.setAttribute('download', '');
					dl.innerHTML = ICONS.download;
					dl.addEventListener('click', (e) => e.stopPropagation(), { signal: abort.signal });
					bar.append(dl);
					downloadLink = dl;

					// 2. Zoom Toggle Icon Button
					const zb = document.createElement('button');
					zb.type = 'button';
					zb.className = 'pswp__icon-btn pswp__zoom-btn';
					zb.innerHTML = ICONS.zoomIn;
					zb.addEventListener(
						'click',
						(e) => {
							e.stopPropagation();
							pswp.toggleZoom();
						},
						{ signal: abort.signal },
					);
					bar.append(zb);
					zoomBtn = zb;

					// 3. Close Icon Button
					const cb = document.createElement('button');
					cb.type = 'button';
					cb.className = 'pswp__icon-btn pswp__close-btn';
					cb.setAttribute('aria-label', '关闭查看器');
					cb.title = '关闭 (Esc)';
					cb.innerHTML = ICONS.close;
					cb.addEventListener(
						'click',
						(e) => {
							e.stopPropagation();
							closeViewer();
						},
						{ signal: abort.signal },
					);
					bar.append(cb);
				},
			});

			// Only mount Prev / Next buttons when this artwork entry is a multi-plate series!
			if (slides.length > 1) {
				pswp.ui?.registerElement({
					name: 'series-prev',
					order: 10,
					isButton: false,
					tagName: 'button',
					className: 'pswp__icon-btn pswp__series-arrow pswp__series-arrow--prev',
					appendTo: 'root',
					onInit: (el) => {
						const btn = el as HTMLButtonElement;
						btn.type = 'button';
						btn.setAttribute('aria-label', '上一张');
						btn.title = '上一张 (←)';
						btn.innerHTML = ICONS.prev;
						btn.addEventListener(
							'click',
							(e) => {
								e.stopPropagation();
								navigate(-1);
							},
							{ signal: abort.signal },
						);
						prevBtn = btn;
					},
				});

				pswp.ui?.registerElement({
					name: 'series-next',
					order: 11,
					isButton: false,
					tagName: 'button',
					className: 'pswp__icon-btn pswp__series-arrow pswp__series-arrow--next',
					appendTo: 'root',
					onInit: (el) => {
						const btn = el as HTMLButtonElement;
						btn.type = 'button';
						btn.setAttribute('aria-label', '下一张');
						btn.title = '下一张 (→)';
						btn.innerHTML = ICONS.next;
						btn.addEventListener(
							'click',
							(e) => {
								e.stopPropagation();
								navigate(1);
							},
							{ signal: abort.signal },
						);
						nextBtn = btn;
					},
				});
			}

			pswp.ui?.registerElement({
				name: 'custom-caption',
				order: 12,
				isButton: false,
				appendTo: 'root',
				className: 'pswp__custom-caption',
				onInit: (el) => {
					captionEl = el;
				},
			});
		});

		pswp.on('change', syncUi);
		pswp.on('zoomPanUpdate', syncZoomIcon);

		// Mouse wheel & trackpad response:
		// 1) Pinch / Ctrl+Wheel / Cmd+Wheel -> smooth cursor-centered zoom
		// 2) Zoomed in -> smooth 2D pan within artwork bounds
		// 3) Unzoomed in a multi-plate series -> deliberate wheel gesture steps 1 plate
		pswp.on('wheel', (event) => {
			const wheel = event.originalEvent;
			const slide = pswp.currSlide;
			if (!slide) return;
			event.preventDefault();

			if (wheel.ctrlKey || wheel.metaKey) {
				const factor = Math.exp(-wheel.deltaY * 0.0045);
				const minZ = Math.min(slide.zoomLevels.initial, slide.zoomLevels.fit);
				const maxZ = Math.max(slide.zoomLevels.max, slide.zoomLevels.initial * 4);
				const nextZ = Math.max(minZ, Math.min(maxZ, slide.currZoomLevel * factor));
				slide.zoomTo(nextZ, { x: wheel.clientX, y: wheel.clientY }, 0);
				return;
			}

			if (slide.currZoomLevel > slide.zoomLevels.initial + 0.01) {
				const modeScale = wheel.deltaMode === 1 ? 18 : wheel.deltaMode === 2 ? 400 : 1;
				const nextX = Math.max(slide.bounds.min.x, Math.min(slide.bounds.max.x, slide.pan.x - wheel.deltaX * modeScale));
				const nextY = Math.max(slide.bounds.min.y, Math.min(slide.bounds.max.y, slide.pan.y - wheel.deltaY * modeScale));
				slide.panTo(nextX, nextY);
				return;
			}

			if (slides.length > 1) {
				const delta = Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY) ? wheel.deltaX : wheel.deltaY;
				const dir = wheelStep(delta, wheel.deltaMode, performance.now());
				if (dir && !pswp.mainScroll.isShifted()) navigate(dir);
			}
		});

		pswp.on('openingAnimationEnd', () => {
			queueMicrotask(() => {
				if (abort.signal.aborted) return;
				if (pendingClose) {
					pswp.close();
					return;
				}
				if (pendingIndex !== undefined) {
					pswp.goTo(pendingIndex);
					pendingIndex = undefined;
				}
			});
		});

		pswp.on('afterInit', () => {
			const root = pswp.element!;
			root.tabIndex = -1;
			root.setAttribute('role', 'dialog');
			root.setAttribute('aria-modal', 'true');
			root.setAttribute('aria-label', item.title ? `图集查看器：${item.title}` : '图集查看器');
			root.classList.toggle('is-pixel-art', Boolean(item.pixelArt));
			releaseModal = acquireModalEnvironment(root);
			syncUi();
			root.focus({ preventScroll: true });
			attachFocusInGuard(root, abort.signal);

			// Capture-phase keyboard handler: works reliably in Safari/WebKit & Chrome immediately on open
			document.addEventListener(
				'keydown',
				(ev) => {
					if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
					if (ev.key === 'Tab') {
						trapModalTabKey(ev, root);
						return;
					}
					if (ev.key === 'Escape') {
						ev.preventDefault();
						ev.stopImmediatePropagation();
						closeViewer();
						return;
					}
					if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
						ev.preventDefault();
						ev.stopImmediatePropagation();
						navigate(ev.key === 'ArrowLeft' ? -1 : 1);
						return;
					}
					if (ev.key === '+' || ev.key === '=') {
						ev.preventDefault();
						stepZoom(1.35);
						return;
					}
					if (ev.key === '-' || ev.key === '_') {
						ev.preventDefault();
						stepZoom(1 / 1.35);
						return;
					}
					if (ev.key === '0') {
						ev.preventDefault();
						const slide = pswp.currSlide;
						if (slide) {
							slide.zoomTo(
								slide.zoomLevels.initial,
								{ x: pswp.viewportSize.x / 2, y: pswp.viewportSize.y / 2 },
								reduced ? 0 : 160,
							);
						}
					}
				},
				{ capture: true, signal: abort.signal },
			);

			// Clicking the dark backdrop area outside the image or buttons closes cleanly
			root.addEventListener(
				'click',
				(e) => {
					const target = e.target as HTMLElement | null;
					if (!target) return;
					if (
						target.classList.contains('pswp__bg') ||
						target.classList.contains('pswp__scroll-wrap') ||
						target.classList.contains('pswp__container') ||
						target.classList.contains('pswp__item') ||
						target.classList.contains('pswp__zoom-wrap')
					) {
						closeViewer();
					}
				},
				{ signal: abort.signal },
			);
		});

		pswp.on('destroy', () => {
			abort.abort();
			if (activeViewer?.pswp === pswp) activeViewer = null;
			releaseModal?.();
			releaseModal = null;
			if (trigger.isConnected) trigger.focus({ preventScroll: true });
		});

		pswp.init();
	}

	container.addEventListener(
		'click',
		(event) => {
			const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-open-lightbox]');
			if (!trigger) return;
			event.preventDefault();
			const id = trigger.dataset.openLightbox || '';
			if (id) openEntry(id, trigger);
		},
		{ signal: containerAbort.signal },
	);

	return record.cleanup;
}

function inferImageFormat(src: string): string {
	const clean = src.split('?')[0].split('#')[0];
	const ext = clean.slice(clean.lastIndexOf('.') + 1).toUpperCase();
	if (['WEBP', 'PNG', 'JPG', 'JPEG', 'AVIF', 'GIF', 'SVG'].includes(ext)) return ext;
	return 'IMG';
}

function cleanCaptionText(raw?: string): string {
	const text = (raw || '').trim();
	if (!text || /^descript$/i.test(text)) return '';
	return text;
}

/**
 * Unified single-image dark PhotoSwipe viewer for ArticleImage, CodexPlate,
 * ScreenshotImage, and ResourceHero. Reuses Telysta's dark gallery theme,
 * keyboard shortcuts (Esc, +, -, 0), backdrop close, and original download.
 */
export function bindZoomLightbox(element: HTMLElement | null, selector = '[data-zoom-image]'): () => void {
	if (!element) return () => {};
	const container = element;

	const existing = boundZoomContainers.get(container);
	if (existing) {
		if (existing.selector === selector) return existing.cleanup;
		existing.cleanup();
	}

	const containerAbort = new AbortController();
	const cleanup = () => {
		containerAbort.abort();
		boundZoomContainers.delete(container);
		if (activeViewer?.container === container) {
			activeViewer.pswp.destroy();
		}
	};
	boundZoomContainers.set(container, { selector, cleanup });

	function openSingle(trigger: HTMLElement) {
		if (activeViewer) return;
		const img = trigger.querySelector('img');
		const src = trigger.dataset.zoomSrc || img?.currentSrc || img?.getAttribute('src') || '';
		if (!src) return;

		const width = img?.naturalWidth || Number(img?.getAttribute('width')) || 1200;
		const height = img?.naturalHeight || Number(img?.getAttribute('height')) || 1200;
		const alt = cleanCaptionText(trigger.dataset.zoomAlt || img?.alt || '');
		const caption = cleanCaptionText(trigger.dataset.zoomCaption || alt);
		const dialogLabel = caption ? `图片查看器：${caption}` : alt ? `图片查看器：${alt}` : '图片查看器';
		const originalHref = trigger.dataset.zoomOriginal || src;
		const originalFormat = inferImageFormat(originalHref);

		const reduced =
			window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
			document.documentElement.dataset.static === '1';

		const abort = new AbortController();
		let pendingClose = false;
		let zoomBtn: HTMLButtonElement | undefined;
		let releaseModal: (() => void) | null = null;

		const pswp = new PhotoSwipe({
			dataSource: [{ src, width, height, alt }],
			index: 0,
			mainClass: 'telysta-pswp',
			bgOpacity: 0.96,
			loop: false,
			counter: false,
			zoom: false,
			close: false,
			arrowPrev: false,
			arrowNext: false,
			escKey: false,
			arrowKeys: false,
			returnFocus: false,
			paddingFn: (vp) => ({
				top: vp.x < 640 ? 54 : 44,
				bottom: vp.x < 640 ? 48 : 52,
				left: vp.x < 640 ? 12 : 48,
				right: vp.x < 640 ? 12 : 48,
			}),
			showHideAnimationType: reduced ? 'none' : 'fade',
			showAnimationDuration: reduced ? 0 : 180,
			hideAnimationDuration: reduced ? 0 : 160,
			zoomAnimationDuration: reduced ? 0 : 200,
			imageClickAction: 'zoom',
			doubleTapAction: 'zoom',
			bgClickAction: () => closeViewer(),
			tapAction: (_pt, e) => {
				const target = e.target as HTMLElement | null;
				if (!target?.closest('.pswp__img, .pswp__actions-bar')) {
					closeViewer();
				}
			},
			initialZoomLevel: (zl) => zl.fit,
		});

		activeViewer = { pswp, container };

		function closeViewer() {
			if (pswp.opener.isOpening) pendingClose = true;
			else pswp.close();
		}

		function stepZoom(factor: number) {
			const slide = pswp.currSlide;
			if (!slide) return;
			const minZ = Math.min(slide.zoomLevels.initial, slide.zoomLevels.fit);
			const maxZ = Math.max(slide.zoomLevels.max, slide.zoomLevels.initial * 3);
			const targetZ = Math.max(minZ, Math.min(maxZ, slide.currZoomLevel * factor));
			slide.zoomTo(targetZ, { x: pswp.viewportSize.x / 2, y: pswp.viewportSize.y / 2 }, reduced ? 0 : 160);
		}

		function syncZoomIcon() {
			const slide = pswp.currSlide;
			if (!zoomBtn || !slide) return;
			const isZoomed = slide.currZoomLevel > slide.zoomLevels.initial + 0.02;
			zoomBtn.innerHTML = isZoomed ? ICONS.zoomOut : ICONS.zoomIn;
			zoomBtn.title = isZoomed ? '还原大小' : '放大查看';
			zoomBtn.setAttribute('aria-label', isZoomed ? '还原大小' : '放大查看');
		}

		pswp.on('uiRegister', () => {
			pswp.ui?.registerElement({
				name: 'actions-bar',
				order: 9,
				isButton: false,
				appendTo: 'root',
				className: 'pswp__actions-bar',
				onInit: (bar) => {
					bar.setAttribute('role', 'group');
					bar.setAttribute('aria-label', '图片查看器操作');

					const dl = document.createElement('a');
					dl.className = 'pswp__icon-btn pswp__download-btn';
					dl.href = originalHref;
					dl.target = '_blank';
					dl.rel = 'noopener noreferrer';
					dl.setAttribute('download', '');
					const dlLabel = `下载原图 (${originalFormat})`;
					dl.setAttribute('aria-label', dlLabel);
					dl.title = dlLabel;
					dl.innerHTML = ICONS.download;
					dl.addEventListener('click', (e) => e.stopPropagation(), { signal: abort.signal });
					bar.append(dl);

					const zb = document.createElement('button');
					zb.type = 'button';
					zb.className = 'pswp__icon-btn pswp__zoom-btn';
					zb.innerHTML = ICONS.zoomIn;
					zb.addEventListener(
						'click',
						(e) => {
							e.stopPropagation();
							pswp.toggleZoom();
						},
						{ signal: abort.signal },
					);
					bar.append(zb);
					zoomBtn = zb;

					const cb = document.createElement('button');
					cb.type = 'button';
					cb.className = 'pswp__icon-btn pswp__close-btn';
					cb.setAttribute('aria-label', '关闭查看器');
					cb.title = '关闭 (Esc)';
					cb.innerHTML = ICONS.close;
					cb.addEventListener(
						'click',
						(e) => {
							e.stopPropagation();
							closeViewer();
						},
						{ signal: abort.signal },
					);
					bar.append(cb);
				},
			});

			if (caption) {
				pswp.ui?.registerElement({
					name: 'custom-caption',
					order: 12,
					isButton: false,
					appendTo: 'root',
					className: 'pswp__custom-caption',
					onInit: (el) => {
						el.textContent = caption;
					},
				});
			}
		});

		pswp.on('zoomPanUpdate', syncZoomIcon);

		pswp.on('openingAnimationEnd', () => {
			queueMicrotask(() => {
				if (!abort.signal.aborted && pendingClose) pswp.close();
			});
		});

		pswp.on('afterInit', () => {
			const root = pswp.element!;
			root.tabIndex = -1;
			root.setAttribute('role', 'dialog');
			root.setAttribute('aria-modal', 'true');
			root.setAttribute('aria-label', dialogLabel);
			releaseModal = acquireModalEnvironment(root);
			syncZoomIcon();
			root.focus({ preventScroll: true });
			attachFocusInGuard(root, abort.signal);

			document.addEventListener(
				'keydown',
				(ev) => {
					if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
					if (ev.key === 'Tab') {
						trapModalTabKey(ev, root);
						return;
					}
					if (ev.key === 'Escape') {
						ev.preventDefault();
						ev.stopImmediatePropagation();
						closeViewer();
					} else if (ev.key === '+' || ev.key === '=') {
						ev.preventDefault();
						stepZoom(1.35);
					} else if (ev.key === '-' || ev.key === '_') {
						ev.preventDefault();
						stepZoom(1 / 1.35);
					} else if (ev.key === '0') {
						ev.preventDefault();
						const slide = pswp.currSlide;
						if (slide) {
							slide.zoomTo(
								slide.zoomLevels.initial,
								{ x: pswp.viewportSize.x / 2, y: pswp.viewportSize.y / 2 },
								reduced ? 0 : 160,
							);
						}
					}
				},
				{ capture: true, signal: abort.signal },
			);

			root.addEventListener(
				'click',
				(e) => {
					const target = e.target as HTMLElement | null;
					if (!target) return;
					if (
						target.classList.contains('pswp__bg') ||
						target.classList.contains('pswp__scroll-wrap') ||
						target.classList.contains('pswp__container') ||
						target.classList.contains('pswp__item') ||
						target.classList.contains('pswp__zoom-wrap')
					) {
						closeViewer();
					}
				},
				{ signal: abort.signal },
			);
		});

		pswp.on('destroy', () => {
			abort.abort();
			if (activeViewer?.pswp === pswp) activeViewer = null;
			releaseModal?.();
			releaseModal = null;
			if (trigger.isConnected) trigger.focus({ preventScroll: true });
		});

		pswp.init();
	}

	container.addEventListener(
		'click',
		(event) => {
			const trigger = (event.target as Element | null)?.closest<HTMLElement>(selector);
			if (!trigger) return;
			event.preventDefault();
			openSingle(trigger);
		},
		{ signal: containerAbort.signal },
	);

	return cleanup;
}
