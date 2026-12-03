import PhotoSwipe from 'photoswipe';
import { ICONS } from './icons';
import { disposeLightbox, isLightboxOpen, trackLightbox } from './session';
import '@site/styles/reactions.scss';
import { createReactionControl } from '@site/lib/reactionsClient';
import type { LightboxEntry, SlideItem } from './types';
export type { LightboxEntry } from './types';

const boundGalleryContainers = new WeakMap<
	HTMLElement,
	{
		entries: LightboxEntry[];
		cleanup: () => void;
	}
>();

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

export function bindGalleryLightbox(element: HTMLElement | null, entries: LightboxEntry[]): () => void {
	if (!element || entries.length === 0) return () => {};
	const container = element;

	const existing = boundGalleryContainers.get(container);
	if (existing) {
		existing.entries = entries;
		return existing.cleanup;
	}

	const containerAbort = new AbortController();
	const record: { entries: LightboxEntry[]; cleanup: () => void } = {
		entries,
		cleanup: () => {
			if (boundGalleryContainers.get(container) !== record) return;
			containerAbort.abort();
			boundGalleryContainers.delete(container);
			disposeLightbox(container);
		},
	};
	boundGalleryContainers.set(container, record);

	function openEntry(targetId: string, trigger: HTMLElement) {
		if (isLightboxOpen()) return;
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
		let prevBtn: HTMLButtonElement | undefined;
		let nextBtn: HTMLButtonElement | undefined;
		let zoomBtn: HTMLButtonElement | undefined;
		let downloadLink: HTMLAnchorElement | undefined;
		let captionEl: HTMLElement | undefined;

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

		const session = trackLightbox(pswp, container, trigger, abort);
		const closeViewer = session.close;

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
				if (abort.signal.aborted || session.isClosing()) return;
				if (pendingIndex !== undefined) {
					pswp.goTo(pendingIndex);
					pendingIndex = undefined;
				}
			});
		});

		pswp.on('afterInit', () => {
			const root = session.useDialog(item.title ? '图集查看器：' + item.title : '图集查看器');
			root.classList.toggle('is-pixel-art', Boolean(item.pixelArt));
			syncUi();

			document.addEventListener(
				'keydown',
				(ev) => {
					if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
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
		});

		try { pswp.init(); } catch (error) { pswp.destroy(); throw error; }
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
