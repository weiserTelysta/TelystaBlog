import { ARTICLE_PAGE_CONFIG } from '../config/pages/article';

const drawerCleanups = new WeakMap<HTMLDetailsElement, () => void>();
const compactViewport = window.matchMedia(ARTICLE_PAGE_CONFIG.toc.drawer.compactMediaQuery);
let bound = false;

function getDrawers() {
	return document.querySelectorAll<HTMLDetailsElement>('[data-article-toc-disclosure]');
}

function initDrawer(drawer: HTMLDetailsElement) {
	if (drawerCleanups.has(drawer)) return;
	const panel = drawer.querySelector<HTMLElement>('[data-article-toc-panel]');
	const trigger = drawer.querySelector<HTMLElement>('summary');
	if (!panel || !trigger) return;

	const events = new AbortController();
	const options = { signal: events.signal };
	const list = drawer.querySelector<HTMLElement>('[data-article-toc-list]');

	const syncScrollFade = () => {
		if (!list) return;
		const canScrollUp = list.scrollTop > 4;
		const canScrollDown = list.scrollTop + list.clientHeight < list.scrollHeight - 4;
		list.dataset.fadeTop = canScrollUp ? '1' : '0';
		list.dataset.fadeBottom = canScrollDown ? '1' : '0';
	};

	const syncState = () => {
		panel.inert = !drawer.open;
		drawer.dataset.tocState = drawer.open ? 'open' : 'closed';
		if (drawer.open) requestAnimationFrame(syncScrollFade);
	};

	const close = (restoreFocus: boolean) => {
		drawer.open = false;
		syncState();
		if (restoreFocus) trigger.focus({ preventScroll: true });
	};

	let listObserver: ResizeObserver | undefined;
	if (list) {
		list.addEventListener('scroll', syncScrollFade, { ...options, passive: true });
		if (typeof ResizeObserver !== 'undefined') {
			listObserver = new ResizeObserver(syncScrollFade);
			listObserver.observe(list);
		}
	}

	drawer.addEventListener('toggle', syncState, options);
	document.addEventListener('keydown', event => {
		if (event.key !== 'Escape' || event.defaultPrevented || !drawer.open || document.querySelector('dialog[open]')) return;
		event.preventDefault();
		close(true);
	}, options);
	panel.addEventListener('click', event => {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		if (compactViewport.matches && event.target instanceof Element && event.target.closest('a[href^="#"]')) {
			close(event.detail === 0);
		}
	}, { ...options, capture: true });

	drawerCleanups.set(drawer, () => {
		events.abort();
		listObserver?.disconnect();
		close(false);
		drawerCleanups.delete(drawer);
	});
	syncState();
}

export function initArticleTocDrawerRuntime() {
	getDrawers().forEach(initDrawer);
}

export function bindArticleTocDrawerRuntime() {
	if (bound) return;
	bound = true;
	document.addEventListener('astro:page-load', initArticleTocDrawerRuntime);
	document.addEventListener('astro:before-swap', () => getDrawers().forEach(drawer => drawerCleanups.get(drawer)?.()));
}
