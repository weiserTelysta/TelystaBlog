import { repositoryRoot } from '../repository';
import { BLOG_CATEGORIES, type BlogCategoryId } from '@site/config/content/blogCategories';
import type { BlogSeriesId } from '@site/config/content/blogSeries';
import { buildEditorialProse } from '@site/lib/blogExcerpt';
import { readPostLinkIndex } from '../../../../scripts/lib/post-link-index.mjs';
import { completePostMetadata } from '@site/lib/postMetadata';
import { parseContentDate } from '@site/lib/contentDate';
import type { EditorialEssay } from '../editorialContent';

const MONTHS_AP = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const catById = new Map(BLOG_CATEGORIES.map((c) => [c.id, c]));

let cachedEssays: EditorialEssay[] | null = null;

export function getPublishedEssays(): EditorialEssay[] {
	if (cachedEssays) return cachedEssays;

	const index = readPostLinkIndex(repositoryRoot);

	const items: EditorialEssay[] = [];

	for (const post of index.posts) {
		if (post.data.draft === true) continue;
		const { file, body, id: slug } = post;
		const fm = completePostMetadata(post.data, body, file);
		const title = String(fm.title);
		const dateObj = parseContentDate(fm.publishedAt);
		const updatedObj = parseContentDate(fm.updatedAt);
		if (!dateObj || !updatedObj) throw new Error(`${file}: invalid article date.`);
		const year = dateObj.getUTCFullYear();
		const monthIdx = dateObj.getUTCMonth();
		const day = dateObj.getUTCDate();
		const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
		const monthLabel = `${MONTHS_FULL[monthIdx]} ${year}`;
		const displayDate = `${MONTHS_AP[monthIdx]} ${day}, ${year}`;
		const shortDate = `${MONTHS_AP[monthIdx]} ${day}`;

		const category = (String(fm.category || 'notes') as BlogCategoryId);
		const catMeta = catById.get(category) ?? BLOG_CATEGORIES[0];
		const { excerpt, leadProse } = buildEditorialProse(body, String(fm.description || ''));

		items.push({
			slug,
			title,
			titleEn: fm.titleEn ? String(fm.titleEn) : undefined,
			description: String(fm.description || excerpt).trim(),
			excerpt,
			leadProse,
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
		});
	}

	items.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());
	cachedEssays = items;
	return items;
}

export function getLatestUpdatedEssay(): EditorialEssay {
	const essays = [...getPublishedEssays()].sort(
		(a, b) => b.updatedObj.getTime() - a.updatedObj.getTime() || b.dateObj.getTime() - a.dateObj.getTime(),
	);
	return essays[0];
}
