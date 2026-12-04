import assert from 'node:assert/strict';
import test from 'node:test';
import { getAllGalleryItems } from '../src/editorial/data/loaders/gallery';
import { isPublicIllustration } from '../src/lib/resources/resourceDisplayPolicy';

test('共享 CDN 中的 Character、头像、茶花文章配图以及草稿不进入插画页', () => {
	const illustration = { type: 'illustration', image: 'asset:Telysta/painting', status: 'available' };
	assert.equal(isPublicIllustration(illustration), true);
	for (const image of ['asset:characters/Telysta', 'asset:avatars/telysta', 'asset:blog_imgs/telysta_chidan']) {
		assert.equal(isPublicIllustration({ ...illustration, image }), false);
	}
	assert.equal(isPublicIllustration({ ...illustration, draft: true }), false);
	assert.equal(isPublicIllustration({ ...illustration, status: 'draft' }), false);
	assert.equal(isPublicIllustration({ ...illustration, type: 'image' }), false);
	for (const image of ['asset:archive/Minecraft_red', 'asset:archive/minecraft_yellow']) {
		assert.equal(isPublicIllustration({ ...illustration, type: 'image', image }), true);
		assert.equal(isPublicIllustration({ ...illustration, type: 'image', image, draft: true }), false);
	}
});

test('正式画廊保留组图、独立缩略图和可公开下载的图片', () => {
	const items = getAllGalleryItems();
	const group = items.find(({ id }) => id === 'telysta_freestyle');
	assert.ok(group);
	assert.ok(group.plates.length > 1);
	assert.notEqual(group.coverSrc, group.plates[0].src);
	for (const item of items) {
		for (const plate of item.plates) {
			assert.ok(plate.width > 0 && plate.height > 0, item.id);
			assert.ok(plate.alt, item.id);
			assert.match(plate.originalFormat, /^(PNG|JPEG|JPG|WEBP|AVIF|GIF)$/);
			assert.doesNotMatch(plate.originalHref, /\.psd(?:[?#]|$)/i);
		}
	}
});
