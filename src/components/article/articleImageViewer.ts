import PhotoSwipe from 'photoswipe';
import { ARTICLE_PAGE_CONFIG } from '../../config/pages/article';
import { unlockPageScroll, lockPageScroll } from '../../lib/scrollRuntime';
import { acquireModalEnvironment, bindModalFocus, ownsModalEnvironment } from '../../../shared/browser/modalEnvironment';

export function openArticleImage(image: HTMLImageElement, trigger: HTMLAnchorElement, onDestroy: () => void) {
	const copy = ARTICLE_PAGE_CONFIG.imageViewer;
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const viewer = new PhotoSwipe({
		dataSource: [{ src: image.currentSrc || image.src, width: image.naturalWidth, height: image.naturalHeight, alt: image.alt }],
		mainClass: 'article-lightbox', bgOpacity: 0.96,
		showHideAnimationType: 'fade', showAnimationDuration: reduced ? 0 : 180,
		hideAnimationDuration: reduced ? 0 : 160, zoomAnimationDuration: reduced ? 0 : 180,
		paddingFn: viewport => ({ top: 60, bottom: 24, left: viewport.x < 640 ? 12 : 32, right: viewport.x < 640 ? 12 : 32 }),
		counter: false, arrowPrev: false, arrowNext: false, loop: false,
		closeTitle: copy.closeLabel, zoomTitle: copy.zoomLabel, errorMsg: copy.errorLabel,
		wheelToZoom: true, imageClickAction: 'zoom', doubleTapAction: 'zoom',
		clickToCloseNonZoomable: false, returnFocus: false, escKey: false,
	});
	const abort = new AbortController();
	let releaseModal: (() => void) | undefined;
	let hadModalClass = false;
	let locked = false;
	let pendingClose = false;
	function closeViewer() {
		if (viewer.opener.isOpening) pendingClose = true;
		else viewer.close();
	}
	viewer.on('afterInit', () => {
		const root = viewer.element!;
		root.setAttribute('aria-label', `${copy.dialogLabel}${image.alt ? `：${image.alt}` : ''}`);
		root.setAttribute('data-scroll-native', '');
		releaseModal = acquireModalEnvironment(root);
		hadModalClass = document.documentElement.classList.contains('has-modal-open');
		document.documentElement.classList.add('has-modal-open');
		lockPageScroll();
		locked = true;
		root.focus({ preventScroll: true });
		bindModalFocus(root, 'button:not([disabled])', abort.signal);
		root.addEventListener('click', event => {
			if (!(event.target instanceof Element) || !event.target.closest('.pswp__button--close')) return;
			event.stopImmediatePropagation();
			closeViewer();
		}, { capture: true, signal: abort.signal });
		// PhotoSwipe binds its keys after opening; accept Escape even during fade-in.
		document.addEventListener('keydown', event => {
			if (!ownsModalEnvironment(root) || event.key !== 'Escape') return;
			event.preventDefault();
			event.stopImmediatePropagation();
			closeViewer();
		}, { capture: true, signal: abort.signal });
	});
	viewer.on('openingAnimationEnd', () => {
		if (pendingClose) queueMicrotask(() => { if (!abort.signal.aborted) viewer.close(); });
	});
	viewer.on('destroy', () => {
		abort.abort();
		if (locked) {
			releaseModal?.();
			if (!hadModalClass) document.documentElement.classList.remove('has-modal-open');
			unlockPageScroll();
		}
		if (trigger.isConnected) trigger.focus({ preventScroll: true });
		onDestroy();
	});
	try { viewer.init(); } catch (error) { viewer.destroy(); throw error; }
	return viewer;
}
