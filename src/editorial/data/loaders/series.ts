import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BLOG_CATEGORIES } from '@site/config/content/blogCategories';
import { BLOG_SERIES } from '@site/config/content/blogSeries';
import type { EditorialSeries, EditorialSeriesCover } from '../editorialContent';
import { seriesDetailPages } from '../seriesRelations';
import { repositoryRoot } from '../repository';
import { getPublishedEssays } from './essays';

type CdnVariant = { path: string; width?: number; height?: number };
type CdnManifest = { origin: string; assets: Record<string, { display?: CdnVariant; cover?: CdnVariant }> };
let cachedSeries: EditorialSeries[] | undefined;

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

export function getEditorialSeries(): EditorialSeries[] {
	const essays = getPublishedEssays();
	if (cachedSeries) return cachedSeries;
	const cdn = JSON.parse(readFileSync(path.join(repositoryRoot, 'src/generated/cdn-assets.json'), 'utf8')) as CdnManifest;
	const catById = new Map(BLOG_CATEGORIES.map((c) => [c.id, c]));
	cachedSeries = BLOG_SERIES.map((series) => {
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
		const cover: EditorialSeriesCover | undefined =
			chosen && chosen.width && chosen.height
				? {
						src: cdn.origin.replace(/\/$/, '') + '/' + chosen.path.replace(/^\//, ''),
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
	return cachedSeries;
}

export function getPublishedSeries() {
	return getEditorialSeries().filter((series) => series.posts.length > 0);
}

export function getSeriesPages() {
	return seriesDetailPages(getEditorialSeries());
}
