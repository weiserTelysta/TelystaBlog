import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	buildArchiveVolumeSeoDescription,
	buildArchiveVolumeSeoTitle,
	buildArticleSeoDescription,
	buildArticleSeoTitle,
	buildBookSeoDescription,
	buildBookSeoTitle,
	buildCategorySeoDescription,
	buildCategorySeoTitle,
	buildSeriesSeoDescription,
	buildSeriesSeoTitle,
	buildShelfSeoDescription,
	buildShelfSeoTitle,
} from '../src/lib/seoMetadata';

const SUFFIX_LEN = ' · Telysta'.length;

test('ebook SEO titles and descriptions stay informative and within search-engine bounds', () => {
	const shortBook = {
		title: '岩石与矿物',
		authors: ['克里斯·佩伦特'],
		clcCode: 'P5',
		clcName: '地质学',
		description: '《岩石与矿物》；克里斯·佩伦特。地质学，PDF 格式。',
		files: [{ format: 'PDF' }],
	};
	const title = buildBookSeoTitle(shortBook);
	const desc = buildBookSeoDescription(shortBook);
	assert.ok(title.length + SUFFIX_LEN >= 28 && title.length + SUFFIX_LEN <= 66, title);
	assert.ok(title.includes('岩石与矿物') && title.includes('克里斯·佩伦特'), title);
	assert.ok(desc.length >= 75 && desc.length <= 155, desc);
	assert.ok(desc.includes('P5') && desc.includes('PDF'), desc);

	const longBook = {
		title: '一战、二战与二十世纪欧洲国际关系史料长编全集增订纪念版第一卷至第十卷合辑',
		authors: ['某某编委会'],
		clcCode: 'K5',
		clcName: '欧洲史',
		notes: '这是一段很长的书目背景简介，用来验证当原始笔记很长时不会超出搜索引擎推荐描述长度上限，并在自然标点处平滑截断保留完整语义与阅读体验，同时附带分类与电子书格式说明。',
		files: [{ format: 'EPUB' }, { format: 'PDF' }],
	};
	assert.ok(buildBookSeoTitle(longBook).length + SUFFIX_LEN <= 66);
	assert.ok(buildBookSeoDescription(longBook).length <= 155);
});

test('CLC shelf, article, category, series, and archive SEO helpers produce rich unique metadata', () => {
	const shelfTitle = buildShelfSeoTitle({
		category: 'A',
		label: '马克思主义、列宁主义、毛泽东思想、邓小平理论',
		total: 42,
		page: 1,
		sampleTitles: ['反杜林论', '资本论'],
	});
	const shelfDesc = buildShelfSeoDescription({
		category: 'A',
		label: '马克思主义',
		total: 42,
		page: 1,
		booklistCount: 5,
		sampleTitles: ['反杜林论', '资本论'],
	});
	assert.ok(shelfTitle.includes('42 册'), shelfTitle);
	assert.ok(shelfDesc.length >= 75 && shelfDesc.length <= 155, shelfDesc);
	assert.ok(shelfDesc.includes('《反杜林论》'), shelfDesc);

	const shortArticleTitle = buildArticleSeoTitle('周记', '随笔与思考');
	assert.ok(shortArticleTitle.length + SUFFIX_LEN >= 28 && shortArticleTitle.includes('周记'));
	const articleDesc = buildArticleSeoDescription('简短摘要。', { categorySubtitle: '随笔与思考' });
	assert.ok(articleDesc.length >= 75 && articleDesc.length <= 155, articleDesc);

	const catTitle = buildCategorySeoTitle('书籍与媒介', 8);
	const catDesc = buildCategorySeoDescription('书籍与媒介', '读书时的线索与摘记。', 8);
	assert.ok(catTitle.includes('书籍与媒介') && catTitle.length + SUFFIX_LEN >= 28);
	assert.ok(catDesc.length >= 75 && catDesc.length <= 155 && !catDesc.includes('分类手记与随笔目录'));

	const seriesTitle = buildSeriesSeoTitle('拜占庭文明史', 3);
	const seriesDesc = buildSeriesSeoDescription('拜占庭文明史', '梳理拜占庭文明及其延续。', '书籍与媒介', 3);
	assert.ok(seriesTitle.length + SUFFIX_LEN >= 28);
	assert.ok(seriesDesc.length >= 75 && seriesDesc.length <= 155);

	const volTitle = buildArchiveVolumeSeoTitle('第一卷', '元素法典');
	const volDesc = buildArchiveVolumeSeoDescription('第一卷', '基础词表与构图示例。', '元素法典');
	assert.ok(volTitle.length + SUFFIX_LEN >= 28);
	assert.ok(volDesc.length >= 75 && volDesc.length <= 155);
});
