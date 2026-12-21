import { imageName, manifestPath, manifestText } from '../../shared/contracts/articleImages';
import fs from 'node:fs';
import path from 'node:path';
import { LineCounter, parseDocument } from 'yaml';
import { BLOG_CATEGORY_IDS } from '../../src/config/content/blogCategories';
import { BLOG_SERIES, BLOG_SERIES_IDS } from '../../src/config/content/blogSeries';
import { completePostMetadata } from '../../src/lib/postMetadata';
import { splitMarkdownSource } from '../../src/lib/markdownSource';
import { getCdnAsset, getCdnAssetKey, isCdnAssetReference } from '../../src/lib/cdnAssets';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMath from 'remark-math';
import remarkPostLinks from '../remark-post-links.mjs';
import { createPostLinkIndex, legacyPostId, postHref } from '../../src/lib/postLinks.mjs';
import { parseContentDate } from '../../src/lib/contentDate';
import { ebookSchema } from '../../src/lib/ebooks/ebookSchema';
import { readEbookCatalogFiles } from '../../src/lib/ebooks/catalogFiles';
import { ebookClassificationIssue, parseLibraryClassificationRegistry, type LibraryClassificationRegistry } from '../../src/lib/ebooks/classification';
import { auditEbookMetadata } from '../../src/lib/ebooks/metadataAudit';
import type { Nodes } from 'mdast';

const markdownParser = unified().use(remarkParse).use(remarkMath);

export type ContentKind = 'post' | 'resource' | 'ebook';
export type ValidationSeverity = 'error' | 'warning';
type LocalPathStatus = 'exact' | 'case-mismatch' | 'missing';

export type ValidationIssue = {
	severity: ValidationSeverity;
	code: string;
	filePath: string;
	message: string;
	line?: number;
};

export type ContentDocument = {
	kind: ContentKind;
	filePath: string;
	relativePath: string;
	frontmatter: Record<string, unknown>;
	body: string;
	bodyStartLine: number;
	parseIssues: ValidationIssue[];
};

export type ContentValidationResult = {
	documents: ContentDocument[];
	issues: ValidationIssue[];
	errorCount: number;
	warningCount: number;
};

export function loadContentDocuments(rootDir: string, categoryIds?: ReadonlySet<string>): ContentDocument[] {
	const groups: Array<{ kind: ContentKind; directory: string }> = [
		{
			kind: 'post',
			directory: path.join(rootDir, 'src', 'content', 'weiser-posts'),
		},
		{
			kind: 'resource',
			directory: path.join(rootDir, 'src', 'content', 'resources'),
		},
	];
	const documents: ContentDocument[] = [];

	for (const group of groups) {
		if (!fs.existsSync(group.directory)) {
			continue;
		}

		for (const filePath of findMarkdownFiles(group.directory)) {
			const source = fs.readFileSync(filePath, 'utf8');
			documents.push(parseContentDocument(filePath, source, group.kind, rootDir, categoryIds));
		}
	}
	for (const catalog of readEbookCatalogFiles(rootDir)) {
		for (const book of catalog.books) documents.push({ kind: 'ebook', filePath: catalog.filePath,
			relativePath: `${toRelativePath(rootDir, catalog.filePath)}#${book.id}`,
			frontmatter: book, body: '', bodyStartLine: 1, parseIssues: [] });
	}

	return documents.sort((current, next) =>
		current.relativePath.localeCompare(next.relativePath),
	);
}

export function parseContentDocument(
	filePath: string,
	source: string,
	kind: ContentKind,
	rootDir: string,
	categoryIds?: ReadonlySet<string>,
): ContentDocument {
	const { normalizedSource, frontmatter: yaml, body, bodyStartLine } = splitMarkdownSource(source);
	const relativePath = toRelativePath(rootDir, filePath);

	if (yaml === undefined) {
		const plainPost = kind === 'post' && !/^\s*---/.test(normalizedSource);
		return {
			kind,
			filePath,
			relativePath,
			frontmatter: plainPost ? completePostMetadata({}, normalizedSource, relativePath, categoryIds) : {},
			body: normalizedSource,
			bodyStartLine: 1,
			parseIssues: plainPost ? [] : [
				createIssue('error', 'frontmatter-missing', relativePath, '无法识别 YAML frontmatter：开头和结尾的 --- 必须单独顶格书写。', 1),
			],
		};
	}

	const lineCounter = new LineCounter();
	const yamlDocument = parseDocument(yaml, {
		lineCounter,
		prettyErrors: false,
		uniqueKeys: true,
	});
	const parseIssues = yamlDocument.errors.map((error) => {
		const position = error.pos[0] ?? 0;
		const line = lineCounter.linePos(position).line + 1;
		return createIssue('error', 'frontmatter-invalid', relativePath, error.message, line);
	});
	const value = parseIssues.length === 0 ? yamlDocument.toJS() : {};
	if (yamlDocument.contents !== null && !isRecord(value)) {
		parseIssues.push(createIssue(
			'error', 'frontmatter-invalid', relativePath,
			'frontmatter 必须使用 key: value 字段，不能是列表或普通文本。', 2,
		));
	}
	const frontmatter = isRecord(value) ? value : {};

	return {
		kind,
		filePath,
		relativePath,
		frontmatter: kind === 'post' ? completePostMetadata(frontmatter, body, relativePath, categoryIds) : frontmatter,
		body,
		bodyStartLine,
		parseIssues,
	};
}

export function validatePostDocuments(
	documents: ContentDocument[],
	rootDir: string,
	catalog: { categories: readonly string[]; series: readonly string[]; seriesCategories?: Readonly<Record<string, string>> } = {
		categories: BLOG_CATEGORY_IDS,
		series: BLOG_SERIES_IDS,
		seriesCategories: Object.fromEntries(BLOG_SERIES.map(series => [series.id, series.category])),
	},
): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	const seriesOrders = new Map<string, ContentDocument>();

	for (const document of documents.filter((item) => item.kind === 'post')) {
		if (document.parseIssues.length > 0) {
			continue;
		}

		const { frontmatter } = document;
		const category = readString(frontmatter.category);
		const series = readString(frontmatter.series);
		const seriesOrder = readNumber(frontmatter.seriesOrder);
		const validSeriesOrder = seriesOrder !== undefined && Number.isInteger(seriesOrder) && seriesOrder > 0;
		if (series && catalog.seriesCategories?.[series] && catalog.seriesCategories[series] !== category) {
			issues.push(createIssue('error', 'series-category-mismatch', document.relativePath,
				`系列 ${series} 属于 ${catalog.seriesCategories[series]}，与文章分类 ${category} 不一致。`));
		}
		if (frontmatter.draft !== undefined && typeof frontmatter.draft !== 'boolean') {
			issues.push(createIssue('error', 'post-draft-invalid', document.relativePath, 'draft 必须是 true 或 false。'));
		}
		if (frontmatter.tags !== undefined && (!Array.isArray(frontmatter.tags) || frontmatter.tags.some(tag => typeof tag !== 'string'))) {
			issues.push(createIssue('error', 'post-tags-invalid', document.relativePath, 'tags 必须是字符串列表。'));
		}
		if (frontmatter.seriesOrder !== undefined && !validSeriesOrder) {
			issues.push(createIssue(
				'error', 'series-order-invalid', document.relativePath,
				'seriesOrder 必须是正整数。',
			));
		}
		if (!category) {
			issues.push(createIssue('error', 'category-missing', document.relativePath,
				`无法从目录推导分类，请填写 category。可用值：${catalog.categories.join(', ')}`));
		}
		if (frontmatter.publishedAt === undefined) {
			issues.push(createIssue('error', 'published-date-missing', document.relativePath,
				'请填写 publishedAt，或使用 YYYY-M-D-标题.md 文件名。'));
		}

		for (const [field, label] of [
			['title', '中文标题'],
			['titleEn', '英文标题'],
			['description', '中文摘要'],
			['descriptionEn', '英文摘要'],
		] as const) {
			if (!readString(frontmatter[field])) {
				issues.push(
					createIssue(
						'error',
						`post-${field}-missing`,
						document.relativePath,
						`文章缺少${label}字段 ${field}。`,
					),
				);
			}
		}

		if (category && !catalog.categories.includes(category)) {
			issues.push(
				createIssue(
					'error',
					'category-unknown',
					document.relativePath,
					`未知分类：${category}。可用值：${catalog.categories.join(', ')}`,
				),
			);
		}

		if (series && !catalog.series.includes(series)) {
			issues.push(
				createIssue('error', 'series-unknown', document.relativePath, `未知系列：${series}`),
			);
		}

		if (Boolean(series) !== (seriesOrder !== undefined)) {
			issues.push(
				createIssue(
					'error',
					'series-pair',
					document.relativePath,
					'series 与 seriesOrder 必须同时出现。',
				),
			);
		}

		if (series && validSeriesOrder) {
			const key = `${series}::${seriesOrder}`;
			const previous = seriesOrders.get(key);

			if (previous) {
				issues.push(
					createIssue(
						'error',
						'series-order-duplicate',
						document.relativePath,
						`系列 ${series} 的顺序 ${seriesOrder} 已被 ${previous.relativePath} 使用。`,
					),
				);
			} else {
				seriesOrders.set(key, document);
			}
		}

		issues.push(...validateDates(document));

		if (frontmatter.cover !== undefined) {
			const cover = readString(frontmatter.cover);

			if (!cover) {
				issues.push(
					createIssue(
						'error',
						'post-cover-empty',
						document.relativePath,
						'文章 cover 不能是空字符串；没有封面时请删除该字段。',
					),
				);
			} else {
				if (!cover.startsWith('/images/posts/')) {
					issues.push(createIssue('error', 'post-cover-unsupported', document.relativePath,
						'文章 cover 仅支持 /images/posts/ 下的公共图片路径；其他图片请放入正文。'));
				}
				const coverIssue = validateLocalPath(
					cover,
					document.filePath,
					rootDir,
					'文章 cover 路径',
				);

				if (coverIssue) {
					issues.push(coverIssue);
				}
			}
		}

		const description = readString(frontmatter.description);
		const draft = frontmatter.draft === true;

		if (!draft && isPlaceholderDescription(description)) {
			issues.push(
				createIssue(
					'error',
					'published-placeholder-description',
					document.relativePath,
					'公开文章不能继续使用占位摘要。',
				),
			);
		}

		issues.push(...validateMarkdownBody(document, rootDir));
	}

	return issues;
}

export function validateResourceDocuments(
	documents: ContentDocument[],
	rootDir: string,
): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	const resourceIds = new Map<string, ContentDocument>();

	for (const document of documents.filter((item) => item.kind === 'resource')) {
		if (document.parseIssues.length > 0) {
			continue;
		}

		const { frontmatter } = document;
		const id = readString(frontmatter.id);

		if (id) {
			const previous = resourceIds.get(id);

			if (previous) {
				issues.push(
					createIssue(
						'error',
						'resource-id-duplicate',
						document.relativePath,
						`资源 id ${id} 已被 ${previous.relativePath} 使用。`,
					),
				);
			} else {
				resourceIds.set(id, document);
			}
		}

		issues.push(...validateDates(document));

		for (const field of ['image', 'cover', 'preview'] as const) {
			const reference = readString(frontmatter[field]);
			const issue = reference
				? validateResourceImagePath(
					reference,
					document.filePath,
					rootDir,
					`${field} 路径`,
				)
				: undefined;

			if (issue) {
				issues.push(issue);
			}
		}

		if (Array.isArray(frontmatter.gallery)) {
			frontmatter.gallery.forEach((item, index) => {
				if (!isRecord(item)) {
					return;
				}

				const reference = readString(item.src);
				const issue = reference
					? validateResourceImagePath(
						reference,
						document.filePath,
						rootDir,
						`gallery[${index}].src 路径`,
					)
					: undefined;

				if (issue) {
					issues.push(issue);
				}
			});
		}

		if (Array.isArray(frontmatter.actions)) {
			frontmatter.actions.forEach((item, index) => {
				if (!isRecord(item) || readString(item.type) !== 'download' || item.disabled === true) {
					return;
				}

				const reference = readString(item.href);
				const issue = reference
					? validateResourceImagePath(
						reference,
						document.filePath,
						rootDir,
						`actions[${index}].href 路径`,
						undefined,
						true,
					)
					: undefined;

				if (issue) {
					issues.push(issue);
				}
			});
		}

		issues.push(...validateMarkdownBody(document, rootDir));
	}

	return issues;
}

export function validateMarkdownBody(
	document: ContentDocument,
	rootDir: string,
): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	const nodes: Nodes[] = [];
	function collect(node: Nodes) {
		nodes.push(node);
		if ('children' in node) node.children.forEach(collect);
	}
	collect(markdownParser.parse(document.body));
	let searchableBody = document.body;
	for (const node of nodes) {
		if (!['code', 'inlineCode', 'html'].includes(node.type)) continue;
		const start = node.position?.start.offset, end = node.position?.end.offset;
		if (start === undefined || end === undefined) continue;
		searchableBody = searchableBody.slice(0, start) + searchableBody.slice(start, end).replace(/[^\n]/g, ' ') + searchableBody.slice(end);
	}

	if (document.kind === 'post') {
		const headings = nodes.filter(node => node.type === 'heading' && node.depth === 1);

		if (headings.length > 0) {
			const firstHeading = headings[0];
			const headingOffset = firstHeading.position?.start.offset ?? 0;

			if (searchableBody.slice(0, headingOffset).trim()) {
				issues.push(
					createIssue(
						'error',
						'markdown-body-h1-position',
						document.relativePath,
						'一级标题必须是正文的第一个非空内容。',
						getLineNumber(document, headingOffset),
					),
				);
			}
		}

		for (const heading of headings.slice(1)) {
			issues.push(
				createIssue(
					'error',
					'markdown-body-h1-multiple',
					document.relativePath,
					'每篇文章只能包含一个一级标题；后续章节请使用二级及以下标题。',
					getLineNumber(document, heading.position?.start.offset ?? 0),
				),
			);
		}
	}

	// Private uploads exist only in R2 until the production postbuild.
	// A missing or stale manifest must never exempt a reference from path checks.
	const attachments = new Set<string>();
	const id = 'WEISER' + document.frontmatter.uuid;
	if (document.kind === 'post' && /^WEISER[a-f0-9]{12}$/.test(id)) {
		const prefix = '/blog_imgs/' + id + '/';
		const names = new Set<string>();
		for (const node of nodes) {
			if (node.type !== 'image' || !node.url.startsWith(prefix)) continue;
			const file = node.url.slice(prefix.length);
			if (imageName.test(file)) names.add(file);
		}
		if (names.size && names.size <= 40) {
			const manifest = path.join(rootDir, manifestPath(id));
			if (fs.existsSync(manifest) && fs.readFileSync(manifest,'utf8') === manifestText([...names].sort()))
				for (const name of names) attachments.add(prefix + name);
		}
	}
	const definitions = new Map<string, string>();
	for (const node of nodes) {
		if (node.type === 'definition' && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
	}
	for (const node of nodes) {
		const reference = node.type === 'image' ? node.url
			: node.type === 'imageReference' ? definitions.get(node.identifier) : undefined;
		if (!reference || (node.type === 'image' && attachments.has(reference))) continue;
		const issue = validateLocalPath(
			reference,
			document.filePath,
			rootDir,
			'Markdown 图片路径',
			getLineNumber(document, node.position?.start.offset ?? 0),
		);

		if (issue) {
			issues.push(issue);
		}
	}

	const dollarPattern = /(?<!\\)\$([^$\n]+?)(?<!\\)\$/gu;

	for (const match of searchableBody.matchAll(dollarPattern)) {
		if (/\p{Script=Han}/u.test(match[1])) {
			issues.push(
				createIssue(
					'error',
					'ambiguous-dollar-math',
					document.relativePath,
					'美元符号包围了中文句子，可能被 KaTeX 误识别；金额请写成“美元”或转义 $。',
					getLineNumber(document, match.index ?? 0),
				),
			);
		}
	}

	return issues;
}

function validateResourceImagePath(
	reference: string,
	sourceFile: string,
	rootDir: string,
	label: string,
	line?: number,
	allowExternalHttps = false,
): ValidationIssue | undefined {
	const relativeSource = toRelativePath(rootDir, sourceFile);

	if (isCdnAssetReference(reference)) {
		const asset = getCdnAsset(reference);

		if (!asset) {
			return createIssue(
				'error',
				'cdn-asset-missing',
				relativeSource,
				`${label}引用了 CDN 清单中不存在的资源：${getCdnAssetKey(reference)}`,
				line,
			);
		}

		if (!allowExternalHttps && !asset.display) {
			return createIssue(
				'error',
				'cdn-display-missing',
				relativeSource,
				`${label}引用的 CDN 资源没有 WebP 展示图：${getCdnAssetKey(reference)}`,
				line,
			);
		}

		return undefined;
	}

	if (/^https:\/\//i.test(reference)) {
		return allowExternalHttps
			? undefined
			: createIssue(
				'error',
				'resource-image-external',
				relativeSource,
				`${label}必须使用项目内的资源图片：${reference}`,
				line,
			);
	}

	if (isExternalReference(reference)) {
		return createIssue(
			'error',
			'resource-image-external',
			relativeSource,
			`${label}不是受支持的本地资源路径：${reference}`,
			line,
		);
	}

	return createIssue(
		'error',
		'resource-image-cdn-required',
		relativeSource,
		`${label}必须使用 CDN 清单中的 asset: 引用：${reference}`,
		line,
	);
}

export function validateLocalPath(
	reference: string,
	sourceFile: string,
	rootDir: string,
	label = '本地路径',
	line?: number,
): ValidationIssue | undefined {
	if (isExternalReference(reference)) {
		return undefined;
	}

	const normalizedReference = safeDecodeUri(stripQueryAndHash(reference));
	let absolutePath: string;

	if (normalizedReference.startsWith('/')) {
		absolutePath = path.join(rootDir, 'public', normalizedReference.slice(1));
	} else if (/^(src|public)[\\/]/.test(normalizedReference)) {
		absolutePath = path.join(rootDir, normalizedReference);
	} else {
		absolutePath = path.resolve(path.dirname(sourceFile), normalizedReference);
	}

	const relativeToRoot = path.relative(rootDir, absolutePath);
	const relativeSource = toRelativePath(rootDir, sourceFile);

	if (relativeToRoot.startsWith('..') || path.isAbsolute(relativeToRoot)) {
		return createIssue(
			'error',
			'local-path-outside-project',
			relativeSource,
			`${label}超出项目目录：${reference}`,
			line,
		);
	}

	const localPathStatus = inspectLocalPath(rootDir, absolutePath);

	if (localPathStatus === 'missing') {
		return createIssue(
			'error',
			'local-path-missing',
			relativeSource,
			`${label}不存在：${reference}`,
			line,
		);
	}

	if (localPathStatus === 'case-mismatch') {
		return createIssue(
			'error',
			'local-path-case',
			relativeSource,
			`${label}大小写与磁盘不一致：${reference}`,
			line,
		);
	}

	return undefined;
}

export function runContentValidation(rootDir: string, options: { featuredImages?: readonly string[] } = {}): ContentValidationResult {
	const documents = loadContentDocuments(rootDir);
	const issues = [
		...validateContentDiscovery(rootDir),
		...documents.flatMap((document) => document.parseIssues),
		...validatePostDocuments(documents, rootDir),
		...validatePostLinks(documents),
		...validateResourceDocuments(documents, rootDir),
		...validateEbookDocuments(documents, readClassificationRegistry(rootDir, documents.some(document => document.kind === 'ebook'))),
		...validateGallerySelection(documents, options.featuredImages ?? []),
	].sort(compareIssues);

	return {
		documents,
		issues,
		errorCount: issues.filter((issue) => issue.severity === 'error').length,
		warningCount: issues.filter((issue) => issue.severity === 'warning').length,
	};
}

function readClassificationRegistry(rootDir: string, required: boolean): LibraryClassificationRegistry | undefined {
	const file = path.join(rootDir, 'data/library/clc-mappings.json');
	if (fs.existsSync(file)) return parseLibraryClassificationRegistry(JSON.parse(fs.readFileSync(file, 'utf8')));
	if (required) throw new Error('书室存在书目但缺少 data/library/clc-mappings.json，停止构建。');
	return undefined;
}

export function validateEbookDocuments(documents: ContentDocument[], registry?: LibraryClassificationRegistry): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	const ids = new Set<string>();
	for (const document of documents.filter(item => item.kind === 'ebook' && !item.parseIssues.length)) {
		const result = ebookSchema.safeParse(document.frontmatter);
		if (!result.success) {
			for (const error of result.error.issues) issues.push(createIssue('error', 'ebook-invalid', document.relativePath, `${error.path.join('.')}: ${error.message}`));
			continue;
		}
		if (ids.has(result.data.id)) issues.push(createIssue('error', 'ebook-id-duplicate', document.relativePath, `重复书目 id：${result.data.id}`));
		ids.add(result.data.id);
		if (registry) {
			const message = ebookClassificationIssue(result.data, registry);
			if (message) issues.push(createIssue('error', 'ebook-classification', document.relativePath, message));
		}
		for (const audit of auditEbookMetadata(result.data)) {
			if (audit.severity === 'error') {
				issues.push(createIssue('error', audit.code, document.relativePath, audit.message));
			}
		}
	}
	return issues;
}

export function validateGallerySelection(documents: ContentDocument[], featuredImages: readonly string[]): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	const seen = new Set<string>();
	for (const image of featuredImages) {
		const matches = documents.filter(document => document.kind === 'resource'
			&& !document.parseIssues.length && document.frontmatter.image === image);
		if (seen.has(image) || matches.length !== 1 || matches[0]?.frontmatter.type !== 'image'
			|| matches[0]?.frontmatter.draft === true || matches[0]?.frontmatter.status === 'draft'
			|| !image.startsWith('asset:') || /^asset:(characters|avatars|blog_imgs)\//i.test(image)) {
			issues.push(createIssue('error', 'gallery-featured-invalid', 'src/config/content/resourceGallery.ts',
				`额外收录 ${image} 必须唯一对应一个可公开的 Image 资源条目，且不能重复或属于受保护素材。`));
		}
		seen.add(image);
	}
	return issues;
}

export function validatePostLinks(documents: ContentDocument[]): ValidationIssue[] {
	const posts = documents.filter(document => document.kind === 'post' && !document.parseIssues.length);
	let index;
	try {
		index = createPostLinkIndex(posts.map(document => ({
			legacyHref: postHref(legacyPostId(document.relativePath.split('weiser-posts/').at(-1))),
			file: document.relativePath, data: document.frontmatter,
		})));
	} catch (error) {
		return [createIssue('error', 'post-link-index', 'src/content/weiser-posts', String(error))];
	}
	const processor = unified().use(remarkParse).use(remarkMath).use(remarkPostLinks, { index });
	const issues: ValidationIssue[] = [];
	for (const document of posts) {
		if (document.frontmatter.draft === true) continue;
		try { processor.runSync(processor.parse(document.body), { value: document.body }); }
		catch (error) {
			const failure = error as Error & { line?: number };
			issues.push(createIssue('error', 'wikilink-invalid', document.relativePath, failure.message,
				failure.line ? failure.line + document.bodyStartLine - 1 : undefined));
		}
	}
	return issues;
}

export function validateContentDiscovery(rootDir: string): ValidationIssue[] {
	const contentDirectories = [
		path.join(rootDir, 'src', 'content', 'weiser-posts'),
		path.join(rootDir, 'src', 'content', 'resources'),
		path.join(rootDir, 'src', 'content', 'ebooks'),
	];
	const issues: ValidationIssue[] = [];

	for (const directory of contentDirectories) {
		if (!fs.existsSync(directory)) {
			continue;
		}

		for (const filePath of findUnrecognizedContentFiles(directory)) {
			issues.push(
				createIssue(
					'error',
					'content-file-extension',
					toRelativePath(rootDir, filePath),
					'该文件位于内容目录中，但不会被 Astro 收录；请将文件扩展名改为 .md。',
				),
			);
		}
	}

	return issues;
}

export function formatValidationReport(result: ContentValidationResult): string {
	const lines = result.issues.map((issue) => {
		const location = issue.line ? `${issue.filePath}:${issue.line}` : issue.filePath;
		return `[${issue.severity === 'error' ? '错误' : '警告'}] ${location} ${issue.message}`;
	});

	lines.push(
		`内容检查完成：${result.documents.length} 个文档，${result.errorCount} 个错误，${result.warningCount} 个警告。`,
	);

	return `${lines.join('\n')}\n`;
}

function validateDates(document: ContentDocument): ValidationIssue[] {
	const publishedAt = readDate(document.frontmatter.publishedAt);
	const updatedAt = readDate(document.frontmatter.updatedAt);
	const issues: ValidationIssue[] = [];

	if (document.frontmatter.publishedAt !== undefined && publishedAt === undefined) {
		issues.push(
			createIssue('error', 'published-date-invalid', document.relativePath, 'publishedAt 不是有效日期。'),
		);
	}

	if (document.frontmatter.updatedAt !== undefined && updatedAt === undefined) {
		issues.push(
			createIssue('error', 'updated-date-invalid', document.relativePath, 'updatedAt 不是有效日期。'),
		);
	}

	if (publishedAt !== undefined && updatedAt !== undefined && updatedAt < publishedAt) {
		issues.push(
			createIssue(
				'error',
				'updated-before-published',
				document.relativePath,
				'updatedAt 不能早于 publishedAt。',
			),
		);
	}

	return issues;
}

function findMarkdownFiles(directory: string): string[] {
	const files: string[] = [];

	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		const absolutePath = path.join(directory, entry.name);

		if (entry.isDirectory()) {
			files.push(...findMarkdownFiles(absolutePath));
		} else if (entry.isFile() && entry.name.toLocaleLowerCase('en-US').endsWith('.md')) {
			files.push(absolutePath);
		}
	}

	return files;
}

function findUnrecognizedContentFiles(directory: string): string[] {
	const files: string[] = [];

	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		const absolutePath = path.join(directory, entry.name);

		if (entry.isDirectory()) {
			files.push(...findUnrecognizedContentFiles(absolutePath));
			continue;
		}

		if (!entry.isFile()) {
			continue;
		}

		const rawExtension = path.extname(entry.name);
		const extension = rawExtension.toLocaleLowerCase('en-US');
		if (extension === '' || extension === '.markdown' || extension === '.mdx' || (extension === '.md' && rawExtension !== '.md')) {
			files.push(absolutePath);
		}
	}

	return files;
}

function inspectLocalPath(rootDir: string, absolutePath: string): LocalPathStatus {
	const relativePath = path.relative(rootDir, absolutePath);
	let currentPath = rootDir;
	let hasCaseMismatch = false;

	for (const segment of relativePath.split(path.sep).filter(Boolean)) {
		let entries: string[];

		try {
			entries = fs.readdirSync(currentPath);
		} catch (error) {
			if (isMissingPathError(error)) {
				return 'missing';
			}

			throw error;
		}

		const exactEntry = entries.find((entry) => entry === segment);

		if (exactEntry) {
			currentPath = path.join(currentPath, exactEntry);
			continue;
		}

		const normalizedSegment = segment.toLocaleLowerCase('en-US');
		const caseInsensitiveEntry = entries.find(
			(entry) => entry.toLocaleLowerCase('en-US') === normalizedSegment,
		);

		if (!caseInsensitiveEntry) {
			return 'missing';
		}

		hasCaseMismatch = true;
		currentPath = path.join(currentPath, caseInsensitiveEntry);
	}

	if (!fs.statSync(currentPath).isFile()) return 'missing';
	return hasCaseMismatch ? 'case-mismatch' : 'exact';
}

function isMissingPathError(error: unknown): boolean {
	if (!(error instanceof Error) || !('code' in error)) {
		return false;
	}

	const errorCode = (error as NodeJS.ErrnoException).code;
	return errorCode === 'ENOENT' || errorCode === 'ENOTDIR';
}

function isExternalReference(reference: string): boolean {
	return /^(https?:|mailto:|data:|#|\/\/)/i.test(reference);
}

function stripQueryAndHash(reference: string): string {
	return reference.split(/[?#]/, 1)[0] ?? reference;
}

function safeDecodeUri(reference: string): string {
	try {
		return decodeURIComponent(reference);
	} catch {
		return reference;
	}
}

function readString(value: unknown): string | undefined {
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function readNumber(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return value;
	}

	if (typeof value === 'string' && value.trim()) {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : undefined;
	}

	return undefined;
}

function readDate(value: unknown): number | undefined {
	return parseContentDate(value)?.getTime();
}

function isPlaceholderDescription(value: string | undefined): boolean {
	if (!value) {
		return true;
	}

	return /^(待补充|todo\b|tbd\b)/i.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getLineNumber(document: ContentDocument, bodyIndex: number): number {
	return document.bodyStartLine + document.body.slice(0, bodyIndex).split('\n').length - 1;
}

function createIssue(
	severity: ValidationSeverity,
	code: string,
	filePath: string,
	message: string,
	line?: number,
): ValidationIssue {
	return {
		severity,
		code,
		filePath,
		message,
		...(line !== undefined ? { line } : {}),
	};
}

function compareIssues(current: ValidationIssue, next: ValidationIssue): number {
	if (current.severity !== next.severity) {
		return current.severity === 'error' ? -1 : 1;
	}

	if (current.filePath !== next.filePath) {
		return current.filePath.localeCompare(next.filePath);
	}

	return (current.line ?? 0) - (next.line ?? 0);
}

function toRelativePath(rootDir: string, filePath: string): string {
	return path.relative(rootDir, filePath).replace(/\\/g, '/');
}
