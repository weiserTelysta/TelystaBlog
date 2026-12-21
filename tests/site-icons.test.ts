import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const pngSize = (path: string) => {
	const data = fs.readFileSync(path);
	assert.equal(data.subarray(1, 4).toString('ascii'), 'PNG', path);
	return [data.readUInt32BE(16), data.readUInt32BE(20)];
};

test('标签页使用 Camellia III.10 素材图标集，旧地址指向同一套图标', () => {
	for (const size of [16, 32, 48, 64]) {
		assert.deepEqual(pngSize(`public/brand/Telysta-Camellia-${size}.png`), [size, size]);
	}
	const ico = fs.readFileSync('public/brand/favicon.ico');
	assert.deepEqual([...ico.subarray(0, 6)], [0, 0, 1, 0, 4, 0], 'favicon.ico should contain four images');
	assert.deepEqual([0, 1, 2, 3].map((index) => ico[6 + index * 16]), [16, 32, 48, 64]);
	assert.match(fs.readFileSync('public/brand/favicon.svg', 'utf8'), /Telysta · Camellia III · Micro/);
	assert.ok(fs.readFileSync('public/favicon-32x32.png').equals(fs.readFileSync('public/brand/Telysta-Camellia-32.png')));
	assert.ok(ico.equals(fs.readFileSync('public/favicon.ico')));
	for (const size of [32, 48]) {
		assert.ok(
			fs.readFileSync(`public/favicons/telysta-${size}.png`).equals(fs.readFileSync(`public/brand/Telysta-Camellia-${size}.png`)),
			`Legacy random-favicon path telysta-${size}.png must also serve the Camellia emblem`,
		);
	}
});

test('收藏页使用正式人物头像，标签页不再随机抽选旧角色图标', () => {
	assert.deepEqual(pngSize('public/brand/telysta-camellia-avatar.png'), [1024, 1024]);
	assert.deepEqual(pngSize('public/apple-touch-icon.png'), [180, 180]);
	assert.deepEqual(pngSize('public/favicon-192x192.png'), [192, 192]);

	const icons = fs.readFileSync('src/components/site/SiteIcons.astro', 'utf8');
	const home = fs.readFileSync('src/vespers/index.html', 'utf8');
	assert.match(icons, /href="\/brand\/favicon\.svg\?v=telysta-camellia-3-10"/);
	assert.match(icons, /href="\/brand\/Telysta-Camellia-32\.png\?v=telysta-camellia-3-10"/);
	assert.match(icons, /href="\/apple-touch-icon\.png\?v=telysta-camellia-3-10"/);
	assert.doesNotMatch(icons, /HOME_PROFILES|telysta:tab-avatar|\/favicons\/|<script/);
	assert.match(home, /href="\/brand\/favicon\.ico\?v=telysta-camellia-3-10"/);
	assert.match(home, /href="\/brand\/favicon\.svg\?v=telysta-camellia-3-10"/);
	assert.match(home, /href="\/brand\/Telysta-Camellia-32\.png\?v=telysta-camellia-3-10"/);
	assert.match(home, /rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png\?v=telysta-camellia-3-10"/);
	assert.doesNotMatch(home, /favicon\.png|data:image\/png/);
	for (const source of [icons, home]) {
		for (const match of source.matchAll(/href="(\/[^"?]+)(?:\?[^"]*)?"/g)) {
			if (!match[1].startsWith('/brand/') && match[1] !== '/apple-touch-icon.png') continue;
			assert.ok(fs.existsSync('public' + match[1]), `Missing icon asset: ${match[1]}`);
		}
	}
});
