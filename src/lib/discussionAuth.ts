import { DISCUSSION_AUTH_PARAM, DISCUSSION_AUTH_COMPLETE, DISCUSSION_AUTH_CANCEL } from '../../shared/contracts/discussionAuth';
import { lockPageScroll, unlockPageScroll } from './scrollRuntime';

export function bindDiscussionAuth(root: HTMLElement, onAuthenticated: () => void) {
	const dialog = root.querySelector<HTMLDialogElement>('[data-comments-auth]');
	let frame = dialog?.querySelector('iframe') ?? null;
	if (!dialog || !frame || typeof dialog.showModal !== 'function') {
		return {
			open(href: string) {
				window.location.assign(href);
			},
		};
	}

	let opener: HTMLElement | null = null;
	let locked = false;
	const lifecycle = new AbortController();
	document.addEventListener('astro:before-swap', () => {
		lifecycle.abort();
		if (locked) unlockPageScroll();
		locked = false;
	}, { once: true });

	function resetFrame() {
		const fresh = frame!.cloneNode(false) as HTMLIFrameElement;
		fresh.removeAttribute('src');
		frame!.replaceWith(fresh);
		frame = fresh;
	}

	function open(href: string, trigger?: HTMLElement | null) {
		const url = new URL(href, location.origin);
		url.searchParams.set(DISCUSSION_AUTH_PARAM, '1');
		opener = trigger ?? null;
		resetFrame();
		if (!locked) lockPageScroll();
		locked = true;
		if (!dialog!.open) dialog!.showModal();
		frame!.src = url.href;
	}

	dialog.querySelector('[data-comments-auth-close]')?.addEventListener('click', () => dialog.close());

	for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-comments-login], [data-comments-register]')) {
		link.setAttribute('aria-haspopup', 'dialog');
		link.addEventListener('click', event => {
			if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			open(link.href, link);
		});
	}

	dialog.addEventListener('close', () => {
		if (dialog.open) return;
		resetFrame();
		if (locked) unlockPageScroll();
		locked = false;
		if (opener?.isConnected) opener.focus({ preventScroll: true });
		opener = null;
	});

	window.addEventListener('message', event => {
		if (!dialog.open || event.origin !== location.origin || event.source !== frame?.contentWindow) return;
		if (event.data === DISCUSSION_AUTH_CANCEL) dialog.close();
		if (event.data === DISCUSSION_AUTH_COMPLETE) {
			dialog.close();
			onAuthenticated();
		}
	}, { signal: lifecycle.signal });

	return { open };
}
