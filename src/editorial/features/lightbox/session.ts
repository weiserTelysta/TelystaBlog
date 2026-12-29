import type PhotoSwipe from 'photoswipe';
import 'photoswipe/style.css';
import '../../styles/lightbox.css';
import { acquireModalEnvironment, bindModalFocus, ownsModalEnvironment } from '../../../../shared/browser/modalEnvironment';

let active: { viewer: PhotoSwipe; owner: HTMLElement } | undefined;

export function isLightboxOpen() {
	return Boolean(active);
}

export function disposeLightbox(owner: HTMLElement) {
	if (active?.owner === owner) active.viewer.destroy();
}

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

export function trackLightbox(
	viewer: PhotoSwipe,
	owner: HTMLElement,
	trigger: HTMLElement,
	abort: AbortController,
	byKeyboard = false,
) {
	active = { viewer, owner };
	let pendingClose = false;
	let release: (() => void) | undefined;

	function close() {
		if (viewer.opener.isOpening) pendingClose = true;
		else viewer.close();
	}

	function useDialog(label: string) {
		const root = viewer.element!;
		root.tabIndex = -1;
		root.setAttribute('role', 'dialog');
		root.setAttribute('aria-modal', 'true');
		root.setAttribute('aria-label', label);
		release = acquireModalEnvironment(root);
		bindModalFocus(root, 'a.pswp__icon-btn[href], button.pswp__icon-btn:not([disabled])', abort.signal);
		root.focus({ preventScroll: true });

		document.addEventListener('keydown', (event) => {
			if (!ownsModalEnvironment(root) || event.key !== 'Escape' || event.altKey || event.ctrlKey || event.metaKey) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			close();
		}, { capture: true, signal: abort.signal });

		root.addEventListener('click', (event) => {
			const target = event.target;
			if (target instanceof Element && target.matches('.pswp__bg, .pswp__scroll-wrap, .pswp__container, .pswp__item, .pswp__zoom-wrap')) {
				close();
			}
		}, { signal: abort.signal });
		return root;
	}

	viewer.on('openingAnimationEnd', () => {
		if (pendingClose) queueMicrotask(() => { if (!abort.signal.aborted) viewer.close(); });
	});
	viewer.on('destroy', () => {
		abort.abort();
		if (active?.viewer === viewer) active = undefined;
		release?.();
		restoreTriggerFocus(trigger, byKeyboard);
	});

	return { close, useDialog, isClosing: () => pendingClose };
}
