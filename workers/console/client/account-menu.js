import { bind, icon } from './ui.js';

export function mountAccountMenu(account) {
	const menu = account.querySelector('#account-menu');
	const trigger = account.querySelector('#menu-trigger');
	const dismiss = menu.querySelector('#menu-close');

	function close({ focus = true } = {}) {
		if (!menu.open) return;
		menu.close();
		trigger.setAttribute('aria-expanded', 'false');
		if (focus && !account.hidden) trigger.focus({ preventScroll: true });
	}

	trigger.append(icon('menu'));
	dismiss.append(icon('close'));
	bind(trigger, ['打开导航', 'Open navigation'], 'aria-label');
	bind(dismiss, ['关闭导航', 'Close navigation'], 'aria-label');
	trigger.addEventListener('click', () => {
		if (menu.open) return;
		menu.showModal();
		trigger.setAttribute('aria-expanded', 'true');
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
	window.addEventListener('pagehide', () => close({ focus: false }));
	return { close };
}
