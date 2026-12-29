import { readQuote, type QuoteSelector } from '../../../shared/contracts/quoteSelector';

function blocks(root: HTMLElement) {
	return [...root.querySelectorAll<HTMLElement>('p, li')].filter(block =>
		!block.querySelector('p, ul, ol, pre, table') && !block.closest('pre, table, figure, [data-no-quote]'));
}

function before(block: HTMLElement, node: Node, offset: number) {
	const range = document.createRange();
	range.selectNodeContents(block);
	range.setEnd(node, offset);
	return range.toString();
}

export function quoteFromRange(root: HTMLElement, revision: string, range: Range) {
	const candidates = blocks(root);
	const index = candidates.findIndex(block => block.contains(range.startContainer) && block.contains(range.endContainer));
	if (index < 0) return null;
	const block = candidates[index];
	const raw = range.toString();
	const exact = raw.trim();
	const left = [...(before(block, range.startContainer, range.startOffset) + raw.slice(0, raw.length - raw.trimStart().length))];
	const right = [...(block.textContent ?? '')].slice(left.length + [...exact].length);
	if (typeof Intl.Segmenter === 'function') {
		const boundaries = new Set(Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' })
			.segment(block.textContent ?? ''), part => part.index));
		boundaries.add(block.textContent?.length ?? 0);
		const offset = left.join('').length;
		if (!boundaries.has(offset) || !boundaries.has(offset + exact.length)) return null;
	}
	return readQuote({ revision, block: index, start: left.length, exact, prefix: left.slice(-32).join(''), suffix: right.slice(0, 32).join('') });
}

export type QuoteLocation = { block: HTMLElement; offset: number };

export function locateQuote(root: HTMLElement, revision: string, quote: QuoteSelector): QuoteLocation | null {
	const candidates = blocks(root);
	const candidate = candidates[quote.block];
	const matches = (text: string, offset: number) =>
		text.slice(offset, offset + quote.exact.length) === quote.exact
		&& text.slice(0, offset).endsWith(quote.prefix)
		&& text.slice(offset + quote.exact.length).startsWith(quote.suffix);

	if (revision === quote.revision && candidate) {
		const text = candidate.textContent ?? '';
		const offset = [...text].slice(0, quote.start).join('').length;
		if (matches(text, offset)) return { block: candidate, offset };
	}
	let found: QuoteLocation | null = null;
	for (const block of candidates) {
		const text = block.textContent ?? '';
		for (let i = text.indexOf(quote.exact); i >= 0; i = text.indexOf(quote.exact, i + 1)) {
			if (!matches(text, i)) continue;
			if (found) return null;
			found = { block, offset: i };
		}
	}
	return found;
}

export function rangeFromLocation(location: QuoteLocation, quote: QuoteSelector): Range | null {
	const { block, offset } = location;
	const range = document.createRange();
	const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
	const end = offset + quote.exact.length;
	let position = 0;
	let started = false;
	let ended = false;
	while (walker.nextNode()) {
		const current = walker.currentNode;
		const length = current.textContent?.length ?? 0;
		if (!started && offset < position + length) {
			range.setStart(current, offset - position);
			started = true;
		}
		if (started && end <= position + length) {
			range.setEnd(current, end - position);
			ended = true;
			break;
		}
		position += length;
	}
	return started && ended ? range : null;
}

export function rectsContainPoint(range: Range, x: number, y: number, pad = 2): boolean {
	for (const rect of range.getClientRects()) {
		if (rect.width === 0 || rect.height === 0) continue;
		if (x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad) {
			return true;
		}
	}
	return false;
}

const CITE_HASH_PREFIX = 'q=';
const MAX_CITE_HASH_LENGTH = 2048;
const CITE_CONTEXT_CHARS = 12;

function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): Uint8Array | null {
	if (!/^[A-Za-z0-9_-]{1,2048}$/.test(encoded)) return null;
	const padded = encoded.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (encoded.length % 4)) % 4);
	try {
		const binary = atob(padded);
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
		return bytes;
	} catch {
		return null;
	}
}

export function encodeQuoteHash(quote: QuoteSelector): string {
	const payload: { b: number; s: number; t: string; p?: string; x?: string } = {
		b: quote.block,
		s: quote.start,
		t: quote.exact,
	};
	const prefix = [...quote.prefix].slice(-CITE_CONTEXT_CHARS).join('');
	const suffix = [...quote.suffix].slice(0, CITE_CONTEXT_CHARS).join('');
	if (prefix) payload.p = prefix;
	if (suffix) payload.x = suffix;
	return `#${CITE_HASH_PREFIX}${toBase64Url(new TextEncoder().encode(JSON.stringify(payload)))}`;
}

export function decodeQuoteHash(hash: string, revision: string): QuoteSelector | null {
	const raw = hash.startsWith('#') ? hash.slice(1) : hash;
	if (!raw.startsWith(CITE_HASH_PREFIX)) return null;
	const encoded = raw.slice(CITE_HASH_PREFIX.length);
	if (!encoded || encoded.length > MAX_CITE_HASH_LENGTH) return null;
	const bytes = fromBase64Url(encoded);
	if (!bytes) return null;
	try {
		const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
		const data = parsed as Record<string, unknown>;
		return readQuote({
			revision,
			block: data.b,
			start: data.s,
			exact: data.t,
			prefix: typeof data.p === 'string' ? data.p : '',
			suffix: typeof data.x === 'string' ? data.x : '',
		});
	} catch {
		return null;
	}
}

export function buildQuoteCitationUrl(quote: QuoteSelector, baseUrl = window.location.href): string {
	const url = new URL(baseUrl);
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new Error('Citation URL must use http or https.');
	}
	url.hash = '';
	return `${url.origin}${url.pathname}${url.search}${encodeQuoteHash(quote)}`;
}

let focusHighlightTimer = 0;
let focusHighlightAbort: AbortController | null = null;

function clearFocusHighlight() {
	window.clearTimeout(focusHighlightTimer);
	focusHighlightTimer = 0;
	focusHighlightAbort?.abort();
	focusHighlightAbort = null;
	if (document.querySelector('[data-passage-popover]:not([hidden])')) return;
	if (typeof CSS !== 'undefined' && 'highlights' in CSS) {
		CSS.highlights.delete('discussion-quote');
	}
}

export function focusQuote(location: QuoteLocation, quote: QuoteSelector, behavior: ScrollBehavior = 'smooth') {
	const range = rangeFromLocation(location, quote);
	if (range && typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined') {
		window.clearTimeout(focusHighlightTimer);
		focusHighlightAbort?.abort();
		CSS.highlights.set('discussion-quote', new Highlight(range));
		const controller = new AbortController();
		focusHighlightAbort = controller;
		focusHighlightTimer = window.setTimeout(clearFocusHighlight, 3200);
		document.addEventListener('pointerdown', (event) => {
			const target = event.target as Element | null;
			if (target?.closest('.cloud-comment__quote--link, [data-passage-popover]')) return;
			clearFocusHighlight();
		}, { capture: true, once: true, signal: controller.signal });
	} else {
		location.block.classList.add('is-quote-target');
		window.setTimeout(() => location.block.classList.remove('is-quote-target'), 2600);
	}
	location.block.tabIndex = -1;
	location.block.focus({ preventScroll: true });
	const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
	location.block.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : behavior });
}
