import type { BlogCategoryId } from '@site/config/content/blogCategories';
import type { BlogSeriesId } from '@site/config/content/blogSeries';

export interface EditorialEssay {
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
}

export interface EditorialSeriesCover {
	src: string;
	width: number;
	height: number;
}

export interface EditorialSeries {
	id: BlogSeriesId;
	category: BlogCategoryId;
	categoryTitle: string;
	categorySubtitle: string;
	title: string;
	titleEn: string;
	description: string;
	cover?: EditorialSeriesCover;
	posts: EditorialEssay[];
}
