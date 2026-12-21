import { bindDrawer } from './motion';

const mounts = new WeakMap<HTMLElement, () => void>();

export function mountNavigation(root: HTMLElement) {
	const mounted = mounts.get(root);
	if (mounted) return mounted;
	const doc = root.ownerDocument;
	const win = doc.defaultView;
	const lifecycle = new AbortController();
	const options = { signal: lifecycle.signal };
	const mobileOpen = doc.querySelector<HTMLButtonElement>('[data-mobile-open]');
	const mobileDrawer = doc.querySelector<HTMLDialogElement>('[data-mobile-drawer]');
	const mobileHeader = mobileOpen?.closest('.mobile-header');
	const readingContents = mobileHeader?.querySelector<HTMLDetailsElement>('[data-article-toc-disclosure]');
	const mobileMotion = bindDrawer(mobileDrawer, doc.querySelector('[data-mobile-close]'), options.signal);
	mobileOpen?.addEventListener('click', () => {
		if (readingContents) readingContents.open = false;
		mobileMotion.open();
		mobileOpen.setAttribute('aria-expanded', String(!!mobileDrawer?.open));
	}, options);
	mobileDrawer?.addEventListener('close', () => {
		if (mobileDrawer.open) return;
		mobileOpen?.setAttribute('aria-expanded', 'false');
		mobileOpen?.focus({ preventScroll: true });
	}, options);
	function destroy() {
		lifecycle.abort();
		mobileMotion.dismiss();
		mobileOpen?.setAttribute('aria-expanded', 'false');
		mobileHeader?.removeAttribute('data-mobile-navigation-ready');
		mounts.delete(root);
	}
	mounts.set(root, destroy);
	win?.addEventListener('pagehide', (event) => {
		// Cache the home page and mobile drawer in their closed state.
		mobileMotion.dismiss();
		mobileOpen?.setAttribute('aria-expanded', 'false');
		if (!event.persisted) destroy();
	}, options);

	if (mobileDrawer && typeof mobileDrawer.showModal === 'function') {
		mobileHeader?.setAttribute('data-mobile-navigation-ready', '');
	}
	return destroy;
}
