import { bindDrawer } from './motion';

const mounts = new WeakMap<HTMLElement, () => void>();

export function mountNavigation(root: HTMLElement) {
	const mounted = mounts.get(root);
	if (mounted) return mounted;
	const doc = root.ownerDocument;
	const win = doc.defaultView;
	const lifecycle = new AbortController();
	const options = { signal: lifecycle.signal };
	const sidebarToggle = doc.querySelector<HTMLButtonElement>('[data-sidebar-toggle]');
	function syncSidebarControls() {
		const collapsed = root.dataset.sidebar === 'collapsed';
		sidebarToggle?.setAttribute('aria-expanded', String(!collapsed));
		sidebarToggle?.setAttribute('data-tip', collapsed ? 'Expand' : 'Collapse');
	}
	const observer = new MutationObserver(syncSidebarControls);
	observer.observe(root, { attributeFilter: ['data-sidebar'] });

	function setSidebar(collapsed: boolean) {
		root.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
		const key = root.dataset.sidebarPreferenceKey;
		if (key) {
			try { localStorage.setItem(key, root.dataset.sidebar); } catch {}
		}
	}
	sidebarToggle?.addEventListener('click', () => {
		setSidebar(root.dataset.sidebar !== 'collapsed');
	}, options);
	doc.addEventListener('keydown', (event) => {
		if (event.key !== '[' || event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable]')) return;
		setSidebar(root.dataset.sidebar !== 'collapsed');
	}, options);
	if (root.hasAttribute('data-overlay-sidebar')) {
		const sidebar = sidebarToggle?.closest('.sidebar');
		const desktop = win?.matchMedia('(width > 900px)');
		const isOpen = () => desktop?.matches && root.dataset.sidebar === 'expanded';
		doc.addEventListener('pointerdown', (event) => {
			if (isOpen() && !sidebar?.contains(event.target as Node)) setSidebar(true);
		}, options);
		doc.addEventListener('keydown', (event) => {
			if (event.key !== 'Escape' || event.defaultPrevented || !isOpen() || doc.querySelector('dialog[open]')) return;
			if (sidebar?.contains(doc.activeElement)) sidebarToggle?.focus({ preventScroll: true });
			setSidebar(true);
		}, options);
	}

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
		observer.disconnect();
		if (sidebarToggle) sidebarToggle.disabled = true;
		mobileMotion.dismiss();
		mobileOpen?.setAttribute('aria-expanded', 'false');
		mobileHeader?.removeAttribute('data-mobile-navigation-ready');
		mounts.delete(root);
	}
	mounts.set(root, destroy);
	win?.addEventListener('pagehide', (event) => {
		// Cache the home page and mobile drawer in their closed state.
		if (event.persisted && root.hasAttribute('data-sidebar-reset-on-entry')) setSidebar(true);
		mobileMotion.dismiss();
		mobileOpen?.setAttribute('aria-expanded', 'false');
		if (!event.persisted) destroy();
	}, options);

	if (mobileDrawer && typeof mobileDrawer.showModal === 'function') {
		mobileHeader?.setAttribute('data-mobile-navigation-ready', '');
	}
	syncSidebarControls();
	if (sidebarToggle) sidebarToggle.disabled = false;
	return destroy;
}
