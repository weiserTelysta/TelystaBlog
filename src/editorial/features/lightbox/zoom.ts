import PhotoSwipe from 'photoswipe';
import { ICONS } from './icons';
import { disposeLightbox, isLightboxOpen, trackLightbox } from './session';

const boundZoomContainers = new WeakMap<
	HTMLElement,
	{
		selector: string;
		cleanup: () => void;
	}
>();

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
		if (boundZoomContainers.get(container)?.cleanup !== cleanup) return;
		containerAbort.abort();
		boundZoomContainers.delete(container);
		disposeLightbox(container);
	};
	boundZoomContainers.set(container, { selector, cleanup });

	function openSingle(trigger: HTMLElement) {
		if (isLightboxOpen()) return;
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
		let zoomBtn: HTMLButtonElement | undefined;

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

		const session = trackLightbox(pswp, container, trigger, abort);
		const closeViewer = session.close;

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

		pswp.on('afterInit', () => {
			session.useDialog(dialogLabel);
			syncZoomIcon();

			document.addEventListener(
				'keydown',
				(ev) => {
					if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
					if (ev.key === '+' || ev.key === '=') {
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

		});

		try { pswp.init(); } catch (error) { pswp.destroy(); throw error; }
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
