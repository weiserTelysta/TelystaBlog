import { motionAllowed } from './motion';

export function mountBackToTop(signal?: AbortSignal) {
	// Global Back-to-Top button (appears smoothly after scrolling past 320px)
	const backToTopBtn = document.querySelector<HTMLButtonElement>('[data-back-to-top]');
	if (backToTopBtn) {
		let isTopVisible = false;
		const syncBackToTop = () => {
			const hasOpenModal = Boolean(
				document.querySelector('dialog[open], .pswp--open, [data-toc-drawer-open="1"]'),
			);
			const next = window.scrollY > 320 && !hasOpenModal;
			if (next === isTopVisible) return;
			isTopVisible = next;
			backToTopBtn.classList.toggle('is-visible', next);
			backToTopBtn.setAttribute('aria-hidden', String(!next));
			backToTopBtn.tabIndex = next ? 0 : -1;
		};
		window.addEventListener('scroll', syncBackToTop, { passive: true, signal });
		backToTopBtn.addEventListener('click', () => {
			window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
		});
		syncBackToTop();
	}
}
