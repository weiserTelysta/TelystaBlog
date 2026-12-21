import assert from 'node:assert/strict';
import { test } from 'node:test';
import { articleImages, manifestPath, imageType } from '../shared/contracts/articleImages';

const id = 'WEISER000011112222';
const file = 'a'.repeat(64) + '.png';
const image = '![星图](/blog_imgs/' + id + '/' + file + ' "题记")';

test('配图只收录当前正文展示的 Markdown 图片，忽略示例代码与题头', () => {
	assert.deepEqual(articleImages(id, '---\ndescription: ' + image + '\n---\n\n~~~md\n' + image + '\n~~~\n'), []);
	assert.deepEqual(articleImages(id, '> ' + image + '\n\n' + image), [file]);
	assert.deepEqual(articleImages(id, '`' + image + '`'), []);
	assert.equal(manifestPath(id), 'data/blog-assets/attachments/' + id + '.json');
});

test('拒绝错误文章、未知文件类型与越界引用', () => {
	assert.throws(() => articleImages(id, image.replace(id, 'WEISER000011113333')));
	assert.throws(() => articleImages(id, image.replace(file, '../' + file)));
	assert.throws(() => articleImages(id, image.replace('.png', '.svg')));
	assert.throws(() => imageType(new TextEncoder().encode('<svg/>')));
});
