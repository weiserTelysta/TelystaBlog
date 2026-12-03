export type QuoteSelector = {
	revision: string;
	block: number;
	start: number;
	exact: string;
	prefix: string;
	suffix: string;
};

export const validQuote = (text: string) =>
	[...text].length <= 280 && (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2;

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
