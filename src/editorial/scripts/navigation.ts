import { bindDrawer } from './motion';

export function mountNavigation(root: HTMLElement) {
	const desktopUtility = document.querySelector<HTMLElement>('.sidebar .sidebar__secondary');
	const sidebarToggle = document.querySelector<HTMLButtonElement>('[data-sidebar-toggle]');
	function syncSidebarControls() {
		const collapsed = root.dataset.sidebar === 'collapsed';
		if (desktopUtility) desktopUtility.inert = collapsed;
		sidebarToggle?.setAttribute('aria-expanded', String(!collapsed));
	}
	new MutationObserver(syncSidebarControls).observe(root, { attributeFilter: ['data-sidebar'] });

	function setSidebar(collapsed: boolean) {
		root.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
		const key = root.dataset.sidebarPreferenceKey;
		if (key) {
			try { localStorage.setItem(key, root.dataset.sidebar); } catch {}
		}
	}
	sidebarToggle?.addEventListener('click', () => {
		setSidebar(root.dataset.sidebar !== 'collapsed');
	});
	document.addEventListener('keydown', (event) => {
		if (event.key !== '[' || event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('input, textarea, select, [contenteditable]')) return;
		setSidebar(root.dataset.sidebar !== 'collapsed');
	});

	const mobileOpen = document.querySelector<HTMLButtonElement>('[data-mobile-open]');
	const mobileDrawer = document.querySelector<HTMLDialogElement>('[data-mobile-drawer]');
	const readingContents = document.querySelector<HTMLDetailsElement>('.mobile-header [data-article-toc-disclosure]');
	const mobileMotion = bindDrawer(mobileDrawer, document.querySelector('[data-mobile-close]'));
	mobileOpen?.addEventListener('click', () => {
		if (readingContents) readingContents.open = false;
		mobileMotion.open();
		mobileOpen.setAttribute('aria-expanded', 'true');
	});
	mobileDrawer?.addEventListener('close', () => {
		mobileOpen?.setAttribute('aria-expanded', 'false');
		mobileOpen?.focus({ preventScroll: true });
	});
	window.addEventListener('pagehide', () => {
		// Return from the browser's page cache with the drawer closed.
		if (!mobileDrawer?.open) return;
		mobileDrawer.close();
		mobileOpen?.setAttribute('aria-expanded', 'false');
	});

	if (mobileDrawer && typeof mobileDrawer.showModal === 'function') {
		mobileOpen?.closest('.mobile-header')?.setAttribute('data-mobile-navigation-ready', '');
	}
	syncSidebarControls();
}
