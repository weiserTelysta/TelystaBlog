import { formatEbookAuthorClause } from './ebooks/metadata';

const SITE_SUFFIX_LEN = ' · Telysta'.length;
const MIN_FULL_TITLE = 28;
const MAX_FULL_TITLE = 66;
const MIN_DESCRIPTION = 75;
const MAX_DESCRIPTION = 155;

function cleanText(value: string | undefined | null): string {
	return (value ?? '').replace(/\s+/g, ' ').trim();
}

function ensureSentenceEnd(value: string): string {
	const text = cleanText(value);
	if (!text) return '';
	return /[。！？.!?…]$/.test(text) ? text : `${text}。`;
}

function truncateText(value: string, maxLength: number): string {
	const text = cleanText(value);
	if (text.length <= maxLength) return text;
	const sliced = text.slice(0, maxLength - 1).trimEnd();
	const cut = Math.max(
		sliced.lastIndexOf('。'),
		sliced.lastIndexOf('；'),
		sliced.lastIndexOf('，'),
		sliced.lastIndexOf(' '),
	);
	const body = cut >= Math.floor(maxLength * 0.65) ? sliced.slice(0, cut).trimEnd() : sliced;
	return `${body.replace(/[，、；：,:;\-·]+$/, '')}…`;
}

function normalizeDescription(base: string, fallbacks: readonly string[]): string {
	let result = ensureSentenceEnd(base);
	for (const part of fallbacks) {
		if (result.length >= MIN_DESCRIPTION) break;
		const addition = ensureSentenceEnd(part);
		if (!addition || result.includes(addition.replace(/[。.]$/, ''))) continue;
		result = result ? `${result}${addition}` : addition;
	}
	return truncateText(result, MAX_DESCRIPTION);
}

export interface BookSeoInput {
	title: string;
	authors: readonly string[];
	authorStatus?: string;
	translator?: string;
	publisher?: string;
	publicationYear?: number | string;
	clcCode?: string;
	clcName?: string;
	description?: string;
	notes?: string;
	files: ReadonlyArray<{ format: string }>;
}

/** Build a descriptive, bounded page title for public ebook detail pages (EditorialLayout appends " · Telysta"). */
export function buildBookSeoTitle(book: BookSeoInput): string {
	const title = cleanText(book.title);
	const wrapped = `《${title}》`;
	const primaryAuthor = cleanText(book.authors[0]);
	const needsEtAl =
		(book.authors.length > 1 || book.authorStatus === 'partial-collection') &&
		!/(?:等|编|主编|选编|选注|整理|编译|编著|点校)$/.test(primaryAuthor);
	const authorTag =
		primaryAuthor && primaryAuthor !== '佚名'
			? ` — ${primaryAuthor}${needsEtAl ? '等' : ''}`
			: '';
	const formats = [...new Set(book.files.map((file) => file.format.toUpperCase()))].slice(0, 2).join('/');
	const formatSuffix = formats ? `（${formats} 电子书）` : '（电子书）';
	const maxPropLen = MAX_FULL_TITLE - SITE_SUFFIX_LEN;

	const candidates = [
		`${wrapped}${authorTag}${formatSuffix} · 公开书室`,
		`${wrapped}${authorTag} · 电子书室`,
		`${wrapped}${formatSuffix} · 书室`,
		`${wrapped} · 公开电子书室`,
		wrapped,
	];
	for (const candidate of candidates) {
		if (candidate.length <= maxPropLen && candidate.length + SITE_SUFFIX_LEN >= MIN_FULL_TITLE) {
			return candidate;
		}
	}
	if (wrapped.length <= maxPropLen) {
		const padded = `${wrapped}${formatSuffix} · 公开电子书室`;
		return padded.length <= maxPropLen ? padded : `${wrapped} · 书室`.slice(0, maxPropLen);
	}
	return `${truncateText(wrapped, maxPropLen - 5)} · 书室`;
}

/** Build a unique, factual meta description (75-155 chars) for public ebook detail pages. */
export function buildBookSeoDescription(book: BookSeoInput): string {
	const title = cleanText(book.title);
	const authors = book.authors.map(cleanText).filter(Boolean).join('、');
	const authorClause = formatEbookAuthorClause(book.authors.map(cleanText), book.authorStatus);
	const translatorClause = cleanText(book.translator) ? `，${cleanText(book.translator)}译` : '';
	const pubParts = [cleanText(book.publisher), book.publicationYear ? `${book.publicationYear}年` : ''].filter(Boolean);
	const pubClause = pubParts.length ? `（${pubParts.join('，')}）` : '';
	const clcClause =
		book.clcCode && book.clcName
			? `归属中图分类 ${book.clcCode} ${cleanText(book.clcName)}`
			: book.clcName
				? `归属${cleanText(book.clcName)}分类`
				: '';
	const formats = [...new Set(book.files.map((file) => file.format.toUpperCase()))].join('、');
	const formatClause = formats
		? `提供 ${formats} 格式在线阅读与下载，收录于 Telysta 公开电子书室，支持按中图分类浏览与全库检索。`
		: '收录于 Telysta 公开电子书室，支持按中图分类浏览、在线阅读与全库检索。';

	const notes = cleanText(book.notes);
	const authored = cleanText(book.description);
	const lead = notes.length >= 24 ? `《${title}》（${authorClause}${translatorClause}）：${notes}` : authored || `《${title}》，${authorClause}${translatorClause}${pubClause}。`;

	return normalizeDescription(lead, [
		!lead.includes(authors) && authors ? `本书由${authorClause}${translatorClause}${pubClause}。` : '',
		clcClause && !(book.clcCode ? lead.includes(book.clcCode) : lead.includes(book.clcName ?? ''))
			? `${clcClause}。`
			: '',
		formatClause,
		'页面保留书目元数据与读者讨论入口，方便长期查阅与引用。',
	]);
}

export interface ShelfSeoInput {
	category?: string;
	booklist?: string;
	label: string;
	total: number;
	page: number;
	booklistCount?: number;
	sampleTitles?: readonly string[];
}

export function buildShelfSeoTitle(input: ShelfSeoInput): string {
	const pageTag = input.page > 1 ? ` · 第 ${input.page} 页` : '';
	if (input.booklist) {
		return `${input.label}（${input.total} 册专题书单）· 电子书室${pageTag}`;
	}
	if (input.category) {
		return `中图分类 ${input.category} ${input.label}（${input.total} 册藏书）· 电子书室${pageTag}`;
	}
	return `全部公开藏书目录（共 ${input.total} 册）· 电子书室${pageTag}`;
}

export function buildShelfSeoDescription(input: ShelfSeoInput): string {
	const samples = (input.sampleTitles ?? [])
		.map(cleanText)
		.filter(Boolean)
		.slice(0, 3)
		.map((title) => `《${title}》`)
		.join('、');
	const sampleClause = samples ? `代表书目包括${samples}等。` : '';
	const subClause = input.booklistCount ? `下设 ${input.booklistCount} 个中图细分类书单。` : '';
	const lead = input.booklist
		? `Telysta 电子书室「${input.label}」中图细类书单，共收录 ${input.total} 册公开电子书。`
		: input.category
			? `Telysta 电子书室中图分类 ${input.category}「${input.label}」书架，共收录 ${input.total} 册公开藏书。`
			: `Telysta 公开电子书室全库书目，共收录 ${input.total} 册按中国图书馆分类法整理的公开藏书。`;
	return normalizeDescription(lead, [
		subClause,
		sampleClause,
		'支持按书名与作者检索，提供 EPUB、PDF 等多格式在线阅读与免费下载。',
	]);
}

export function buildArticleSeoTitle(postTitle: string, contextLabel?: string): string {
	const title = cleanText(postTitle);
	if (title.length + SITE_SUFFIX_LEN >= MIN_FULL_TITLE) return title;
	const ctx = cleanText(contextLabel);
	const candidates = ctx
		? [`${title} · ${ctx} · Weiser 随笔手记`, `${title} · ${ctx} · 随笔手记`, `${title} · ${ctx}`]
		: [`${title} · Weiser 的个人随笔与读书手记`, `${title} · 随笔手记`];
	for (const candidate of candidates) {
		if (candidate.length + SITE_SUFFIX_LEN >= MIN_FULL_TITLE && candidate.length + SITE_SUFFIX_LEN <= MAX_FULL_TITLE) {
			return candidate;
		}
	}
	return candidates.at(-1) ?? title;
}

export function buildArticleSeoDescription(
	description: string,
	options: { categorySubtitle?: string; seriesTitle?: string; excerpt?: string },
): string {
	const base = cleanText(description);
	const excerpt = cleanText(options.excerpt);
	const seriesPart = cleanText(options.seriesTitle) ? `本文属《${cleanText(options.seriesTitle)}》专题系列。` : '';
	const categoryPart = cleanText(options.categorySubtitle)
		? `归属 Telysta「${cleanText(options.categorySubtitle)}」栏目，收录 Weiser 的原创随笔、读书笔记与长文观察。`
		: '收录于 Telysta（Weiser）的个人手记与长文专栏，记录读书笔记、技术实践与生活思考。';
	return normalizeDescription(base || excerpt, [
		excerpt && excerpt !== base ? excerpt : '',
		seriesPart,
		categoryPart,
		'全文刊载于 Telysta（Vademecum Telystae）个人写作空间，支持章节目录跳转、站内检索与读者讨论。',
	]);
}

export function buildSeriesSeoTitle(seriesTitle: string, postCount: number): string {
	const title = cleanText(seriesTitle);
	const candidate = `${title}（专题系列 · 共 ${postCount} 篇）· Essays`;
	if (candidate.length + SITE_SUFFIX_LEN <= MAX_FULL_TITLE) return candidate;
	return `${title} · 专题系列`;
}

export function buildSeriesSeoDescription(seriesTitle: string, description: string, categorySubtitle: string, postCount: number): string {
	return normalizeDescription(description, [
		`《${cleanText(seriesTitle)}》是 Telysta「${cleanText(categorySubtitle)}」栏目的连续写作专题，共收录 ${postCount} 篇文章。`,
		'按章节顺序完整归档于 Weiser 的个人网络空间，支持目录跳转与全文阅读。',
	]);
}

export function buildCategorySeoTitle(categorySubtitle: string, count: number): string {
	return `${cleanText(categorySubtitle)}（共 ${count} 篇）· Essays 随笔手记`;
}

export function buildCategorySeoDescription(categorySubtitle: string, description: string, count: number): string {
	return normalizeDescription(description, [
		`Telysta「${cleanText(categorySubtitle)}」主题归档，现收录 ${count} 篇由 Weiser 撰写的原创文章与读书笔记。`,
		'按发布年份与月份脉络整理，支持关键词检索与专题系列筛选浏览。',
	]);
}

export function buildArchiveVolumeSeoTitle(volumeTitle: string, archiveTitle: string): string {
	return `${cleanText(volumeTitle)} · ${cleanText(archiveTitle)}（2022 数字文献转录版）`;
}

export function buildArchiveVolumeSeoDescription(volumeTitle: string, volumeDescription: string, archiveTitle: string): string {
	return normalizeDescription(volumeDescription, [
		`本文为《${cleanText(archiveTitle)}》${cleanText(volumeTitle)}可检索全文转录本，完整保留原始段落、配图、编者注与投稿署名。`,
		'归档于 Telysta 公开文献专栏，同时提供 20221120 原始 DOCX 文件校验下载。',
	]);
}
