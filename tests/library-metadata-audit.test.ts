import assert from 'node:assert/strict';
import test from 'node:test';
import { auditEbookMetadata } from '../src/lib/ebooks/metadataAudit';

test('auditEbookMetadata 拦截占位作者、文件名水印、营销腰封与异常出版社', () => {
	const placeholder = auditEbookMetadata({ id: 'WEISER1', title: '刘擎', authors: ['Administrator'] });
	assert.ok(placeholder.some((issue) => issue.severity === 'error' && issue.code === 'ebook-author-placeholder'));

	const watermark = auditEbookMetadata({
		id: 'WEISER2',
		title: '哲学书简 (伏尔泰 ePUBw.COM)',
		authors: ['伏尔泰 ePUBw.COM'],
	});
	assert.ok(watermark.some((issue) => issue.severity === 'error' && issue.code === 'ebook-author-watermark'));
	assert.ok(watermark.some((issue) => issue.severity === 'error' && issue.code === 'ebook-title-watermark'));

	const marketing = auditEbookMetadata({
		id: 'WEISER3',
		title: '卡拉马佐夫兄弟【上海译文出品！豆瓣评分9.7！】',
		authors: ['译文名著典藏'],
		publisher: 'cj5_4528',
	});
	assert.ok(marketing.some((issue) => issue.severity === 'error' && issue.code === 'ebook-title-marketing'));
	assert.ok(marketing.some((issue) => issue.severity === 'error' && issue.code === 'ebook-author-series-promo'));
	assert.ok(marketing.some((issue) => issue.severity === 'error' && issue.code === 'ebook-publisher-corrupt'));
});

test('auditEbookMetadata 放行干净书目与带合法感叹号的书名，并跳过草稿与受保护占位', () => {
	assert.deepEqual(
		auditEbookMetadata({ id: 'WEISER4', title: '超时空辉夜姬！', authors: ['桐山なると'] }),
		[],
	);
	assert.deepEqual(
		auditEbookMetadata({ id: 'WEISER5', title: '情节！情节！通过人物、悬念与冲突赋予故事生命力', authors: ['诺亚·卢克曼'] }),
		[],
	);
	assert.deepEqual(
		auditEbookMetadata({ id: 'WEISER6', title: '受保护书籍', authors: [], privateStub: true, access: 'protected' }),
		[],
	);
});
