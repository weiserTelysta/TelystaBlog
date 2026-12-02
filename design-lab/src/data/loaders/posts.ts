import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'yaml';
import { BLOG_CATEGORIES, type BlogCategoryId } from '@site/config/content/blogCategories';
import { BLOG_SERIES, type BlogSeriesId } from '@site/config/content/blogSeries';
import { buildPostExcerpt } from '@site/lib/blogExcerpt';
import mediaDimensions from '../media-dimensions.json';

const extraEssayDims = mediaDimensions.essays as Record<string, [number, number]>;

function findRepoRoot(): string {
	let dir = process.cwd();
	for (let k = 0; k < 6; k++) {
		if (fs.existsSync(path.join(dir, 'src/content/weiser-posts'))) return dir;
		dir = path.dirname(dir);
	}
	return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
}

const repoRoot = findRepoRoot();
const postsRoot = path.join(repoRoot, 'src/content/weiser-posts');
const cdnManifestPath = path.join(repoRoot, 'src/generated/cdn-assets.json');
const scoresRoot = path.join(repoRoot, 'src/generated/scores');

export interface TocHeading {
	id: string;
	level: 2 | 3 | 4;
	text: string;
}

export interface LabEssay {
	slug: string;
	title: string;
	titleEn?: string;
	description: string;
	excerpt: string;
	leadProse: string;
	publishedAt: string;
	updatedAt: string;
	dateObj: Date;
	updatedObj: Date;
	year: number;
	monthKey: string;
	monthLabel: string;
	displayDate: string;
	shortDate: string;
	category: BlogCategoryId;
	categoryTitle: string;
	categorySubtitle: string;
	series?: BlogSeriesId;
	seriesOrder?: number;
	tags: string[];
	readingMinutes: number;
	headings: TocHeading[];
	html: string;
}

export interface LabSeriesCover {
	src: string;
	width: number;
	height: number;
}

export interface LabSeriesItem {
	id: BlogSeriesId;
	category: BlogCategoryId;
	categoryTitle: string;
	categorySubtitle: string;
	title: string;
	titleEn: string;
	description: string;
	cover?: LabSeriesCover;
	posts: LabEssay[];
}

interface CdnVariant {
	path: string;
	width?: number;
	height?: number;
}

interface CdnManifest {
	origin: string;
	assets: Record<string, { display?: CdnVariant; cover?: CdnVariant; original?: CdnVariant }>;
}

let cachedCdn: CdnManifest | null = null;
let cachedCdnUrlDims: Map<string, { width: number; height: number }> | null = null;

function getCdn(): CdnManifest {
	if (!cachedCdn) {
		cachedCdn = JSON.parse(fs.readFileSync(cdnManifestPath, 'utf8')) as CdnManifest;
	}
	return cachedCdn;
}

function getCdnUrlDims(): Map<string, { width: number; height: number }> {
	if (cachedCdnUrlDims) return cachedCdnUrlDims;
	const cdn = getCdn();
	const map = new Map<string, { width: number; height: number }>();
	for (const entry of Object.values(cdn.assets)) {
		for (const variant of [entry.display, entry.cover, entry.original]) {
			if (!variant?.path || !variant.width || !variant.height) continue;
			const url = joinUrl(cdn.origin, variant.path);
			const dims = { width: variant.width, height: variant.height };
			map.set(url, dims);
			try {
				map.set(encodeURI(url), dims);
			} catch {}
		}
	}
	cachedCdnUrlDims = map;
	return map;
}

function joinUrl(origin: string, assetPath: string): string {
	return `${origin.replace(/\/+$/, '')}/${assetPath.replace(/^\/+/, '')}`;
}

function resolvePostImage(rawSrc: string): { src: string; width?: number; height?: number } {
	const cleaned = rawSrc.trim().replace(/^<|>$/g, '');
	if (cleaned.startsWith('asset:')) {
		const key = cleaned.slice('asset:'.length);
		const cdn = getCdn();
		const entry = cdn.assets[key];
		const target = entry?.display ?? entry?.cover;
		if (target) {
			return { src: joinUrl(cdn.origin, target.path), width: target.width, height: target.height };
		}
	}
	if (/^https?:\/\//i.test(cleaned)) {
		const urlDims = getCdnUrlDims();
		let decoded = cleaned;
		try {
			decoded = decodeURIComponent(cleaned);
		} catch {}
		const cdnHit = urlDims.get(cleaned) ?? urlDims.get(decoded);
		if (cdnHit) {
			return { src: cleaned, width: cdnHit.width, height: cdnHit.height };
		}
		const extraHit = extraEssayDims[cleaned] ?? extraEssayDims[decoded];
		if (extraHit) {
			return { src: cleaned, width: extraHit[0], height: extraHit[1] };
		}
		return { src: cleaned };
	}
	return { src: cleaned };
}

function parseLooseDate(input: unknown): Date {
	if (input instanceof Date && !Number.isNaN(input.getTime())) return input;
	const str = String(input ?? '').trim();
	const m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
	if (m) {
		return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
	}
	const parsed = new Date(str);
	return Number.isNaN(parsed.getTime()) ? new Date(Date.UTC(2026, 0, 1)) : parsed;
}

const MONTHS_AP = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const PLACEHOLDER_PARAGRAPHS = new Set([
	'这里开始写正文。',
	'这里开始写正文',
	'Start writing here.',
]);

function joinOpeningParagraphs(paragraphs: string[], maxLength: number): string {
	let out = '';
	for (const para of paragraphs) {
		const trimmed = para.trim();
		if (!trimmed || PLACEHOLDER_PARAGRAPHS.has(trimmed)) continue;
		if (!out) {
			out = trimmed;
		} else {
			const endsWithCjkPunct = /[。！？；：、，…）」』】》]$/.test(out);
			out += (endsWithCjkPunct ? '' : ' ') + trimmed;
		}
		if (Array.from(out).length >= maxLength + 12) break;
	}
	const chars = Array.from(out);
	if (chars.length <= maxLength) return out;
	const shortened = chars.slice(0, maxLength).join('').trimEnd();
	return `${shortened.replace(/[，。！？、,.;:!?]+$/u, '')}…`;
}

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

function isWhiteOnDarkSvg(src: string, alt: string): boolean {
	if (!/\.svg(?:[?#]|$)/i.test(src)) return false;
	return /(?:^|[-_/])white(?:[-_.]|$)/i.test(src) || /白色|暗い背景/.test(alt);
}

function renderFigureHtml(opts: {
	rawSrc: string;
	rawAlt: string;
	width?: number;
	height?: number;
}): string {
	const isScreenshot = /^(screenshot|diagram)\s*:/i.test(opts.rawAlt);
	const alt = opts.rawAlt.replace(/^(screenshot|diagram)\s*:\s*/i, '').trim();
	const resolved = resolvePostImage(opts.rawSrc);
	if (!/^(https?:|\/)/.test(resolved.src)) return '';

	const width = resolved.width ?? opts.width;
	const height = resolved.height ?? opts.height;
	const wh = width && height ? ` width="${width}" height="${height}"` : width ? ` width="${width}"` : height ? ` height="${height}"` : '';
	const variantClass = isScreenshot ? 't-media--screenshot' : 't-media--article';
	const isDarkPlate = isWhiteOnDarkSvg(resolved.src, alt);
	const darkPlateClass = isDarkPlate ? ' t-media--dark-plate' : '';
	const intrinsicAttrs =
		!isDarkPlate && width && height && width > 0 && height > 0
			? ` data-intrinsic style="--img-w:${width};--img-h:${height}"`
			: '';
	const zoomAria = alt ? `放大查看《${alt}》` : '放大查看图片';
	return (
		`<figure class="t-media ${variantClass}${darkPlateClass} essay-figure" data-non-naked>` +
			`<button type="button" class="t-media__zoom" data-zoom-image data-zoom-src="${escapeHtml(resolved.src)}" data-zoom-alt="${escapeHtml(alt)}" data-zoom-caption="${escapeHtml(alt)}" aria-label="${escapeHtml(zoomAria)}">` +
				`<img src="${escapeHtml(resolved.src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"${wh}${intrinsicAttrs} />` +
			`</button>` +
		`</figure>`
	);
}

function parseRawImgTag(line: string): { src: string; alt: string; width?: number; height?: number } | null {
	const match = line.match(/^<img\b([^>]*?)\s*\/?>$/i);
	if (!match) return null;
	const attrsStr = match[1];
	const attrs: Record<string, string> = {};
	const attrRe = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
	let m: RegExpExecArray | null;
	while ((m = attrRe.exec(attrsStr)) !== null) {
		attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
	}
	if (!attrs.src) return null;
	const width = attrs.width && /^\d+$/.test(attrs.width) ? Number(attrs.width) : undefined;
	const height = attrs.height && /^\d+$/.test(attrs.height) ? Number(attrs.height) : undefined;
	return {
		src: attrs.src,
		alt: attrs.alt ?? '',
		width,
		height,
	};
}

function renderScoreBlock(scoreId: string): string | null {
	if (!/^[a-z0-9-]+$/i.test(scoreId)) return null;
	const svgPath = path.join(scoresRoot, `${scoreId}.svg`);
	const jsonPath = path.join(scoresRoot, `${scoreId}.json`);
	if (!fs.existsSync(svgPath)) return null;
	const rawSvg = fs.readFileSync(svgPath, 'utf8');
	let title = scoreId;
	if (fs.existsSync(jsonPath)) {
		try {
			const meta = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as { title?: string };
			if (meta.title) title = meta.title;
		} catch {}
	}
	const svg = rawSvg.replace('<svg ', '<svg class="essay-score__svg" aria-hidden="true" focusable="false" ');
	return (
		`<figure class="essay-score" aria-label="${escapeHtml(`数字简谱 · ${title}`)}">` +
			`<figcaption class="essay-score__head">数字简谱 · ${escapeHtml(title)}</figcaption>` +
			`<div class="essay-score__viewport" tabindex="0" aria-label="${escapeHtml(`${title}数字简谱`)}">${svg}</div>` +
		`</figure>`
	);
}

function splitTableCells(row: string): string[] {
	return row
		.trim()
		.replace(/^\|/, '')
		.replace(/\|$/, '')
		.split('|')
		.map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
	const trimmed = line.trim();
	if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
	const cells = splitTableCells(trimmed);
	return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function renderInline(md: string, wikiMap: Map<string, string>): string {
	let out = escapeHtml(md);
	// Inline code first (protect content)
	const codeTokens: string[] = [];
	out = out.replace(/`([^`]+)`/g, (_, code) => {
		const idx = codeTokens.push(`<code>${code}</code>`) - 1;
		return `\u0000CODE${idx}\u0000`;
	});
	// WikiLinks [[Target]] or [[Target|Alias]]
	out = out.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (_, targetRaw, aliasRaw) => {
		const target = String(targetRaw).trim();
		const label = String(aliasRaw ?? targetRaw).trim();
		const href = wikiMap.get(target.toLowerCase());
		return href ? `<a href="${href}">${label}</a>` : label;
	});
	// Links [label](url)
	out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]+)\)/g, (_, label, href) => {
		const isExt = /^https?:\/\//.test(href);
		const extra = isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
		return `<a href="${href}"${extra}>${label}</a>`;
	});
	// Bold & Italic & Strike
	out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
	out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
	out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
	// Restore inline code
	out = out.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] ?? '');
	return out;
}

function renderMarkdown(
	markdown: string,
	wikiMap: Map<string, string>,
): { html: string; headings: TocHeading[]; plainExcerpt: string; leadProse: string } {
	const lines = markdown.replace(/\r\n/g, '\n').split('\n');
	const headings: TocHeading[] = [];
	const htmlParts: string[] = [];
	const plainParagraphs: string[] = [];
	let i = 0;
	let headingSeq = 0;

	// Skip leading H1 (already rendered in article header)
	while (i < lines.length && lines[i].trim() === '') i++;
	if (i < lines.length && /^#\s+/.test(lines[i])) i++;

	while (i < lines.length) {
		const line = lines[i];
		const trimmed = line.trim();

		if (!trimmed) {
			i++;
			continue;
		}

		// Fenced code block (including ```score numbered musical notation SVG rendering)
		const fenceMatch = trimmed.match(/^```([\w-]*)/);
		if (fenceMatch) {
			const lang = fenceMatch[1] || '';
			const codeLines: string[] = [];
			i++;
			while (i < lines.length && !lines[i].trim().startsWith('```')) {
				codeLines.push(lines[i]);
				i++;
			}
			i++; // skip closing fence
			const rawCode = codeLines.join('\n');
			if (lang === 'score') {
				const scoreHtml = renderScoreBlock(rawCode.trim());
				if (scoreHtml) {
					htmlParts.push(scoreHtml);
					continue;
				}
			}
			htmlParts.push(
				`<div class="essay-code-block" data-code-block>` +
					`<button type="button" class="essay-code-copy" data-copy-code aria-label="Copy code">Copy</button>` +
					`<pre><code data-lang="${escapeHtml(lang)}">${escapeHtml(rawCode)}</code></pre>` +
				`</div>`,
			);
			continue;
		}

		// Horizontal rule
		if (/^([-*_]){3,}$/.test(trimmed)) {
			htmlParts.push('<hr class="hairline-rule" />');
			i++;
			continue;
		}

		// Headings H1..H6 (map H1 -> H2, H5/H6 -> H4 for clean document semantics)
		const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
		if (hMatch) {
			const rawLevel = hMatch[1].length;
			const level = rawLevel <= 2 ? 2 : rawLevel === 3 ? 3 : 4;
			const rawText = hMatch[2].trim();
			headingSeq++;
			const id = `sec-${headingSeq}`;
			if (level === 2 || level === 3 || level === 4) {
				headings.push({ id, level, text: rawText.replace(/[*_`]/g, '') });
			}
			htmlParts.push(`<h${level} id="${id}">${renderInline(rawText, wikiMap)}</h${level}>`);
			i++;
			continue;
		}

		// Blockquote
		if (trimmed.startsWith('>')) {
			const quoteLines: string[] = [];
			while (i < lines.length && lines[i].trim().startsWith('>')) {
				quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
				i++;
			}
			const qHtml = quoteLines
				.join('\n')
				.split(/\n{2,}/)
				.map((seg) => seg.trim())
				.filter(Boolean)
				.map((seg) => `<p>${seg.split('\n').map((s) => renderInline(s, wikiMap)).join('<br />')}</p>`)
				.join('');
			htmlParts.push(`<blockquote>${qHtml}</blockquote>`);
			continue;
		}

		// Standalone Markdown Image line ![alt](src)
		const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
		if (imgMatch) {
			const fig = renderFigureHtml({ rawSrc: imgMatch[2], rawAlt: imgMatch[1].trim() });
			if (fig) htmlParts.push(fig);
			i++;
			continue;
		}

		// Standalone Raw HTML <img ...> line (e.g. white-on-dark SVG motifs with explicit width/height)
		const rawImg = parseRawImgTag(trimmed);
		if (rawImg) {
			const fig = renderFigureHtml({
				rawSrc: rawImg.src,
				rawAlt: rawImg.alt,
				width: rawImg.width,
				height: rawImg.height,
			});
			if (fig) htmlParts.push(fig);
			i++;
			continue;
		}

		// GFM Pipe Table
		if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
			const headerCells = splitTableCells(trimmed);
			i += 2; // consume header & separator
			const bodyRows: string[][] = [];
			while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
				bodyRows.push(splitTableCells(lines[i]));
				i++;
			}
			const thead = `<thead><tr>${headerCells.map((c) => `<th>${renderInline(c, wikiMap)}</th>`).join('')}</tr></thead>`;
			const tbody = `<tbody>${bodyRows
				.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, wikiMap)}</td>`).join('')}</tr>`)
				.join('')}</tbody>`;
			htmlParts.push(`<div class="essay-table-wrap"><table class="essay-table">${thead}${tbody}</table></div>`);
			continue;
		}

		// Unordered / Ordered list
		if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
			const ordered = /^\d+\.\s+/.test(trimmed);
			const items: string[] = [];
			while (
				i < lines.length &&
				(ordered ? /^\d+\.\s+/.test(lines[i].trim()) : /^[-*+]\s+/.test(lines[i].trim()))
			) {
				items.push(lines[i].trim().replace(ordered ? /^\d+\.\s+/ : /^[-*+]\s+/, ''));
				i++;
			}
			const tag = ordered ? 'ol' : 'ul';
			htmlParts.push(`<${tag}>${items.map((it) => `<li>${renderInline(it, wikiMap)}</li>`).join('')}</${tag}>`);
			continue;
		}

		// Paragraph (collect contiguous plain lines; always consume at least 1 line so loop is guaranteed to advance)
		const paraLines: string[] = [trimmed];
		i++;
		while (
			i < lines.length &&
			lines[i].trim() !== '' &&
			!/^(#{1,6}\s|```|>|[-*+]\s|\d+\.\s|!\[[^\]]*\]\([^)]+\)$|<img\b[^>]*\/?>$|\|.*\|$|([-*_]){3,}$)/i.test(lines[i].trim())
		) {
			paraLines.push(lines[i].trim());
			i++;
		}
		const joined = paraLines.join(' ');
		const cleanText = joined
			.replace(/<[^>]+>/g, '')
			.replace(/!\[[^\]]*\]\([^)]+\)/g, '')
			.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (_, t, a) => a || t)
			.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
			.replace(/[*_`~]/g, '')
			.trim();
		if (cleanText.length > 0 && !PLACEHOLDER_PARAGRAPHS.has(cleanText)) {
			plainParagraphs.push(cleanText);
		}
		htmlParts.push(`<p>${renderInline(joined, wikiMap)}</p>`);
	}

	const plainExcerpt = joinOpeningParagraphs(plainParagraphs, 128);
	const leadProse = joinOpeningParagraphs(plainParagraphs, 168);
	return { html: htmlParts.join('\n'), headings, plainExcerpt, leadProse };
}

function walkMarkdown(dir: string, out: string[] = []): string[] {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walkMarkdown(full, out);
		else if (entry.name.endsWith('.md')) out.push(full);
	}
	return out;
}

const catById = new Map(BLOG_CATEGORIES.map((c) => [c.id, c]));

let cachedEssays: LabEssay[] | null = null;

export function getAllLabEssays(): LabEssay[] {
	if (cachedEssays) return cachedEssays;

	const files = walkMarkdown(postsRoot);
	const parsedDocs: Array<{ file: string; fm: Record<string, unknown>; body: string; slug: string; title: string }> = [];
	const wikiMap = new Map<string, string>();

	for (const file of files) {
		const raw = fs.readFileSync(file, 'utf8');
		const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
		if (!m) continue;
		const fm = yaml.parse(m[1]) as Record<string, unknown>;
		if (fm.draft === true) continue;

		const uuid = String(fm.uuid || path.basename(file, '.md')).trim();
		const slug = `WEISER${uuid}`;
		const title = String(fm.title || path.basename(file, '.md')).trim();
		const href = `/essays/${slug}`;
		wikiMap.set(title.toLowerCase(), href);
		wikiMap.set(slug.toLowerCase(), href);
		if (fm.titleEn) wikiMap.set(String(fm.titleEn).trim().toLowerCase(), href);
		if (Array.isArray(fm.aliases)) {
			for (const alias of fm.aliases) {
				const key = String(alias).trim().toLowerCase();
				if (key) wikiMap.set(key, href);
			}
		}
		parsedDocs.push({ file, fm, body: m[2], slug, title });
	}

	const items: LabEssay[] = [];

	for (const { fm, body, slug, title } of parsedDocs) {
		const dateObj = parseLooseDate(fm.publishedAt);
		const updatedObj = fm.updatedAt ? parseLooseDate(fm.updatedAt) : dateObj;
		const year = dateObj.getUTCFullYear();
		const monthIdx = dateObj.getUTCMonth();
		const day = dateObj.getUTCDate();
		const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
		const monthLabel = `${MONTHS_FULL[monthIdx]} ${year}`;
		const displayDate = `${MONTHS_AP[monthIdx]} ${day}, ${year}`;
		const shortDate = `${MONTHS_AP[monthIdx]} ${day}`;

		const category = (String(fm.category || 'notes') as BlogCategoryId);
		const catMeta = catById.get(category) ?? BLOG_CATEGORIES[0];
		const { html, headings, plainExcerpt, leadProse } = renderMarkdown(body, wikiMap);
		const openingSentences = plainExcerpt || buildPostExcerpt(body, String(fm.description || ''), 128);
		const charCount = body.replace(/\s+/g, '').length;
		const readingMinutes = Math.max(1, Math.round(charCount / 420));

		items.push({
			slug,
			title,
			titleEn: fm.titleEn ? String(fm.titleEn) : undefined,
			description: String(fm.description || plainExcerpt || '').trim(),
			excerpt: openingSentences,
			leadProse: leadProse || openingSentences,
			publishedAt: dateObj.toISOString().slice(0, 10),
			updatedAt: updatedObj.toISOString().slice(0, 10),
			dateObj,
			updatedObj,
			year,
			monthKey,
			monthLabel,
			displayDate,
			shortDate,
			category,
			categoryTitle: catMeta.title,
			categorySubtitle: catMeta.subtitle,
			series: fm.series ? (String(fm.series) as BlogSeriesId) : undefined,
			seriesOrder: typeof fm.seriesOrder === 'number' ? fm.seriesOrder : undefined,
			tags: Array.isArray(fm.tags) ? fm.tags.map(String) : [],
			readingMinutes,
			headings,
			html,
		});
	}

	items.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());
	cachedEssays = items;
	return items;
}

export function getLatestUpdatedEssay(): LabEssay {
	const essays = [...getAllLabEssays()].sort(
		(a, b) => b.updatedObj.getTime() - a.updatedObj.getTime() || b.dateObj.getTime() - a.dateObj.getTime(),
	);
	return essays[0];
}

const SERIES_CDN_KEYS: Record<string, string> = {
	'weiser-blog-construction-records': 'Weiser/weiser_officialoutfit_fullbody',
	'marketing-ecommerce-notes': 'Alice/alice_illustration',
	'byzantine-civilization': 'Mirelle/mirelle_officialoutfit_veil',
	'my-journal': 'Weiser/weiser_artnouveau_fullbody',
	'ningbo-catholic-observation-log': 'Telysta/telysta_crinoline_character_illustration',
	'telysta-notes': 'archive/Telysta_Legacy/Telysta_officialoutfit_fullbody',
	'rhaelysa-notes': 'Rhaelysa/rhaelysa_ridinghabit',
	'mirelle-notes': 'Mirelle/mirelle_officialoutfit_illustration_01',
	'plants-in-their-season': 'archive/ranunculus',
};

export function getAllLabSeries(): LabSeriesItem[] {
	const essays = getAllLabEssays();
	const cdn = getCdn();
	const catById = new Map(BLOG_CATEGORIES.map((c) => [c.id, c]));
	return BLOG_SERIES.map((series) => {
		const seriesPosts = essays
			.filter((e) => e.series === series.id)
			.sort((a, b) => {
				if (a.seriesOrder !== undefined && b.seriesOrder !== undefined && a.seriesOrder !== b.seriesOrder) {
					return a.seriesOrder - b.seriesOrder;
				}
				return a.dateObj.getTime() - b.dateObj.getTime();
			});
		const catMeta = catById.get(series.category) ?? BLOG_CATEGORIES[0];
		const cdnKey = SERIES_CDN_KEYS[series.id];
		const cdnEntry = cdnKey ? cdn.assets[cdnKey] : undefined;
		const chosen = cdnEntry?.cover ?? cdnEntry?.display;
		const cover: LabSeriesCover | undefined =
			chosen && chosen.width && chosen.height
				? {
						src: joinUrl(cdn.origin, chosen.path),
						width: chosen.width,
						height: chosen.height,
					}
				: undefined;
		return {
			id: series.id,
			category: series.category,
			categoryTitle: catMeta.title,
			categorySubtitle: catMeta.subtitle,
			title: series.title,
			titleEn: series.titleEn,
			description: series.description,
			cover,
			posts: seriesPosts,
		};
	});
}

export { BLOG_CATEGORIES, BLOG_SERIES };
