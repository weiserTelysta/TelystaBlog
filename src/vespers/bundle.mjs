import subsetFont from 'subset-font';
import sharp from 'sharp';
import { contours } from './contours.mjs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const file = (name) => resolve('src/vespers', name);
export async function renderVespers() {
	let html = await readFile(file('index.html'), 'utf8');
	for (const name of ['palettes.css', 'stage.css']) {
		const css = await readFile(file(name), 'utf8');
		html = html.replace('<link rel="stylesheet" href="' + name + '" />', () => '<style>' + css + '</style>');
	}
	for (const name of ['scenery.js', 'stage.js']) {
		const js = await readFile(file(name), 'utf8');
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
	// The source sheet is white artwork on black. Store luminance only as alpha
	// so dark edge pixels never form a box or bleed into the neighbouring tile.
	const { data, info } = await sharp(file('telysta.png'))
		.greyscale()
		.linear(255 / 246, -6)
		.raw()
		.toBuffer({ resolveWithObject: true });
	const mask = await sharp({ create: { width: info.width, height: info.height, channels: 3, background: '#fff' } })
		.joinChannel(data, { raw: { width: info.width, height: info.height, channels: 1 } })
		.webp({ lossless: true })
		.toBuffer();
	html = html.replace('silhouettes.webp', 'data:image/webp;base64,' + mask.toString('base64'));
	const { mask: light, paths, side, inset } = await contours(mask);
	html = html
		.replace('contours.webp', 'data:image/webp;base64,' + light.toString('base64'))
		.replace('/* hit-geometry */ null', () => JSON.stringify({ paths, side, inset }));
	if (!html.includes(paths[0]) || html.includes('contours.webp')) throw new Error('Missing contour data');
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
