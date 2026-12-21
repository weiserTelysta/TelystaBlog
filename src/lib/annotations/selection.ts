import { quoteFromRange } from './anchor';
import type { QuoteSelector } from '../../../shared/contracts/quoteSelector';

export function bindQuoteSelection(root: HTMLElement, revision: string, onQuote: (quote: QuoteSelector) => void) {

	const route = new AbortController();
	document.addEventListener('astro:before-swap', () => route.abort(), { once: true });
	const button = document.createElement('button');
	button.type = 'button';
	button.textContent = '评论选文';
	button.className = 'quote-selection';
	button.hidden = true;
	document.body.append(button);
	let quote: QuoteSelector | null = null;
	let scheduled = 0;
	let pointerIsDown = false;
	let dismissed = '';
	let signature = '';

	function refresh() {
		const selection = document.getSelection();
		const range = selection && !selection.isCollapsed && selection.rangeCount === 1 ? selection.getRangeAt(0) : null;
		quote = range && root.contains(range.commonAncestorContainer) ? quoteFromRange(root, revision, range) : null;
		signature = quote ? `${quote.block}:${quote.start}:${quote.exact}` : '';
		if (!signature) dismissed = '';
		button.hidden = !range || !quote || pointerIsDown || signature === dismissed;
		if (button.hidden || !range) return;
		const rect = range.getBoundingClientRect();
		button.hidden = rect.bottom < 0 || rect.top > window.innerHeight;
		if (button.hidden) return;
		const height = button.offsetHeight;
		const width = button.offsetWidth;
		button.style.left = Math.max(8, Math.min(rect.left + (rect.width - width) / 2, window.innerWidth - width - 8)) + 'px';
		button.style.top = Math.max(8, Math.min(rect.top > height + 72 ? rect.top - height - 8 : rect.bottom + 8, window.innerHeight - height - 8)) + 'px';
	}

	function schedule() {
		cancelAnimationFrame(scheduled);
		scheduled = requestAnimationFrame(refresh);
	}
	root.addEventListener('pointerdown', () => { pointerIsDown = true; dismissed = ''; button.hidden = true; });
	document.addEventListener('pointerup', () => { pointerIsDown = false; schedule(); }, { signal: route.signal });
	document.addEventListener('pointercancel', () => { pointerIsDown = false; schedule(); }, { signal: route.signal });
	document.addEventListener('selectionchange', schedule, { signal: route.signal });
	window.addEventListener('scroll', schedule, { signal: route.signal, passive: true });
	window.addEventListener('resize', schedule, { signal: route.signal });
	document.addEventListener('keydown', event => {
		if (button.hidden) return;
		if (event.key === 'Escape') {
			dismissed = signature;
			button.hidden = true;
		}
		if (event.altKey && event.shiftKey && event.code === 'KeyC') {
			event.preventDefault();
			button.focus({ preventScroll: true });
		}
	}, { signal: route.signal });
	button.setAttribute('aria-keyshortcuts', 'Alt+Shift+C');
	button.addEventListener('pointerdown', event => { event.preventDefault(); });
	button.addEventListener('click', () => {
		if (!quote) return;
		onQuote(quote);
		document.getSelection()?.removeAllRanges();
		button.hidden = true;
	});
}
