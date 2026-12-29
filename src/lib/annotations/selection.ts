import { buildQuoteCitationUrl, quoteFromRange } from './anchor';
import { quoteSignature, type QuoteSelector } from '../../../shared/contracts/quoteSelector';

export type PassageApplauseState = {
	count: number;
	liked: boolean;
};

export type QuoteToolbarHandlers = {
	locale?: 'zh' | 'en';
	onComment: (quote: QuoteSelector, rect: DOMRect) => void;
	onApplaud?: (quote: QuoteSelector) => Promise<PassageApplauseState | null>;
	getApplause?: (quote: QuoteSelector) => PassageApplauseState;
	buildCitationUrl?: (quote: QuoteSelector) => string;
};

const ICON_COMMENT = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.25 4.75h11.5a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9.1l-3.35 2.5v-2.5H4.25a1.5 1.5 0 0 1-1.5-1.5v-7a1.5 1.5 0 0 1 1.5-1.5Z"/></svg>';
const ICON_HEART = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16.5 3.9 10.7C1.5 8.3 3.2 4.2 6.5 4.2c1.45 0 2.65.8 3.5 1.95.85-1.15 2.05-1.95 3.5-1.95 3.3 0 5 4.1 2.6 6.5L10 16.5Z"/></svg>';
const ICON_LINK = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 11.5 11.5 8.5"/><path d="M7.6 14.4a3.2 3.2 0 0 1-4.5-4.5l2-2a3.2 3.2 0 0 1 4.5 0"/><path d="M12.4 5.6a3.2 3.2 0 0 1 4.5 4.5l-2 2a3.2 3.2 0 0 1-4.5 0"/></svg>';
const ICON_COPY = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="9.5" height="9.5" rx="1.6"/><path d="M13 7V4.6A1.6 1.6 0 0 0 11.4 3H4.6A1.6 1.6 0 0 0 3 4.6v6.8A1.6 1.6 0 0 0 4.6 13H7"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>';

export async function copyPassageText(text: string): Promise<boolean> {
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// Fall through to legacy textarea copy
	}
	try {
		const helper = document.createElement('textarea');
		helper.value = text;
		helper.setAttribute('readonly', '');
		helper.style.position = 'fixed';
		helper.style.opacity = '0';
		document.body.append(helper);
		helper.select();
		const ok = document.execCommand('copy');
		helper.remove();
		return ok;
	} catch {
		return false;
	}
}

export function bindQuoteSelection(
	root: HTMLElement,
	revision: string,
	handlersOrCallback: QuoteToolbarHandlers | ((quote: QuoteSelector) => void),
) {
	const handlers: QuoteToolbarHandlers = typeof handlersOrCallback === 'function'
		? { onComment: quote => handlersOrCallback(quote) }
		: handlersOrCallback;
	const zh = (handlers.locale ?? (document.documentElement.lang.startsWith('en') ? 'en' : 'zh')) === 'zh';

	const route = new AbortController();
	const toolbar = document.createElement('div');
	toolbar.className = 'quote-toolbar';
	toolbar.setAttribute('role', 'toolbar');
	toolbar.setAttribute('aria-label', zh ? '选文操作' : 'Passage actions');
	toolbar.hidden = true;

	const commentBtn = document.createElement('button');
	commentBtn.type = 'button';
	commentBtn.className = 'quote-toolbar__btn';
	commentBtn.dataset.quoteAction = 'comment';
	commentBtn.setAttribute('aria-label', zh ? '评论选文' : 'Comment on selection');
	commentBtn.title = zh ? '评论选文 (Alt+Shift+C)' : 'Comment on selection (Alt+Shift+C)';
	commentBtn.setAttribute('aria-keyshortcuts', 'Alt+Shift+C');
	commentBtn.innerHTML = `${ICON_COMMENT}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '评论' : 'Note'}</span>`;

	const applaudBtn = document.createElement('button');
	applaudBtn.type = 'button';
	applaudBtn.className = 'quote-toolbar__btn quote-toolbar__btn--applaud';
	applaudBtn.dataset.quoteAction = 'applaud';
	applaudBtn.setAttribute('aria-label', zh ? '称赞选文' : 'Applaud selection');
	applaudBtn.setAttribute('aria-pressed', 'false');
	applaudBtn.title = zh ? '称赞这段文字' : 'Applaud this passage';
	applaudBtn.innerHTML = `${ICON_HEART}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '称赞' : 'Like'}</span><span class="quote-toolbar__count" data-quote-applause-count hidden></span>`;
	const applaudCount = applaudBtn.querySelector<HTMLElement>('[data-quote-applause-count]')!;

	const citeBtn = document.createElement('button');
	citeBtn.type = 'button';
	citeBtn.className = 'quote-toolbar__btn';
	citeBtn.dataset.quoteAction = 'cite';
	citeBtn.setAttribute('aria-label', zh ? '引用并复制定位链接' : 'Copy link to passage');
	citeBtn.title = zh ? '复制可定位到此处的引用链接' : 'Copy link to this passage';
	citeBtn.innerHTML = `${ICON_LINK}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '引用' : 'Cite'}</span>`;

	const copyBtn = document.createElement('button');
	copyBtn.type = 'button';
	copyBtn.className = 'quote-toolbar__btn';
	copyBtn.dataset.quoteAction = 'copy';
	copyBtn.setAttribute('aria-label', zh ? '复制选文' : 'Copy selection');
	copyBtn.title = zh ? '复制选文' : 'Copy passage';
	copyBtn.innerHTML = `${ICON_COPY}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '复制' : 'Copy'}</span>`;

	const statusEl = document.createElement('span');
	statusEl.className = 'lab-visually-hidden';
	statusEl.setAttribute('role', 'status');
	statusEl.setAttribute('aria-live', 'polite');

	if (handlers.onApplaud) toolbar.append(commentBtn, applaudBtn, citeBtn, copyBtn, statusEl);
	else toolbar.append(commentBtn, citeBtn, copyBtn, statusEl);
	document.body.append(toolbar);

	let quote: QuoteSelector | null = null;
	let lastRect: DOMRect | null = null;
	let scheduled = 0;
	let copyTimer = 0;
	let citeTimer = 0;
	let pointerIsDown = false;
	let applaudBusy = false;
	let dismissed = '';
	let signature = '';

	function syncApplauseButton(state: PassageApplauseState) {
		applaudBtn.setAttribute('aria-pressed', String(state.liked));
		applaudCount.hidden = state.count <= 0;
		applaudCount.textContent = state.count > 0 ? String(state.count) : '';
		applaudBtn.setAttribute(
			'aria-label',
			zh
				? (state.liked ? `取消称赞选文${state.count ? `，已有 ${state.count} 次称赞` : ''}` : `称赞选文${state.count ? `，已有 ${state.count} 次称赞` : ''}`)
				: (state.liked ? `Remove applause (${state.count})` : `Applaud selection (${state.count})`),
		);
	}

	function resetCopyButton() {
		clearTimeout(copyTimer);
		copyBtn.classList.remove('is-copied');
		copyBtn.innerHTML = `${ICON_COPY}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '复制' : 'Copy'}</span>`;
	}

	function resetCiteButton() {
		clearTimeout(citeTimer);
		citeBtn.classList.remove('is-copied');
		citeBtn.innerHTML = `${ICON_LINK}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '引用' : 'Cite'}</span>`;
	}

	function hideToolbar() {
		toolbar.hidden = true;
		resetCopyButton();
		resetCiteButton();
	}

	function refresh() {
		const selection = document.getSelection();
		const range = selection && !selection.isCollapsed && selection.rangeCount === 1 ? selection.getRangeAt(0) : null;
		quote = range && root.contains(range.commonAncestorContainer) ? quoteFromRange(root, revision, range) : null;
		const nextSignature = quote ? quoteSignature(quote) : '';
		if (nextSignature !== signature) {
			resetCopyButton();
			resetCiteButton();
		}
		signature = nextSignature;
		if (!signature) dismissed = '';
		const shouldHide = !range || !quote || pointerIsDown || signature === dismissed;
		toolbar.hidden = shouldHide;
		if (shouldHide || !range || !quote) return;

		if (handlers.getApplause) syncApplauseButton(handlers.getApplause(quote));

		const rect = range.getBoundingClientRect();
		lastRect = rect;
		toolbar.hidden = rect.bottom < 0 || rect.top > window.innerHeight || (rect.width === 0 && rect.height === 0);
		if (toolbar.hidden) return;
		const height = toolbar.offsetHeight;
		const width = toolbar.offsetWidth;
		toolbar.style.left = Math.max(8, Math.min(rect.left + (rect.width - width) / 2, window.innerWidth - width - 8)) + 'px';
		toolbar.style.top = Math.max(8, Math.min(rect.top > height + 72 ? rect.top - height - 10 : rect.bottom + 10, window.innerHeight - height - 8)) + 'px';
	}

	function schedule() {
		cancelAnimationFrame(scheduled);
		scheduled = requestAnimationFrame(refresh);
	}

	function cleanup() {
		cancelAnimationFrame(scheduled);
		clearTimeout(copyTimer);
		clearTimeout(citeTimer);
		route.abort();
		toolbar.remove();
	}

	document.addEventListener('astro:before-swap', cleanup, { once: true });
	root.addEventListener('pointerdown', () => { pointerIsDown = true; dismissed = ''; toolbar.hidden = true; }, { signal: route.signal });
	document.addEventListener('pointerup', () => { pointerIsDown = false; schedule(); }, { signal: route.signal });
	document.addEventListener('pointercancel', () => { pointerIsDown = false; schedule(); }, { signal: route.signal });
	document.addEventListener('selectionchange', schedule, { signal: route.signal });
	window.addEventListener('scroll', schedule, { signal: route.signal, passive: true });
	window.addEventListener('resize', schedule, { signal: route.signal });
	document.addEventListener('keydown', event => {
		if (toolbar.hidden) return;
		if (event.key === 'Escape') {
			dismissed = signature;
			hideToolbar();
		}
		if (event.altKey && event.shiftKey && event.code === 'KeyC') {
			event.preventDefault();
			commentBtn.focus({ preventScroll: true });
		}
	}, { signal: route.signal });

	toolbar.addEventListener('pointerdown', event => { event.preventDefault(); });

	commentBtn.addEventListener('click', () => {
		if (!quote) return;
		const activeQuote = quote;
		const rect = lastRect ?? commentBtn.getBoundingClientRect();
		document.getSelection()?.removeAllRanges();
		hideToolbar();
		handlers.onComment(activeQuote, rect);
	});

	applaudBtn.addEventListener('click', async () => {
		if (!quote || !handlers.onApplaud || applaudBusy) return;
		const targetQuote = quote;
		applaudBusy = true;
		applaudBtn.setAttribute('aria-busy', 'true');
		try {
			const next = await handlers.onApplaud(targetQuote);
			if (next && quote && quoteSignature(quote) === quoteSignature(targetQuote)) {
				syncApplauseButton(next);
				statusEl.textContent = zh
					? (next.liked ? '已称赞该文段。' : '已取消称赞。')
					: (next.liked ? 'Applauded passage.' : 'Applause removed.');
				if (!next.liked && next.count === 0) {
					// Release the browser text selection when applause is cancelled so no pink highlight lingers.
					document.getSelection()?.removeAllRanges();
					hideToolbar();
				}
			}
		} finally {
			applaudBusy = false;
			applaudBtn.removeAttribute('aria-busy');
		}
	});

	citeBtn.addEventListener('click', async () => {
		if (!quote) return;
		const url = handlers.buildCitationUrl ? handlers.buildCitationUrl(quote) : buildQuoteCitationUrl(quote);
		const ok = await copyPassageText(url);
		if (!ok) return;
		citeBtn.classList.add('is-copied');
		citeBtn.innerHTML = `${ICON_CHECK}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '已复制' : 'Copied'}</span>`;
		statusEl.textContent = zh ? '已复制定位引用链接。' : 'Link to passage copied.';
		clearTimeout(citeTimer);
		citeTimer = window.setTimeout(() => {
			resetCiteButton();
		}, 1500);
	});

	copyBtn.addEventListener('click', async () => {
		if (!quote) return;
		const ok = await copyPassageText(quote.exact);
		if (!ok) return;
		copyBtn.classList.add('is-copied');
		copyBtn.innerHTML = `${ICON_CHECK}<span class="quote-toolbar__label" aria-hidden="true">${zh ? '已复制' : 'Copied'}</span>`;
		statusEl.textContent = zh ? '已复制选文。' : 'Passage copied.';
		clearTimeout(copyTimer);
		copyTimer = window.setTimeout(() => {
			resetCopyButton();
		}, 1500);
	});

	return {
		hide: hideToolbar,
		destroy: cleanup,
	};
}
