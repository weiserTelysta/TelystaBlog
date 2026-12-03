import { BLOG_CATEGORIES } from '@site/config/content/blogCategories';
import { BLOG_SERIES } from '@site/config/content/blogSeries';
import type { EditorialEssay, EditorialSeries } from '@site/editorial/data/editorialContent';
import type { LabGalleryItem } from '@site/editorial/data/loaders/gallery';
import type { BulletinItem } from '@site/editorial/data/loaders/bulletin';
import type { LibraryBook, LibraryCatalogData } from '../../../shared/contracts/libraryCatalog';
import alice from '@site/assets/images/accordion/accordion_alice.webp';
import mirelle from '@site/assets/images/accordion/accordion_mirelle.webp';
import weiser from '@site/assets/images/accordion/accordion_weiser_artnouveau.webp';
import rhaelysa from '@site/assets/images/accordion/accordion_rhaelysa_01.webp';

const artwork = [weiser, alice, mirelle, rhaelysa];
const date = '2026-01-12';
const civilDate = new Date(date + 'T00:00:00Z');
const text = '这篇样稿记录整理手稿和归档插画的过程。它用于验证段落节奏、目录跳转和窄屏换行。';
const headings = [
	{ id: 'opening', level: 2 as const, text: '整理手稿' },
	{ id: 'reading', level: 2 as const, text: '阅读与记笔记' },
	{ id: 'closing', level: 2 as const, text: '存档方式' },
];

export interface PreviewEssay extends EditorialEssay {
	headings: typeof headings;
	html: string;
}

function essay(slug: string, title: string, category: EditorialEssay['category'], series?: EditorialEssay['series'], order?: number): PreviewEssay {
	const theme = BLOG_CATEGORIES.find((entry) => entry.id === category)!;
	return {
		slug, title, description: text, excerpt: text, leadProse: text,
		publishedAt: date, updatedAt: date, dateObj: civilDate, updatedObj: civilDate,
		year: 2026, monthKey: '2026-01', monthLabel: 'January 2026', displayDate: 'Jan. 12, 2026', shortDate: 'Jan. 12',
		category, categoryTitle: theme.title, categorySubtitle: theme.subtitle, series, seriesOrder: order, tags: ['手稿'],
		headings,
		html: headings.map(({ id, text: heading }) => '<h2 id="' + id + '">' + heading + '</h2>' + '<p>' + text + '</p>'.repeat(12)).join(''),
	};
}

export const previewSeries = BLOG_SERIES.map((series, index) => {
	const category = BLOG_CATEGORIES.find((entry) => entry.id === series.category)!;
	const { src, width, height } = artwork[index % artwork.length];
	return {
		...series, categoryTitle: category.title, categorySubtitle: category.subtitle,
		cover: { src, width, height },
		posts: [
			essay('preview-series-' + index + '-1', series.title + ' · 样章一', series.category, series.id, 1),
			essay('preview-series-' + index + '-2', series.title + ' · 样章二', series.category, series.id, 2),
		],
	};
}) satisfies EditorialSeries[];
export const previewEssays = [
	essay('preview-standalone', '手稿与插画归档札记', BLOG_CATEGORIES[0].id),
	...previewSeries.flatMap((series) => series.posts),
];

export const previewGallery: LabGalleryItem[] = Array.from({ length: 28 }, (_, index) => {
	const type = index % 3 === 0 ? 'image' : 'illustration';
	const plateCount = index === 1 ? 4 : 1;
	const plates = Array.from({ length: plateCount }, (_, plateIndex) => {
		const { src, width, height } = artwork[(index + plateIndex) % artwork.length];
		return { src, thumbSrc: src, originalHref: src, originalFormat: 'WebP', width, height, aspectRatio: width / height, alt: '画廊预览图' };
	});
	const cover = plates[0];
	const aspectRatio = cover.aspectRatio;
	return {
		id: 'preview-art-' + (index + 1), title: '画廊样图 ' + (index + 1), type,
		typeLabel: type === 'image' ? '图片' : '插画', group: 'preview', groupLabel: 'Design Lab', updatedAt: date,
		coverSrc: cover.src, width: cover.width, height: cover.height, aspectRatio,
		orientation: aspectRatio >= 1.2 ? 'landscape' : aspectRatio >= 0.84 ? 'square' : 'portrait',
		pixelArt: false, plates,
	};
});

export const previewBooks: LibraryBook[] = Array.from({ length: 30 }, (_, index) => {
	const art = artwork[index % artwork.length];
	return {
		id: 'preview-book-' + (index + 1),
		title: '藏书样本 ' + (index + 1) + ' · 手稿、器物与档案整理方法',
		authors: ['示例作者'], description: '用于验证书室筛选、翻页及详情抽屉的示例书目。',
		clcLetter: 'K', clcClassName: '历史、地理', clcCode: 'K' + index % 5, clcName: '史学样本 ' + index % 5,
		access: 'public', cover: art.src, coverWidth: art.width, coverHeight: art.height,
		files: [{ format: 'EPUB', href: '/fixtures/preview-book.epub', bytes: 0 }],
		formats: ['EPUB'],
	};
});

export const previewCatalog: LibraryCatalogData = {
	totalBooks: previewBooks.length,
	publicBooks: previewBooks.length,
	protectedBooks: 0,
	formatCounts: { EPUB: previewBooks.length },
	books: previewBooks,
	classes: [{
		letter: 'K', name: '历史、地理', count: previewBooks.length, publicCount: previewBooks.length, protectedCount: 0,
		covers: artwork.slice(0, 2).map(({ src }) => src), coverAssets: artwork.slice(0, 2),
		booklists: Array.from({ length: 5 }, (_, index) => ({
			code: 'K' + index, name: '史学样本 ' + index, letter: 'K', count: previewBooks.length / 5,
			covers: [artwork[index % 4].src], coverAssets: [artwork[index % 4]],
		})),
	}],
};

export const previewBulletins: BulletinItem[] = [
	{ id: 'preview-library', kind: 'library', title: '新增书目样本', href: '/library', date, shortDate: 'Jan. 12' },
	{ id: 'preview-gallery', kind: 'gallery', title: '新增画廊样图', href: '/gallery', date, shortDate: 'Jan. 12' },
	{ id: 'preview-essay', kind: 'essay', title: previewEssays[1].title, href: '/essays/' + previewEssays[1].slug, date, shortDate: 'Jan. 12' },
];
