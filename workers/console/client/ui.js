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
	if (action) node.addEventListener('click', action);
	return node;
}
export function buttonWithIcon(iconName, label, action, className = 'secondary') {
	const node = el('button', '', className);
	node.type = 'button';
	node.append(icon(iconName), el('span', label));
	if (action) node.addEventListener('click', action);
	return node;
}
export function iconButton(iconName, label, action, className = 'icon-btn') {
	const node = el('button', '', className);
	node.type = 'button';
	node.append(icon(iconName));
	bind(node, label, 'aria-label');
	bind(node, label, 'title');
	if (action) node.addEventListener('click', action);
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

const ICON_PATHS = {
	eye: [
		'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
		'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
	],
	eyeOff: [
		'M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49',
		'M14.084 14.158a3 3 0 0 1-4.242-4.242',
		'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143',
		'm2 2 20 20',
	],
	comment: [
		'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',
		'M8 10h8',
		'M8 14h5',
	],
	menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
	rail: ['m15 6-6 6 6 6'],
	close: ['M18 6 6 18', 'm6 6 12 12'],
	home: [
		'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8',
		'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
	],
	file: [
		'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z',
		'M14 2v4a2 2 0 0 0 2 2h4',
		'M10 13H8',
		'M16 17H8',
		'M16 13h-2',
	],
	book: [
		'M12 7v14',
		'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
	],
	image: [
		'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
		'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21',
		'M9 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
	],
	settings: [
		'M4 7h16',
		'M4 17h16',
		'M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
		'M18 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
	],
	users: [
		'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
		'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
		'M22 21v-2a4 4 0 0 0-3-3.87',
		'M16 3.13a4 4 0 0 1 0 7.75',
	],
	device: [
		'M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
		'M8 21h8',
		'M12 17v4',
	],
	archive: [
		'M3 4h18v4H3z',
		'M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8',
		'M10 12h4',
	],
	sync: [
		'M3 12a9 9 0 0 1 15.36-6.36L21 8',
		'M21 3v5h-5',
		'M21 12a9 9 0 0 1-15.36 6.36L3 16',
		'M3 21v-5h5',
	],
	refresh: [
		'M21 12a9 9 0 1 1-2.64-6.36L21 8',
		'M21 3v5h-5',
	],
	plus: ['M12 5v14', 'M5 12h14'],
	upload: [
		'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
		'm17 8-5-5-5 5',
		'M12 3v12',
	],
	download: [
		'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
		'm7 10 5 5 5-5',
		'M12 15V3',
	],
	history: [
		'M3 12a9 9 0 1 0 3-6.7L3 8',
		'M3 3v5h5',
		'M12 7v5l3.5 2',
	],
	search: [
		'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z',
		'm21 21-4.3-4.3',
	],
	chevronLeft: ['m15 18-6-6 6-6'],
	chevronRight: ['m9 18 6-6-6-6'],
	chevronDown: ['m6 9 6 6 6-6'],
	arrowUp: ['M12 19V5', 'm5 12 7-7 7 7'],
	arrowDown: ['M12 5v14', 'm19 12-7 7-7-7'],
	trash: [
		'M3 6h18',
		'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6',
		'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
		'M10 11v6',
		'M14 11v6',
	],
	edit: [
		'M12 20h9',
		'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z',
	],
	externalLink: [
		'M15 3h6v6',
		'M10 14 21 3',
		'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
	],
	shield: [
		'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
	],
	info: [
		'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
		'M12 16v-4',
		'M12 8h.01',
	],
	check: ['M20 6 9 17l-5-5'],
	checkCircle: [
		'M22 11.08V12a10 10 0 1 1-5.93-9.14',
		'm9 11 3 3L22 4',
	],
	xCircle: [
		'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
		'm15 9-6 6',
		'm9 9 6 6',
	],
	mail: [
		'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
		'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7',
	],
	globe: [
		'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
		'M2 12h20',
		'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z',
	],
	logOut: [
		'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4',
		'm16 17 5-5-5-5',
		'M21 12H9',
	],
	sliders: [
		'M4 6h16',
		'M4 12h16',
		'M4 18h16',
		'M9 4v4',
		'M15 10v4',
		'M10 16v4',
	],
	sidebar: [
		'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
		'M9 3v18',
	],
	link: [
		'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
		'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
	],
	music: [
		'M9 18V5l12-2v13',
		'M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
		'M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
	],
	layers: [
		'm12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z',
		'm2 12 8.58 3.91a2 2 0 0 0 1.66 0L22 12',
		'm2 17 8.58 3.91a2 2 0 0 0 1.66 0L22 17',
	],
	user: [
		'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2',
		'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
	],
};

export function icon(name) {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	svg.setAttribute('viewBox', '0 0 24 24');
	svg.setAttribute('width', '18');
	svg.setAttribute('height', '18');
	svg.setAttribute('fill', 'none');
	svg.setAttribute('stroke', 'currentColor');
	svg.setAttribute('stroke-width', '1.65');
	svg.setAttribute('stroke-linecap', 'round');
	svg.setAttribute('stroke-linejoin', 'round');
	svg.setAttribute('aria-hidden', 'true');
	for (const d of ICON_PATHS[name] || ICON_PATHS.file) {
		const path = document.createElementNS(svg.namespaceURI, 'path');
		path.setAttribute('d', d);
		svg.append(path);
	}
	return svg;
}

export function renderPagination({
	page = 1,
	total = 0,
	pageSize = 15,
	onChange,
	onPageSizeChange,
	pageSizeOptions = [10, 20, 50],
	ariaLabel = ['分页导航', 'Pagination'],
}) {
	if (!total || total <= 0) return null;
	const pageCount = Math.max(1, Math.ceil(total / pageSize));
	const safePage = Math.min(pageCount, Math.max(1, page));
	const start = (safePage - 1) * pageSize + 1;
	const end = Math.min(total, safePage * pageSize);

	const nav = el('nav', '', 'pagination-bar');
	bind(nav, ariaLabel, 'aria-label');

	const info = el(
		'span',
		() =>
			locale() === 'en'
				? `Showing ${start}–${end} of ${total}`
				: `第 ${start}–${end} 条，共 ${total} 条`,
		'pagination-bar__info',
	);

	const controls = el('div', '', 'pagination-bar__controls');
	const prev = button(['上一页', 'Previous'], () => onChange(safePage - 1), 'secondary pagination-btn');
	prev.prepend(icon('chevronLeft'));
	prev.disabled = safePage <= 1;

	const next = button(['下一页', 'Next'], () => onChange(safePage + 1), 'secondary pagination-btn');
	next.append(icon('chevronRight'));
	next.disabled = safePage >= pageCount;

	const pagesWrap = el('div', '', 'pagination-pages');
	const nums = [];
	if (pageCount <= 7) {
		for (let i = 1; i <= pageCount; i++) nums.push(i);
	} else {
		nums.push(1);
		if (safePage > 3) nums.push('…');
		for (let i = Math.max(2, safePage - 1); i <= Math.min(pageCount - 1, safePage + 1); i++) {
			nums.push(i);
		}
		if (safePage < pageCount - 2) nums.push('…');
		nums.push(pageCount);
	}
	for (const num of nums) {
		if (num === '…') {
			pagesWrap.append(el('span', '…', 'pagination-ellipsis'));
		} else {
			const pageBtn = button(
				String(num),
				() => {
					if (num !== safePage) onChange(num);
				},
				'pagination-page' + (num === safePage ? ' is-current' : ''),
			);
			if (num === safePage) pageBtn.setAttribute('aria-current', 'page');
			pagesWrap.append(pageBtn);
		}
	}

	if (pageCount > 1) {
		controls.append(prev, pagesWrap, next);
	}

	nav.append(info);
	if (controls.childElementCount) nav.append(controls);

	if (onPageSizeChange && pageSizeOptions.length > 1) {
		const sizeWrap = el('label', '', 'pagination-size');
		const sizeSelect = el('select', '', 'compact-select pagination-size__select');
		bind(sizeSelect, ['每页显示条数', 'Items per page'], 'aria-label');
		for (const size of pageSizeOptions) {
			const opt = el('option', [`${size} 条/页`, `${size} / page`]);
			opt.value = String(size);
			sizeSelect.append(opt);
		}
		sizeSelect.value = String(pageSize);
		sizeSelect.addEventListener('change', () => onPageSizeChange(Number(sizeSelect.value)));
		sizeWrap.append(sizeSelect);
		nav.append(sizeWrap);
	}

	return nav;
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
			button(['取消', 'Cancel'], () => finish(false), 'secondary'),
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
