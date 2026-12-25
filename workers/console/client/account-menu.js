import { bind, icon } from './ui.js';

const STORAGE_KEY = 'telysta.console.sidebar';

export function mountAccountMenu(account) {
	const sidebar = account.querySelector('#account-menu');
	const backdrop = account.querySelector('#sidebar-backdrop');
	const trigger = account.querySelector('#menu-trigger');
	const dismiss = sidebar.querySelector('#menu-close');
	const desktopMq = window.matchMedia('(min-width: 960px)');

	let mobileOpen = false;
	let desktopCollapsed = false;
	try {
		desktopCollapsed = localStorage.getItem(STORAGE_KEY) === 'collapsed';
	} catch {}

	const isDesktop = () => desktopMq.matches;

	function syncState() {
		if (isDesktop()) {
			mobileOpen = false;
			sidebar.classList.remove('is-open');
			if (backdrop) backdrop.hidden = true;
			account.classList.toggle('console-shell--collapsed', desktopCollapsed);
			trigger.setAttribute('aria-expanded', String(!desktopCollapsed));
			bind(
				trigger,
				desktopCollapsed ? ['展开导航', 'Expand navigation'] : ['收起导航', 'Collapse navigation'],
				'aria-label'
			);
			trigger.replaceChildren(icon('sidebar'));
		} else {
			account.classList.remove('console-shell--collapsed');
			sidebar.classList.toggle('is-open', mobileOpen);
			if (backdrop) backdrop.hidden = !mobileOpen;
			trigger.setAttribute('aria-expanded', String(mobileOpen));
			bind(
				trigger,
				mobileOpen ? ['关闭导航', 'Close navigation'] : ['打开导航', 'Open navigation'],
				'aria-label'
			);
			trigger.replaceChildren(icon('menu'));
		}
	}

	function openMobile() {
		if (isDesktop() || mobileOpen) return;
		mobileOpen = true;
		syncState();
		const nav = sidebar.querySelector('#navigation');
		if (nav) nav.scrollTop = 0;
		dismiss?.focus({ preventScroll: true });
	}

	function close({ focus = true } = {}) {
		if (isDesktop() || !mobileOpen) return;
		mobileOpen = false;
		syncState();
		if (focus && !account.hidden) trigger.focus({ preventScroll: true });
	}

	dismiss.append(icon('close'));
	bind(dismiss, ['关闭导航', 'Close navigation'], 'aria-label');

	trigger.addEventListener('click', () => {
		if (isDesktop()) {
			desktopCollapsed = !desktopCollapsed;
			try {
				localStorage.setItem(STORAGE_KEY, desktopCollapsed ? 'collapsed' : 'expanded');
			} catch {}
			syncState();
		} else if (mobileOpen) {
			close();
		} else {
			openMobile();
		}
	});

	dismiss.addEventListener('click', () => close());
	backdrop?.addEventListener('click', () => close());
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && mobileOpen) {
			event.preventDefault();
			close();
		}
	});
	desktopMq.addEventListener('change', () => syncState());
	window.addEventListener('pagehide', () => close({ focus: false }));

	syncState();
	return { close, syncState };
}
