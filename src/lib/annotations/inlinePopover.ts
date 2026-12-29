import { copyPassageText, type PassageApplauseState } from './selection';
import { locateQuote, rangeFromLocation } from './anchor';
import { quoteSignature, type QuoteSelector } from '../../../shared/contracts/quoteSelector';

export type InlineCommentSummary = {
	id: string;
	body: string;
	authorName: string;
	authorAvatarUrl?: string | null;
	createdAt: number;
	updatedAt: number;
	quote?: QuoteSelector | null;
};

export type InlinePopoverOptions = {
	locale: 'zh' | 'en';
	content: HTMLElement;
	revision: string;
	maxLength: number;
	loginHref: string;
	registerHref: string;
	getViewer: () => { id: string; displayName: string } | null;
	getCommentsForQuote: (quote: QuoteSelector) => InlineCommentSummary[];
	getApplause: (quote: QuoteSelector) => PassageApplauseState;
	onToggleApplause: (quote: QuoteSelector) => Promise<PassageApplauseState | null>;
	onSubmitComment: (quote: QuoteSelector, body: string) => Promise<string | null>;
	onGuestSubmitComment?: (quote: QuoteSelector, body: string, trigger: HTMLElement) => void;
	onOpenAuth: (href: string, quote: QuoteSelector, trigger?: HTMLElement | null) => void;
};

const ICON_HEART = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16.5 3.9 10.7C1.5 8.3 3.2 4.2 6.5 4.2c1.45 0 2.65.8 3.5 1.95.85-1.15 2.05-1.95 3.5-1.95 3.3 0 5 4.1 2.6 6.5L10 16.5Z"/></svg>';
const ICON_COPY = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="9.5" height="9.5" rx="1.6"/><path d="M13 7V4.6A1.6 1.6 0 0 0 11.4 3H4.6A1.6 1.6 0 0 0 3 4.6v6.8A1.6 1.6 0 0 0 4.6 13H7"/></svg>';
const ICON_CHECK = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>';
const ICON_CLOSE = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5.5 5.5 14.5 14.5M14.5 5.5l-9 9"/></svg>';

export function createInlinePassagePopover(options: InlinePopoverOptions) {
	const zh = options.locale === 'zh';
	const dateFmt = new Intl.DateTimeFormat(options.locale, { dateStyle: 'medium', timeStyle: 'short' });
	const lifecycle = new AbortController();
	const drafts = new Map<string, string>();

	const panel = document.createElement('aside');
	panel.className = 'passage-popover';
	panel.setAttribute('role', 'dialog');
	panel.setAttribute('aria-label', zh ? '选文批注' : 'Passage notes');
	panel.dataset.passagePopover = '';
	panel.hidden = true;

	const header = document.createElement('div');
	header.className = 'passage-popover__head';
	const quoteEl = document.createElement('blockquote');
	quoteEl.className = 'passage-popover__quote';
	quoteEl.dataset.inlinePassageQuote = '';

	const tools = document.createElement('div');
	tools.className = 'passage-popover__tools';

	const applaudBtn = document.createElement('button');
	applaudBtn.type = 'button';
	applaudBtn.className = 'passage-popover__icon-btn passage-popover__applaud';
	applaudBtn.setAttribute('aria-pressed', 'false');
	applaudBtn.innerHTML = `${ICON_HEART}<span data-popover-applause-count>0</span>`;
	const applaudCount = applaudBtn.querySelector<HTMLElement>('[data-popover-applause-count]')!;

	const copyBtn = document.createElement('button');
	copyBtn.type = 'button';
	copyBtn.className = 'passage-popover__icon-btn';
	copyBtn.setAttribute('aria-label', zh ? '复制这段选文' : 'Copy passage');
	copyBtn.title = zh ? '复制' : 'Copy';
	copyBtn.innerHTML = ICON_COPY;

	const closeBtn = document.createElement('button');
	closeBtn.type = 'button';
	closeBtn.className = 'passage-popover__icon-btn';
	closeBtn.setAttribute('aria-label', zh ? '关闭批注窗口' : 'Close');
	closeBtn.title = zh ? '关闭 (Esc)' : 'Close (Esc)';
	closeBtn.innerHTML = ICON_CLOSE;

	tools.append(applaudBtn, copyBtn, closeBtn);
	header.append(quoteEl, tools);

	const notesList = document.createElement('div');
	notesList.className = 'passage-popover__list';
	notesList.dataset.inlinePassageList = '';

	const form = document.createElement('form');
	form.className = 'passage-popover__form';
	const inputId = 'inline-passage-input-' + Math.random().toString(36).slice(2, 8);
	const label = document.createElement('label');
	label.className = 'lab-visually-hidden';
	label.htmlFor = inputId;
	label.textContent = zh ? '评论选文' : 'Comment on selection';
	const textarea = document.createElement('textarea');
	textarea.id = inputId;
	textarea.rows = 2;
	textarea.maxLength = options.maxLength;
	textarea.required = true;
	textarea.placeholder = zh ? '写下对这段文字的想法…' : 'Write a note on this passage…';

	const formFooter = document.createElement('div');
	formFooter.className = 'passage-popover__form-foot';

	const guestLinks = document.createElement('div');
	guestLinks.className = 'passage-popover__guest-links';
	const loginBtn = document.createElement('a');
	loginBtn.className = 'passage-popover__auth-link';
	loginBtn.href = options.loginHref;
	loginBtn.rel = 'nofollow';
	loginBtn.textContent = zh ? '登录' : 'Sign in';
	const registerBtn = document.createElement('a');
	registerBtn.className = 'passage-popover__auth-link passage-popover__auth-link--muted';
	registerBtn.href = options.registerHref;
	registerBtn.rel = 'nofollow';
	registerBtn.textContent = zh ? '注册' : 'Register';
	guestLinks.append(loginBtn, registerBtn);

	const counter = document.createElement('span');
	counter.className = 'passage-popover__counter';
	counter.hidden = true;

	const submitBtn = document.createElement('button');
	submitBtn.type = 'submit';
	submitBtn.className = 'passage-popover__submit';
	submitBtn.textContent = zh ? '发表评论' : 'Post comment';

	formFooter.append(guestLinks, counter, submitBtn);

	const statusEl = document.createElement('p');
	statusEl.className = 'passage-popover__status';
	statusEl.setAttribute('role', 'status');
	form.append(label, textarea, formFooter, statusEl);

	panel.append(header, notesList, form);
	document.body.append(panel);

	let activeQuote: QuoteSelector | null = null;
	let submitting = false;
	let applaudBusy = false;
	let copyTimer = 0;

	function syncSubmitLabel() {
		if (submitting) return;
		const signedIn = Boolean(options.getViewer());
		guestLinks.hidden = signedIn;
		submitBtn.textContent = signedIn
			? (zh ? '发表评论' : 'Post comment')
			: (zh ? '登录并发表' : 'Sign in & post');
	}

	function updateCounter() {
		const remaining = textarea.maxLength - textarea.value.length;
		counter.hidden = remaining > 200;
		counter.textContent = `${textarea.value.length} / ${textarea.maxLength}`;
		textarea.setCustomValidity('');
	}

	function highlightActiveQuote(selector: QuoteSelector | null) {
		if (typeof CSS === 'undefined' || !('highlights' in CSS)) return;
		if (!selector) {
			CSS.highlights.delete('discussion-quote');
			return;
		}
		const location = locateQuote(options.content, options.revision, selector);
		const range = location ? rangeFromLocation(location, selector) : null;
		if (range && typeof Highlight !== 'undefined') {
			CSS.highlights.set('discussion-quote', new Highlight(range));
		}
	}

	function positionNear(anchorRect?: DOMRect | null) {
		if (window.matchMedia('(max-width: 640px)').matches) {
			panel.style.left = '';
			panel.style.top = '';
			return;
		}
		let rect = anchorRect ?? null;
		if (!rect && activeQuote) {
			const location = locateQuote(options.content, options.revision, activeQuote);
			const range = location ? rangeFromLocation(location, activeQuote) : null;
			rect = range ? range.getBoundingClientRect() : null;
		}
		const panelWidth = Math.min(392, window.innerWidth - 24);
		const panelHeight = panel.offsetHeight || 220;
		const left = rect
			? Math.max(12, Math.min(rect.left + (rect.width - panelWidth) / 2, window.innerWidth - panelWidth - 12))
			: Math.max(12, (window.innerWidth - panelWidth) / 2);
		const spaceBelow = rect ? window.innerHeight - rect.bottom : 0;
		const top = rect
			? (spaceBelow >= panelHeight + 16 || rect.top < panelHeight + 24
				? Math.min(rect.bottom + 12, window.innerHeight - panelHeight - 12)
				: Math.max(12, rect.top - panelHeight - 12))
			: Math.max(24, (window.innerHeight - panelHeight) / 2);
		panel.style.left = `${Math.round(left)}px`;
		panel.style.top = `${Math.round(Math.max(12, top))}px`;
	}

	function syncApplause(state: PassageApplauseState) {
		applaudBtn.setAttribute('aria-pressed', String(state.liked));
		applaudCount.textContent = state.count > 0 ? String(state.count) : '';
		applaudCount.hidden = state.count <= 0;
		applaudBtn.setAttribute(
			'aria-label',
			zh
				? (state.liked ? `取消称赞，当前 ${state.count} 次` : `称赞这段文字，当前 ${state.count} 次`)
				: (state.liked ? `Remove applause (${state.count})` : `Applaud passage (${state.count})`),
		);
		applaudBtn.title = zh ? (state.liked ? '取消称赞' : '称赞这段文字') : (state.liked ? 'Remove applause' : 'Applaud');
	}

	function renderBody() {
		if (!activeQuote) return;
		quoteEl.textContent = activeQuote.exact;
		quoteEl.title = activeQuote.exact;
		syncApplause(options.getApplause(activeQuote));

		const comments = options.getCommentsForQuote(activeQuote);
		notesList.replaceChildren();
		notesList.hidden = comments.length === 0;
		for (const item of comments) {
			const card = document.createElement('article');
			card.className = 'passage-popover__note';
			const meta = document.createElement('div');
			meta.className = 'passage-popover__note-meta';
			const author = document.createElement('strong');
			author.textContent = item.authorName;
			const time = document.createElement('time');
			const created = new Date(item.createdAt * 1000);
			time.dateTime = created.toISOString();
			time.textContent = dateFmt.format(created);
			meta.append(author, time);
			const body = document.createElement('p');
			body.textContent = item.body;
			card.append(meta, body);
			notesList.append(card);
		}

		syncSubmitLabel();
	}

	function saveDraft() {
		if (!activeQuote) return;
		const key = quoteSignature(activeQuote);
		if (textarea.value) drafts.set(key, textarea.value);
		else drafts.delete(key);
	}

	function open(selector: QuoteSelector, anchorRect?: DOMRect | null, focusInput = true) {
		if (activeQuote && quoteSignature(activeQuote) !== quoteSignature(selector)) {
			saveDraft();
		}
		activeQuote = selector;
		statusEl.textContent = '';
		textarea.value = drafts.get(quoteSignature(selector)) ?? '';
		updateCounter();
		panel.hidden = false;
		renderBody();
		highlightActiveQuote(selector);
		positionNear(anchorRect);
		if (focusInput) {
			textarea.focus({ preventScroll: true });
		}
	}

	function close() {
		if (panel.hidden) return;
		saveDraft();
		panel.hidden = true;
		activeQuote = null;
		statusEl.textContent = '';
		highlightActiveQuote(null);
	}

	function refresh() {
		if (panel.hidden || !activeQuote) return;
		renderBody();
		positionNear();
	}

	function notifyPosted(errorMessage: string | null) {
		if (panel.hidden || !activeQuote) return;
		if (errorMessage) {
			statusEl.textContent = errorMessage;
		} else {
			drafts.delete(quoteSignature(activeQuote));
			textarea.value = '';
			updateCounter();
			statusEl.textContent = zh ? '评论已发表。' : 'Comment posted.';
			renderBody();
			positionNear();
		}
	}

	function cleanup() {
		clearTimeout(copyTimer);
		lifecycle.abort();
		highlightActiveQuote(null);
		panel.remove();
	}

	closeBtn.addEventListener('click', close);

	applaudBtn.addEventListener('click', async () => {
		if (!activeQuote || applaudBusy) return;
		const target = activeQuote;
		applaudBusy = true;
		applaudBtn.setAttribute('aria-busy', 'true');
		try {
			const next = await options.onToggleApplause(target);
			if (next && activeQuote && quoteSignature(activeQuote) === quoteSignature(target)) {
				syncApplause(next);
				if (next.count === 0 && !next.liked && options.getCommentsForQuote(target).length === 0) {
					highlightActiveQuote(null);
				} else if (next.count > 0 || next.liked) {
					highlightActiveQuote(target);
				}
			}
		} finally {
			applaudBusy = false;
			applaudBtn.removeAttribute('aria-busy');
		}
	});

	copyBtn.addEventListener('click', async () => {
		if (!activeQuote) return;
		const ok = await copyPassageText(activeQuote.exact);
		if (!ok) return;
		copyBtn.innerHTML = ICON_CHECK;
		copyBtn.classList.add('is-copied');
		clearTimeout(copyTimer);
		copyTimer = window.setTimeout(() => {
			copyBtn.innerHTML = ICON_COPY;
			copyBtn.classList.remove('is-copied');
		}, 1500);
	});

	for (const link of [loginBtn, registerBtn]) {
		link.addEventListener('click', event => {
			if (!activeQuote || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			options.onOpenAuth(link.href, activeQuote, link);
		});
	}

	textarea.addEventListener('input', () => {
		updateCounter();
		saveDraft();
	});

	form.addEventListener('submit', async event => {
		event.preventDefault();
		if (submitting || !activeQuote) return;
		if (!textarea.value.trim()) {
			textarea.setCustomValidity(zh ? '请先填写评论内容。' : 'Enter a comment first.');
			textarea.reportValidity();
			return;
		}
		const target = activeQuote;
		if (!options.getViewer()) {
			if (options.onGuestSubmitComment) {
				options.onGuestSubmitComment(target, textarea.value, submitBtn);
			} else {
				options.onOpenAuth(options.loginHref, target, submitBtn);
			}
			return;
		}
		submitting = submitBtn.disabled = true;
		textarea.readOnly = true;
		submitBtn.textContent = zh ? '正在发表…' : 'Posting…';
		statusEl.textContent = '';
		try {
			const errorMessage = await options.onSubmitComment(target, textarea.value);
			notifyPosted(errorMessage);
		} finally {
			submitting = submitBtn.disabled = false;
			textarea.readOnly = false;
			syncSubmitLabel();
		}
	});

	document.addEventListener('keydown', event => {
		if (!panel.hidden && event.key === 'Escape') {
			event.stopPropagation();
			close();
		}
	}, { signal: lifecycle.signal });

	document.addEventListener('pointerdown', event => {
		if (panel.hidden) return;
		const target = event.target as Node | null;
		if (!target) return;
		if (panel.contains(target)) return;
		if (target instanceof Element && target.closest('.quote-toolbar, .site-auth-modal')) return;
		close();
	}, { signal: lifecycle.signal });

	window.addEventListener('resize', () => { if (!panel.hidden) positionNear(); }, { signal: lifecycle.signal });
	document.addEventListener('astro:before-swap', cleanup, { once: true });

	return {
		open,
		close,
		refresh,
		notifyPosted,
		isOpen: () => !panel.hidden,
		activeQuote: () => activeQuote,
		focusComposer: () => {
			if (!panel.hidden) textarea.focus({ preventScroll: true });
		},
		destroy: cleanup,
	};
}
