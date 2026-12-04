import { DISCUSSION_AUTH_PARAM, DISCUSSION_AUTH_COMPLETE, DISCUSSION_AUTH_CANCEL } from '../../shared/contracts/discussionAuth';
import { lockPageScroll, unlockPageScroll } from './scrollRuntime';

export function bindDiscussionAuth(root: HTMLElement, onAuthenticated: () => void) {
	const dialog = root.querySelector<HTMLDialogElement>('[data-comments-auth]');
	const frame = dialog?.querySelector('iframe');
	if (!dialog || !frame || typeof dialog.showModal !== 'function') return;

	let opener: HTMLAnchorElement | null = null;
	let locked = false;
	dialog.querySelector('[data-comments-auth-close]')?.addEventListener('click', () => dialog.close());

	for (const link of root.querySelectorAll<HTMLAnchorElement>('[data-comments-login], [data-comments-register]')) {
		link.setAttribute('aria-haspopup', 'dialog');
		link.addEventListener('click', event => {
			if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			const url = new URL(link.href);
			url.searchParams.set(DISCUSSION_AUTH_PARAM, '1');
			opener = link;
			if (!locked) lockPageScroll();
			locked = true;
			if (!dialog.open) dialog.showModal();
			frame.src = url.href;
		});
	}

	dialog.addEventListener('close', () => {
		if (dialog.open) return;
		frame.removeAttribute('src');
		if (locked) unlockPageScroll();
		locked = false;
		if (opener?.isConnected) opener.focus({ preventScroll: true });
		opener = null;
	});

	window.addEventListener('message', event => {
		if (!dialog.open || event.origin !== location.origin || event.source !== frame.contentWindow) return;
		if (event.data === DISCUSSION_AUTH_CANCEL) dialog.close();
		if (event.data === DISCUSSION_AUTH_COMPLETE) {
			dialog.close();
			onAuthenticated();
		}
	});
}
