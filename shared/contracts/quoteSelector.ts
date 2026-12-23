export type QuoteSelector = {
	revision: string;
	block: number;
	start: number;
	exact: string;
	prefix: string;
	suffix: string;
};

export const MAX_QUOTE_LENGTH = 280;
export const MIN_QUOTE_ALNUM = 2;
export const MAX_PASSAGES_PER_THREAD = 120;
export const MAX_PASSAGES_PER_BLOCK = 8;
export const MAX_RENDERED_HIGHLIGHTS = 60;

export const validQuote = (text: string) =>
	[...text].length <= MAX_QUOTE_LENGTH
	&& (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= MIN_QUOTE_ALNUM
	&& !/[\r\n]/.test(text);

export function readQuote(value: unknown): QuoteSelector | null {
	if (!value || typeof value !== 'object') return null;
	const { revision, block, start, exact, prefix, suffix } = value as Record<string, unknown>;
	if (typeof revision !== 'string' || !/^[a-f0-9]{64}$/.test(revision)
		|| typeof block !== 'number' || !Number.isInteger(block) || block < 0 || block > 100_000
		|| typeof start !== 'number' || !Number.isInteger(start) || start < 0 || start > 100_000
		|| typeof exact !== 'string' || exact !== exact.trim() || !validQuote(exact)
		|| typeof prefix !== 'string' || [...prefix].length > 32
		|| typeof suffix !== 'string' || [...suffix].length > 32
		|| /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(exact + prefix + suffix)
		|| /[\ud800-\udfff]/u.test(exact + prefix + suffix)) return null;
	return { revision, block, start, exact, prefix, suffix };
}

export function quoteSignature(quote: QuoteSelector): string {
	return `${quote.revision}:${quote.block}:${quote.start}:${quote.exact}`;
}

export async function quoteKeyHash(quote: QuoteSelector): Promise<string> {
	const payload = `${quote.revision}|${quote.block}|${quote.start}|${quote.exact}`;
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
	return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
