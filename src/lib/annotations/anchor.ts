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

export function locateQuote(root: HTMLElement, revision: string, quote: QuoteSelector) {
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
	let found: { block: HTMLElement; offset: number } | null = null;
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

export function focusQuote(location: NonNullable<ReturnType<typeof locateQuote>>, quote: QuoteSelector) {
	const { block, offset } = location;
	const range = document.createRange();
	const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
	const end = offset + quote.exact.length;
	let position = 0;
	let started = false;
	while (walker.nextNode()) {
		const current = walker.currentNode;
		const length = current.textContent?.length ?? 0;
		if (!started && offset < position + length) {
			range.setStart(current, offset - position);
			started = true;
		}
		if (started && end <= position + length) {
			range.setEnd(current, end - position);
			break;
		}
		position += length;
	}
	if (typeof Highlight !== 'undefined') CSS.highlights.set('discussion-quote', new Highlight(range));
	block.tabIndex = -1;
	block.focus({ preventScroll: true });
	block.scrollIntoView({ block: 'center' });
}
