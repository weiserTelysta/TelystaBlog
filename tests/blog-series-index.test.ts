import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { BLOG_CATEGORIES } from '../src/config/content/blogCategories';
import { BLOG_SERIES } from '../src/config/content/blogSeries';
import { getPublishedEssays } from '../src/editorial/data/loaders/essays';
import { getPublishedSeries, getSeriesPages } from '../src/editorial/data/loaders/series';

test('Blog 入口提供系列总索引，所有已配置系列都有稳定路径', async () => {
	const navigation = await readFile(new URL('../src/components/blog/BlogNavigationPage.astro', import.meta.url), 'utf8');
	const configured = getSeriesPages().map(({ series }) => series.id);
	assert.match(navigation, /BlogSeriesIndexLink/);
	assert.deepEqual(configured, BLOG_SERIES.map((series) => series.id));
});

test('系列目录只发布有文章的系列并保留配置的分类与文章关系', () => {
	const essays = getPublishedEssays();
	const expected = BLOG_SERIES.filter((series) => essays.some((entry) => entry.series === series.id));
	const published = getPublishedSeries();
	assert.deepEqual(published.map(({ id, category }) => ({ id, category })), expected.map(({ id, category }) => ({ id, category })));
	for (const series of published) {
		assert(BLOG_CATEGORIES.some(({ id }) => id === series.category));
		assert.deepEqual(new Set(series.posts.map(({ slug }) => slug)), new Set(essays.filter(({ series: id }) => id === series.id).map(({ slug }) => slug)));
	}
});
