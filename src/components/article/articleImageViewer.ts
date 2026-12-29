import PhotoSwipe from 'photoswipe';
import { ARTICLE_PAGE_CONFIG } from '../../config/pages/article';
import { unlockPageScroll, lockPageScroll } from '../../lib/scrollRuntime';
import { acquireModalEnvironment, bindModalFocus, ownsModalEnvironment } from '../../../shared/browser/modalEnvironment';

function restoreTriggerFocus(trigger: HTMLElement, byKeyboard: boolean) {
	if (!trigger.isConnected) return;
	if (!byKeyboard) {
		trigger.setAttribute('data-pointer-return-focus', '');
		const clear = () => trigger.removeAttribute('data-pointer-return-focus');
		trigger.addEventListener('blur', clear, { once: true });
		trigger.addEventListener('keydown', clear, { once: true });
	}
	trigger.focus({ preventScroll: true });
}

export function openArticleImage(
	image: HTMLImageElement,
	trigger: HTMLAnchorElement,
	onDestroy: () => void,
	byKeyboard = false,
) {
	const copy = ARTICLE_PAGE_CONFIG.imageViewer;
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const isInlineTextLink = !image.isConnected;
	const rect = !isInlineTextLink ? image.getBoundingClientRect() : null;
	const hasVisibleThumb = Boolean(rect && rect.width > 12 && rect.height > 12);
	const src = image.currentSrc || image.src;
	const zh = !document.documentElement.lang.startsWith('en');

	const viewer = new PhotoSwipe({
		dataSource: [{
			src,
			msrc: hasVisibleThumb ? src : undefined,
			element: hasVisibleThumb ? image : undefined,
			width: image.naturalWidth || 1200,
			height: image.naturalHeight || 900,
			alt: image.alt,
		}],
		mainClass: isInlineTextLink ? 'article-lightbox article-lightbox--inline' : 'article-lightbox',
		bgOpacity: 0.94,
		showHideAnimationType: reduced ? 'none' : hasVisibleThumb ? 'zoom' : 'fade',
		showAnimationDuration: reduced ? 0 : hasVisibleThumb ? 200 : 220,
		hideAnimationDuration: reduced ? 0 : 180,
		zoomAnimationDuration: reduced ? 0 : 200,
		easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
		paddingFn: viewport => ({
			top: viewport.x < 640 ? 54 : 58,
			bottom: viewport.x < 640 ? 46 : 52,
			left: viewport.x < 640 ? 14 : 40,
			right: viewport.x < 640 ? 14 : 40,
		}),
		counter: false,
		arrowPrev: false,
		arrowNext: false,
		loop: false,
		closeTitle: copy.closeLabel,
		zoomTitle: copy.zoomLabel,
		errorMsg: copy.errorLabel,
		wheelToZoom: true,
		imageClickAction: 'zoom',
		doubleTapAction: 'zoom',
		bgClickAction: () => closeViewer(),
		tapAction: (_pt, event) => {
			const target = event.target as HTMLElement | null;
			if (!target?.closest('.pswp__img, .pswp__top-bar, .pswp__button')) {
				closeViewer();
			}
		},
		clickToCloseNonZoomable: false,
		returnFocus: false,
		escKey: false,
	});

	const abort = new AbortController();
	let releaseModal: (() => void) | undefined;
	let hadModalClass = false;
	let locked = false;
	let pendingClose = false;
	let pendingZoom = false;
	let hintEl: HTMLElement | undefined;

	function closeViewer() {
		if (viewer.opener.isOpening) pendingClose = true;
		else viewer.close();
	}

	viewer.on('uiRegister', () => {
		viewer.ui?.registerElement({
			name: 'article-lightbox-hint',
			order: 12,
			isButton: false,
			appendTo: 'root',
			className: 'article-lightbox__hint',
			onInit: (el) => {
				const caption = image.alt?.trim();
				const closeTip = zh ? '点击图片放大 · 点击空白处或按 Esc 关闭' : 'Click image to zoom · Click outside or press Esc to close';
				el.textContent = caption ? `${caption} · ${closeTip}` : closeTip;
				hintEl = el;
			},
		});
	});

	viewer.on('zoomPanUpdate', () => {
		const root = viewer.element;
		const slide = viewer.currSlide;
		if (!root || !slide) return;
		const zoomed = slide.currZoomLevel > slide.zoomLevels.initial + 0.02;
		root.classList.toggle('is-zoomed', zoomed);
		if (hintEl) {
			const caption = image.alt?.trim();
			const tip = zoomed
				? (zh ? '拖动查看细节 · 点击图片还原 · 点击空白处关闭' : 'Drag to pan · Click image to reset · Click outside to close')
				: (zh ? '点击图片放大 · 点击空白处或按 Esc 关闭' : 'Click image to zoom · Click outside or press Esc to close');
			hintEl.textContent = caption ? `${caption} · ${tip}` : tip;
		}
	});

	viewer.on('afterInit', () => {
		const root = viewer.element!;
		root.setAttribute('aria-label', `${copy.dialogLabel}${image.alt ? `：${image.alt}` : ''}`);
		root.setAttribute('data-scroll-native', '');
		lockPageScroll();
		locked = true;
		releaseModal = acquireModalEnvironment(root);
		hadModalClass = document.documentElement.classList.contains('has-modal-open');
		document.documentElement.classList.add('has-modal-open');
		root.focus({ preventScroll: true });
		bindModalFocus(root, 'button:not([disabled])', abort.signal);

		if (isInlineTextLink && !reduced) {
			requestAnimationFrame(() => root.classList.add('is-inline-entered'));
		}

		root.addEventListener('click', event => {
			if (!(event.target instanceof Element)) return;
			if (event.target.closest('.pswp__button--close')) {
				event.stopImmediatePropagation();
				closeViewer();
				return;
			}
			if (event.target.closest('.pswp__button--zoom') && viewer.opener.isOpening) {
				pendingZoom = true;
				return;
			}
			if (event.target.matches('.pswp__bg, .pswp__scroll-wrap, .pswp__container, .pswp__item, .pswp__zoom-wrap')) {
				closeViewer();
			}
		}, { capture: true, signal: abort.signal });

		// PhotoSwipe binds its keys after opening; accept Escape even during entrance animation.
		document.addEventListener('keydown', event => {
			if (!ownsModalEnvironment(root) || event.key !== 'Escape') return;
			event.preventDefault();
			event.stopImmediatePropagation();
			closeViewer();
		}, { capture: true, signal: abort.signal });
	});

	viewer.on('close', () => {
		viewer.element?.classList.remove('is-inline-entered');
		viewer.element?.classList.add('is-closing');
	});

	viewer.on('openingAnimationEnd', () => {
		if (pendingClose) {
			queueMicrotask(() => { if (!abort.signal.aborted) viewer.close(); });
		} else if (pendingZoom) {
			pendingZoom = false;
			queueMicrotask(() => { if (!abort.signal.aborted) viewer.toggleZoom(); });
		}
	});

	viewer.on('destroy', () => {
		abort.abort();
		if (locked) {
			releaseModal?.();
			if (!hadModalClass) document.documentElement.classList.remove('has-modal-open');
			unlockPageScroll();
		}
		restoreTriggerFocus(trigger, byKeyboard);
		onDestroy();
	});

	try { viewer.init(); } catch (error) { viewer.destroy(); throw error; }
	return viewer;
}
