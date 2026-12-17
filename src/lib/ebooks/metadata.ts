/** Strip paired wrapping quotation marks, preserving punctuation within a title. */
export function normalizeEbookTitle(value: string): string {
	let title = value.trim();
	const pairs = [['"', '"'], ["'", "'"], ['“', '”'], ['‘', '’'], ['《', '》'], ['「', '」']];
	while (pairs.some(([start, end]) => title.startsWith(start) && title.endsWith(end) && title.length > 2)) title = title.slice(1, -1).trim();
	return title;
}

const COLLECTIVE_OR_EDITOR_SUFFIX = /(?:等|编|主编|选编|选注|整理|编译|编著|点校)$/;
const ROLE_SUFFIX = /(?:著|编|主编|选编|选注|整理|编译|编著|注|点校)$/;

/** Format display authors without duplicating trailing "等" or editorial role suffixes. */
export function formatEbookAuthors(authors: readonly string[], authorStatus?: string): string {
	const cleaned = authors.map((item) => item.trim()).filter(Boolean);
	if (!cleaned.length) return '';
	const joined = cleaned.join('、');
	if (authorStatus === 'partial-collection' && !COLLECTIVE_OR_EDITOR_SUFFIX.test(joined)) {
		return `${joined} 等`;
	}
	return joined;
}

/** Format a compact SEO author clause without duplicating "等" or appending "著" onto editorial roles. */
export function formatEbookAuthorClause(authors: readonly string[], authorStatus?: string): string {
	const formatted = formatEbookAuthors(authors, authorStatus).replace(/\s+等$/, '等');
	if (!formatted) return '佚名编著';
	if (ROLE_SUFFIX.test(formatted)) return formatted;
	return `${formatted}著`;
}
