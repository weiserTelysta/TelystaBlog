import modalStyles from '../styles/site-auth-modal.css?inline';
import {
	DISCUSSION_AUTH_CANCEL,
	DISCUSSION_AUTH_COMPLETE,
	DISCUSSION_AUTH_PARAM,
	DISCUSSION_AUTH_READY,
	DISCUSSION_AUTH_RESIZE,
} from '../../shared/contracts/discussionAuth';
import { broadcastAuthEvent } from '../../shared/authBroadcast';
import { lockPageScroll, unlockPageScroll } from './scrollRuntime';

export type SiteAuthModalOptions = {
	href?: string;
	title?: string;
	closeLabel?: string;
	trigger?: HTMLElement | null;
	onAuthenticated?: () => void | Promise<void>;
	onCancel?: () => void;
};

type ActiveSession = {
	opener: HTMLElement | null;
	onAuthenticated?: () => void | Promise<void>;
	onCancel?: () => void;
	completed: boolean;
};

let dialogEl: HTMLDialogElement | null = null;
let titleEl: HTMLHeadingElement | null = null;
let closeBtnEl: HTMLButtonElement | null = null;
let frameEl: HTMLIFrameElement | null = null;
let active: ActiveSession | null = null;
let scrollLocked = false;
let closingTimer = 0;
let prefetched = false;
let listenersBound = false;

const CLOSE_ICON = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5.5 5.5 14.5 14.5M14.5 5.5l-9 9"/></svg>';

function clampFrameHeight(raw: number) {
	const maxH = Math.max(320, window.innerHeight - 104);
	return Math.round(Math.max(280, Math.min(raw, maxH)));
}

function reducedMotion() {
	return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function prefetchSiteAuthModal() {
	if (prefetched || typeof document === 'undefined') return;
	prefetched = true;
	try {
		const link = document.createElement('link');
		link.rel = 'prefetch';
		link.href = `/console/?${DISCUSSION_AUTH_PARAM}=1`;
		document.head.append(link);
	} catch {
		// Optional network hint
	}
}

function ensureDialog(): HTMLDialogElement | null {
	if (!document.getElementById('site-auth-modal-styles')) {
		const style = document.createElement('style');
		style.id = 'site-auth-modal-styles';
		style.textContent = modalStyles;
		document.head.append(style);
	}
	if (dialogEl?.isConnected) return dialogEl;
	if (typeof HTMLDialogElement === 'undefined') return null;

	const dialog = document.createElement('dialog');
	dialog.className = 'site-auth-modal';
	dialog.dataset.siteAuthModal = '';
	dialog.setAttribute('aria-labelledby', 'site-auth-modal-title');

	const header = document.createElement('header');
	header.className = 'site-auth-modal__header';

	const heading = document.createElement('h2');
	heading.id = 'site-auth-modal-title';
	heading.className = 'site-auth-modal__title';
	heading.textContent = '登录账户';

	const closeBtn = document.createElement('button');
	closeBtn.type = 'button';
	closeBtn.className = 'site-auth-modal__close';
	closeBtn.setAttribute('aria-label', '关闭');
	closeBtn.title = '关闭';
	closeBtn.innerHTML = CLOSE_ICON;
	closeBtn.addEventListener('click', () => closeSiteAuthModal(false));

	header.append(heading, closeBtn);

	const body = document.createElement('div');
	body.className = 'site-auth-modal__body';

	const skeleton = document.createElement('div');
	skeleton.className = 'site-auth-modal__skeleton';
	skeleton.setAttribute('aria-hidden', 'true');
	skeleton.innerHTML = '<div class="site-auth-modal__pulse"><span></span><span></span><span></span><span></span></div>';

	const iframe = document.createElement('iframe');
	iframe.title = '登录或注册';

	body.append(skeleton, iframe);
	dialog.append(header, body);
	document.body.append(dialog);

	dialog.addEventListener('click', (event) => {
		if (event.target === dialog) closeSiteAuthModal(false);
	});
	dialog.addEventListener('cancel', (event) => {
		event.preventDefault();
		closeSiteAuthModal(false);
	});

	dialogEl = dialog;
	titleEl = heading;
	closeBtnEl = closeBtn;
	frameEl = iframe;

	if (!listenersBound) {
		listenersBound = true;
		window.addEventListener('message', (event) => {
			if (!dialogEl?.open || event.origin !== location.origin || event.source !== frameEl?.contentWindow) return;
			const data = event.data;
			if (data === DISCUSSION_AUTH_CANCEL) {
				closeSiteAuthModal(false);
				return;
			}
			if (data === DISCUSSION_AUTH_COMPLETE) {
				if (active) active.completed = true;
				broadcastAuthEvent('login');
				closeSiteAuthModal(true);
				return;
			}
			if (data && typeof data === 'object' && 'type' in data) {
				const msg = data as { type?: unknown; height?: unknown };
				if (msg.type === DISCUSSION_AUTH_READY) {
					if (typeof msg.height === 'number' && Number.isFinite(msg.height) && frameEl) {
						frameEl.style.height = `${clampFrameHeight(msg.height)}px`;
					}
					dialogEl.classList.add('is-ready');
				} else if (msg.type === DISCUSSION_AUTH_RESIZE) {
					if (typeof msg.height === 'number' && Number.isFinite(msg.height) && frameEl) {
						frameEl.style.height = `${clampFrameHeight(msg.height)}px`;
					}
				}
			}
		});
		document.addEventListener('astro:before-swap', () => {
			finalizeClose(true);
			dialogEl?.remove();
			dialogEl = null;
			titleEl = null;
			closeBtnEl = null;
			frameEl = null;
		});
	}

	return dialog;
}

function resetFrame() {
	if (!frameEl) return;
	const fresh = frameEl.cloneNode(false) as HTMLIFrameElement;
	fresh.removeAttribute('src');
	fresh.style.height = '410px';
	frameEl.replaceWith(fresh);
	frameEl = fresh;
}

function finalizeClose(suppressCancel: boolean) {
	window.clearTimeout(closingTimer);
	closingTimer = 0;
	if (dialogEl) {
		dialogEl.classList.remove('is-visible', 'is-ready');
		if (dialogEl.open) dialogEl.close();
	}
	resetFrame();
	if (scrollLocked) {
		unlockPageScroll();
		scrollLocked = false;
	}
	const session = active;
	active = null;
	if (session) {
		if (session.completed) {
			if (session.onAuthenticated) void session.onAuthenticated();
		} else if (!suppressCancel) {
			session.onCancel?.();
			if (session.opener?.isConnected) session.opener.focus({ preventScroll: true });
		}
	}
}

export function closeSiteAuthModal(completed = false) {
	if (!dialogEl?.open) {
		finalizeClose(completed);
		return;
	}
	if (reducedMotion()) {
		finalizeClose(completed);
		return;
	}
	dialogEl.classList.remove('is-visible');
	window.clearTimeout(closingTimer);
	closingTimer = window.setTimeout(() => finalizeClose(completed), 190);
}

export function openSiteAuthModal(options: SiteAuthModalOptions = {}) {
	const href = options.href || '/console/';
	const dialog = ensureDialog();
	if (!dialog || typeof dialog.showModal !== 'function' || !frameEl) {
		window.location.assign(href);
		return;
	}

	window.clearTimeout(closingTimer);
	closingTimer = 0;
	const url = new URL(href, location.origin);
	url.searchParams.set(DISCUSSION_AUTH_PARAM, '1');

	if (titleEl) titleEl.textContent = options.title || '登录账户';
	if (closeBtnEl) {
		const label = options.closeLabel || '关闭';
		closeBtnEl.setAttribute('aria-label', label);
		closeBtnEl.title = label;
	}
	resetFrame();
	frameEl.title = options.title || '登录或注册';

	active = {
		opener: options.trigger ?? null,
		onAuthenticated: options.onAuthenticated,
		onCancel: options.onCancel,
		completed: false,
	};

	dialog.classList.remove('is-ready', 'is-visible');
	if (!scrollLocked) {
		lockPageScroll();
		scrollLocked = true;
	}
	if (!dialog.open) dialog.showModal();
	frameEl.src = url.href;

	// Fallback: ensure iframe becomes visible even if a fixture or network edge omits READY message
	frameEl.addEventListener('load', () => {
		window.setTimeout(() => {
			if (dialog.open) dialog.classList.add('is-ready');
		}, 120);
	}, { once: true });

	if (reducedMotion()) {
		dialog.classList.add('is-visible');
	} else {
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				if (dialog.open) dialog.classList.add('is-visible');
			});
		});
	}
}

export function bindSiteAuthTrigger(
	link: HTMLAnchorElement,
	options: Omit<SiteAuthModalOptions, 'href' | 'trigger'> = {},
	signal?: AbortSignal,
) {
	link.setAttribute('aria-haspopup', 'dialog');
	link.addEventListener('pointerenter', prefetchSiteAuthModal, { once: true, signal });
	link.addEventListener('focus', prefetchSiteAuthModal, { once: true, signal });
	link.addEventListener('click', (event) => {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		openSiteAuthModal({ ...options, href: link.href, trigger: link });
	}, { signal });
}
