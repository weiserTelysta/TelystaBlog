import { bind, icon } from './ui.js';

export function mountAccountMenu(account) {
	const menu = account.querySelector('#account-menu');
	const trigger = account.querySelector('#menu-trigger');
	const dismiss = menu.querySelector('#menu-close');

	let openedByPointer = false;

	function close({ focus = true } = {}) {
		if (!menu.open) return;
		delete menu.dataset.openedBy;
		menu.close();
		trigger.setAttribute('aria-expanded', 'false');
		if (focus && !account.hidden) trigger.focus({ preventScroll: true });
	}

	trigger.append(icon('menu'));
	dismiss.append(icon('close'));
	bind(trigger, ['打开导航', 'Open navigation'], 'aria-label');
	bind(dismiss, ['关闭导航', 'Close navigation'], 'aria-label');
	trigger.addEventListener('pointerdown', () => {
		openedByPointer = true;
	});
	trigger.addEventListener('keydown', () => {
		openedByPointer = false;
	});
	trigger.addEventListener('click', () => {
		if (menu.open) return;
		if (openedByPointer) menu.dataset.openedBy = 'pointer';
		else delete menu.dataset.openedBy;
		openedByPointer = false;
		menu.showModal();
		const nav = menu.querySelector('#navigation');
		if (nav) nav.scrollTop = 0;
		trigger.setAttribute('aria-expanded', 'true');
	});
	menu.addEventListener('keydown', (event) => {
		if (event.key === 'Tab') delete menu.dataset.openedBy;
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
