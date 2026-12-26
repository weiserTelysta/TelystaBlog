const copies = new WeakMap();
let language;
try {
	language =
		localStorage.getItem('telysta.console.locale') === 'en' ? 'en' : 'zh';
} catch {
	language = 'zh';
}
export const locale = () => language;
export const word = (value) => {
	const pair = typeof value === 'function' ? value() : value;
	return Array.isArray(pair)
		? pair[language === 'en' ? 1 : 0]
		: String(pair ?? '');
};
export function bind(node, value, attribute) {
	const mapping = copies.get(node) || new Map();
	mapping.set(attribute || 'text', value);
	copies.set(node, mapping);
	node.dataset.consoleCopy = '';
	apply(node);
	return node;
}
function apply(node) {
	for (const [attribute, value] of copies.get(node) || []) {
		if (attribute === 'text') node.textContent = word(value);
		else node.setAttribute(attribute, word(value));
	}
}
export function setLocale(next) {
	language = next === 'en' ? 'en' : 'zh';
	document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
	try {
		localStorage.setItem('telysta.console.locale', language);
	} catch {}
	for (const node of document.querySelectorAll('[data-console-copy]'))
		apply(node);
	window.dispatchEvent(
		new CustomEvent('console-locale-change', { detail: language })
	);
}
export function el(tag, label = '', className = '') {
	const node = document.createElement(tag);
	if (label) bind(node, label);
	if (className) node.className = className;
	return node;
}
export function button(label, action, className = '') {
	const node = el('button', label, className);
	node.type = 'button';
	node.addEventListener('click', action);
	return node;
}
export function field(label, control, hint) {
	const group = el('div', '', 'field'),
		caption = el('label', label);
	control.id ||= 'console-field-' + crypto.randomUUID();
	caption.htmlFor = control.id;
	group.append(caption, control);
	if (hint) {
		const help = el('p', hint, 'field-help');
		help.id = control.id + '-help';
		control.setAttribute('aria-describedby', help.id);
		group.append(help);
	}
	return group;
}
export function icon(name) {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('width', '20');
	svg.setAttribute('height', '20');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('stroke', 'currentColor');
	svg.setAttribute('stroke-width', '1.5');
	svg.setAttribute('aria-hidden', 'true');
	const paths = {
		eye: [
			'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z',
			'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
		],
		eyeOff: [
			'm3 3 18 18',
			'M10.6 5.1 12 5c6.5 0 10 7 10 7s-1.1 2.2-3.2 4.1M6.1 6.1C3.4 8 2 12 2 12s3.5 7 10 7c1.7 0 3.3-.5 4.6-1.2'
		],
		comment: ['M3 3h18v14H8l-5 4ZM7 7h10M7 12h7'],
		menu: ['M4 6h16M4 12h16M4 18h16'],
		rail: ['m14 6-6 6 6 6'],
		close: ['m6 6 12 12M18 6 6 18'],
		home: ['m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9'],
		file: ['M14 2H5v20h14V7Zm0 0v6h5M8 12h8M8 16h8'],
		book: ['M3 3h7l2 2 2-2h7v17h-7l-2 2-2-2H3ZM12 5v17'],
		image: ['M3 3h18v18H3ZM3 17l6-6 5 5 3-3 4 4M17 7h.01'],
		settings: ['M4 7h16M4 17h16M8 4v6M16 14v6'],
		users: [
			'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.9',
			'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'
		],
		device: ['M3 4h18v13H3ZM8 21h8M12 17v4'],
		archive: ['M3 3h18v5H3ZM5 8v13h14V8M10 12h4'],
		sync: ['M21 12a9 9 0 0 1-15.5 6.36M3 12a9 9 0 0 1 15.5-6.36', 'M18 3v4h-4M6 21v-4h4'],
		plus: ['M12 5v14M5 12h14'],
		upload: ['m7 8 5-5 5 5M12 3v12M3 15v6h18v-6'],
		history: ['M3 4v5h5M3 9a9 9 0 1 1-.1 5M12 7v5l3 2'],
		search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM21 21l-4.35-4.35'],
		chevronLeft: ['m15 18-6-6 6-6'],
		externalLink: ['M14 4h6v6M10 14 20 4M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6'],
		shield: ['M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z'],
		info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 16v-4M12 8h.01'],
		check: ['m5 12 5 5L20 7'],
		sliders: ['M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M10 16v4'],
		sidebar: ['M4 4h16v16H4ZM9 4v16'],
		link: ['M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07'],
		music: ['M9 18V5l12-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
		layers: ['m12 2 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 17l9 5 9-5'],
		user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z']
	};
	for (const d of paths[name] || paths.file) {
		const path = document.createElementNS(svg.namespaceURI, 'path');
		path.setAttribute('d', d);
		svg.append(path);
	}
	return svg;
}
let confirmation;
export function ask(message) {
	if (confirmation) return Promise.resolve(false);
	return new Promise((resolve) => {
		const dialog = el('dialog', '', 'console-confirm'),
			title = el('h2', ['确认操作', 'Confirm action']),
			body = el('p', message),
			actions = el('div', '', 'dialog-actions');
		dialog.setAttribute('aria-labelledby', 'console-confirm-title');
		title.id = 'console-confirm-title';
		const finish = (value) => {
			dialog.close();
			dialog.remove();
			confirmation = null;
			resolve(value);
		};
		actions.append(
			button(['取消', 'Cancel'], () => finish(false)),
			button(['继续', 'Continue'], () => finish(true), 'primary')
		);
		dialog.append(title, body, actions);
		dialog.addEventListener('cancel', (event) => {
			event.preventDefault();
			finish(false);
		});
		document.body.append(dialog);
		confirmation = dialog;
		dialog.showModal();
		actions.firstElementChild.focus();
	});
}

const toastTimers = new WeakMap();

function promoteToastRegion(region) {
	if (typeof region.showPopover !== 'function') return;
	try {
		if (region.matches(':popover-open')) region.hidePopover();
		region.showPopover();
	} catch {}
}

function hideToastRegionIfEmpty(region) {
	if (region.childElementCount > 0 || typeof region.hidePopover !== 'function') return;
	try {
		if (region.matches(':popover-open')) region.hidePopover();
	} catch {}
}

export function toast(message, tone = 'info') {
	const region = document.querySelector('#notice');
	if (!region) return;
	const text = word(message);
	if (!text) return;
	const duration = tone === 'error' ? 5200 : 3600;

	const existing = [...region.children].find(
		(node) => !node.classList.contains('is-leaving') && node.dataset.toastText === text,
	);
	if (existing) {
		clearTimeout(toastTimers.get(existing));
		existing.className = `toast toast--${tone}`;
		promoteToastRegion(region);
		existing.classList.remove('is-pulsing');
		void existing.offsetWidth;
		existing.classList.add('is-pulsing');
		toastTimers.set(
			existing,
			setTimeout(() => removeNode(existing), duration),
		);
		return;
	}

	const item = el('div', '', `toast toast--${tone}`);
	item.dataset.toastText = text;
	const body = el('span', message, 'toast__text');
	const removeNode = (node) => {
		clearTimeout(toastTimers.get(node));
		toastTimers.delete(node);
		if (!node.isConnected || node.classList.contains('is-leaving')) return;
		node.classList.add('is-leaving');
		setTimeout(() => {
			node.remove();
			hideToastRegionIfEmpty(region);
		}, 180);
	};
	const dismiss = button('', () => removeNode(item), 'toast__close');
	dismiss.append(icon('close'));
	bind(dismiss, ['关闭提示', 'Dismiss'], 'aria-label');
	item.append(body, dismiss);
	while (region.children.length >= 3) {
		const oldest = region.firstElementChild;
		if (!oldest) break;
		clearTimeout(toastTimers.get(oldest));
		oldest.remove();
	}
	region.append(item);
	promoteToastRegion(region);
	toastTimers.set(
		item,
		setTimeout(() => removeNode(item), duration),
	);
}

export function toggleSwitch({ label, checked = false, disabled = false, onChange }) {
	const root = el('label', '', 'toggle-switch');
	const input = document.createElement('input');
	input.type = 'checkbox';
	input.setAttribute('role', 'switch');
	input.checked = !!checked;
	input.disabled = !!disabled;
	const track = el('span', '', 'toggle-switch__track');
	track.setAttribute('aria-hidden', 'true');
	track.append(el('span', '', 'toggle-switch__thumb'));
	root.append(input, track);
	if (label) root.append(el('span', label, 'toggle-switch__label'));
	if (onChange) {
		input.addEventListener('change', () => onChange(input.checked, input));
	}
	return { root, input };
}

export function openDrawer({ title, subtitle, render }) {
	const dialog = document.querySelector('#detail-drawer');
	if (!dialog) return null;
	dialog.replaceChildren();
	const shell = el('div', '', 'detail-drawer__shell');
	const header = el('header', '', 'detail-drawer__header');
	const headingWrap = el('div', '', 'detail-drawer__heading');
	headingWrap.append(el('h2', title, 'detail-drawer__title'));
	if (subtitle) headingWrap.append(el('p', subtitle, 'detail-drawer__subtitle'));
	const closeBtn = button('', () => close(), 'icon-button');
	closeBtn.append(icon('close'));
	bind(closeBtn, ['关闭抽屉', 'Close drawer'], 'aria-label');
	header.append(headingWrap, closeBtn);
	const body = el('div', '', 'detail-drawer__body');
	shell.append(header, body);
	dialog.append(shell);

	const onBackdrop = (event) => {
		if (event.target === dialog) close();
	};
	const onCancel = (event) => {
		event.preventDefault();
		close();
	};
	function close() {
		dialog.removeEventListener('click', onBackdrop);
		dialog.removeEventListener('cancel', onCancel);
		if (dialog.open) dialog.close();
	}
	dialog.addEventListener('click', onBackdrop);
	dialog.addEventListener('cancel', onCancel);
	if (typeof render === 'function') render(body, { close });
	if (!dialog.open) dialog.showModal();
	closeBtn.focus({ preventScroll: true });
	return { close, body };
}
