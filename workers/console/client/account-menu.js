import { bind, icon } from './ui.js';

export function mountAccountMenu(account) {
	const menu = document.querySelector('#mobile-menu');
	const sidebar = account.querySelector('#console-sidebar');
	const trigger = account.querySelector('#menu-trigger');
	const dismiss = sidebar.querySelector('#menu-close');
	const toggle = account.querySelector('#sidebar-toggle');
	const desktop = matchMedia('(width > 860px)');
	const sidebarKey = 'telysta.console.sidebar';

	function setCollapsed(collapsed) {
		account.toggleAttribute('data-sidebar-collapsed', collapsed);
		toggle.setAttribute('aria-expanded', String(!collapsed));
		bind(toggle, collapsed ? ['展开侧栏', 'Expand sidebar'] : ['收起侧栏', 'Collapse sidebar'], 'aria-label');
	}

	toggle.append(icon('rail'));
	let initiallyCollapsed = false;
	try { initiallyCollapsed = localStorage.getItem(sidebarKey) === 'collapsed'; } catch {}
	setCollapsed(initiallyCollapsed);
	toggle.addEventListener('click', () => {
		const collapsed = !account.hasAttribute('data-sidebar-collapsed');
		if (collapsed && sidebar.contains(document.activeElement)) toggle.focus();
		setCollapsed(collapsed);
		try { localStorage.setItem(sidebarKey, collapsed ? 'collapsed' : 'expanded'); } catch {}
	});

	function restore(restoreFocus) {
		account.prepend(sidebar);
		trigger.setAttribute('aria-expanded', 'false');
		if (restoreFocus && !account.hidden && !desktop.matches) trigger.focus({ preventScroll: true });
	}

	function close({ focus = true } = {}) {
		if (!menu.open) return;
		menu.close();
		restore(focus);
	}

	trigger.append(icon('menu'));
	dismiss.append(icon('close'));
	bind(trigger, ['打开导航', 'Open navigation'], 'aria-label');
	bind(dismiss, ['关闭导航', 'Close navigation'], 'aria-label');
	trigger.addEventListener('click', () => {
		if (desktop.matches || menu.open) return;
		menu.append(sidebar);
		menu.showModal();
		trigger.setAttribute('aria-expanded', 'true');
		dismiss.focus();
	});
	dismiss.addEventListener('click', () => close());
	menu.addEventListener('cancel', (event) => {
		event.preventDefault();
		close();
	});
	menu.addEventListener('click', (event) => {
		const bounds = menu.getBoundingClientRect();
		if (event.target === menu
			&& (event.clientX < bounds.left || event.clientX > bounds.right
				|| event.clientY < bounds.top || event.clientY > bounds.bottom)) close();
	});
	menu.addEventListener('close', () => {
		if (!menu.open && sidebar.parentElement === menu) restore(true);
	});
	desktop.addEventListener('change', (event) => {
		if (event.matches && menu.open) {
			close({ focus: false });
			toggle.focus({ preventScroll: true });
		}
	});
	window.addEventListener('pagehide', () => close({ focus: false }));
	return { close };
}
