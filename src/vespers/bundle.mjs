import subsetFont from 'subset-font';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const file = (name) => resolve('src/vespers', name);
export async function renderVespers(options = {}) {
	const showSilhouettes = options.showSilhouettes;
	if (typeof showSilhouettes !== 'boolean') {
		throw new Error('renderVespers requires the showSilhouettes boolean from SITE_VISIBILITY.');
	}
	let html = await readFile(file('index.html'), 'utf8');
	const headMeta = typeof options.headMeta === 'string' ? options.headMeta : '';
	html = html.replace('<!-- HEAD_META -->', () => headMeta);
	for (const name of ['palettes.css', 'stage.css']) {
		let css = await readFile(file(name), 'utf8');
		if (name === 'stage.css' && !showSilhouettes) {
			// Emergency hide: ship no silhouette mask or figure paint when disabled.
			css = css.replace(
				/\n\/\* @site-visibility:figure:start \*\/[\s\S]*?\/\* @site-visibility:figure:end \*\//,
				'',
			);
			if (css.includes('silhouettes.webp')) throw new Error('人物剪影已关闭，但样式仍引用剪影精灵表');
		}
		html = html.replace('<link rel="stylesheet" href="' + name + '" />', () => '<style>' + css + '</style>');
	}
	for (const name of ['scenery.js', 'stage.js']) {
		let js = await readFile(file(name), 'utf8');
		if (name === 'stage.js') {
			const token = '/* @site-visibility:homepageSilhouettes */ true';
			if (!js.includes(token)) throw new Error('stage.js 缺少首页剪影展示开关');
			js = js.replace(token, '/* @site-visibility:homepageSilhouettes */ ' + String(showSilhouettes));
		}
		html = html.replace('<script src="' + name + '"></script>', () => '<script>' + js + '</script>');
	}
	const face = '../../src/assets/fonts/Cinzel-VariableFont_wght.ttf';
	const glyphs = await subsetFont(
		await readFile(file(face)),
		'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz 0123456789/&.',
		{
			targetFormat: 'woff2',
			variationAxes: { wght: 400 },
			preserveNameIds: [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17],
		},
	);
	html = html.replace(face, 'data:font/woff2;base64,' + glyphs.toString('base64'));
	for (const [name, mime] of [
		['fonts/cormorantgaramond.woff2', 'font/woff2'],
		['fonts/notoserifsc.woff2', 'font/woff2'],
		['../../public/brand/telysta-wordmark.woff2', 'font/woff2'],
	]) {
		const src = await readFile(file(name), 'base64');
		html = html.replaceAll(name, 'data:' + mime + ';base64,' + src);
	}
	const favicon = await readFile(file('../../public/favicon-32x32.png'), 'base64');
	html = html.replace('href="favicon.png"', 'href="data:image/png;base64,' + favicon + '"');
	if (showSilhouettes) {
		// The source sheet is white artwork on black. Store luminance only as alpha
		// so dark edge pixels never form a box or bleed into the neighbouring tile.
		const { data, info } = await sharp(file('muses.png'))
			.greyscale()
			.linear(255 / 222, -16)
			.raw()
			.toBuffer({ resolveWithObject: true });
		// Pack the unequal gutters of the new 3 × 2 sheet into square mask cells.
		// Source bounds are exclusive on the right and bottom. Allow a few pixels below each hem.
		if (info.width !== 1536 || info.height !== 1024) throw new Error('Unexpected muses atlas size');
		const frames = [
			[20, 26, 441, 496], [520, 41, 1000, 497], [1019, 16, 1507, 497],
			[97, 537, 462, 1001], [500, 549, 984, 988], [1072, 516, 1516, 1001],
		];
		const alpha = Buffer.alloc(data.length);
		frames.forEach(([left, top, right, bottom], i) => {
			const x = (i % 3) * 512 + Math.floor((512 - (right - left)) / 2);
			const y = Math.floor(i / 3) * 512 + 490 - (bottom - top);
			for (let row = 0; row < bottom - top; row++) {
				const start = (top + row) * info.width + left;
				data.copy(alpha, (y + row) * info.width + x, start, start + right - left);
			}
		});
		const mask = await sharp({ create: { width: info.width, height: info.height, channels: 3, background: '#fff' } })
			.joinChannel(alpha, { raw: { width: info.width, height: info.height, channels: 1 } })
			.webp({ quality: 80, alphaQuality: 70, effort: 6 })
			.toBuffer();
		html = html.replace('silhouettes.webp', 'data:image/webp;base64,' + mask.toString('base64'));
	}
	if (/<script src=|<link rel="stylesheet"|url\((?!["']?(?:data:|#))/.test(html)) {
		throw new Error('页面仍在引用外部资源');
	}
	for (const font of ['cinzel', 'cormorantgaramond', 'notoserifsc']) {
		const license = await readFile(file('fonts/' + font + '-license.txt'), 'utf8');
		html = html.replace(
			'</body>',
			() => '\n<script type="text/plain" data-license="' + font + '">\n' + license + '</script>\n</body>',
		);
	}
	return html;
}
