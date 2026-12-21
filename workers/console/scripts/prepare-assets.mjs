import { cp, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const output = new URL('../.assets/', import.meta.url);
const repository = new URL('../../../', import.meta.url);
const target = (path) => new URL(path, output);
const source = (path) => new URL(path, repository);

await mkdir(output, { recursive: true });
for (const legacy of ['app.css', 'chunks/', 'cinzel.woff2']) {
	await rm(target(legacy), { recursive: true, force: true });
}

const tokens = await Promise.all(['site-tokens.css', 'editorial-tokens.css', 'brand-lockup.css', 'camellia.css']
	.map((name) => readFile(source('shared/browser/' + name), 'utf8')));
await Promise.all([
	...['Compact-Reverse.svg','Emblem-Reverse.svg'].map(name => copyFile(source('public/brand/' + name), target(name))),
	writeFile(target('tokens.css'), tokens.join('\n')),
	copyFile(new URL('../public/index.html', import.meta.url), target('index.html')),
	copyFile(new URL('../public/style.css', import.meta.url), target('style.css')),
	copyFile(new URL('../node_modules/cropperjs/dist/cropper.min.css', import.meta.url), target('cropper.css')),
	copyFile(source('public/brand/telysta-silhouette-clean.png'), target('brand.png')),
	copyFile(source('public/brand/telysta-wordmark.woff2'), target('wordmark.woff2')),
	copyFile(source('public/fonts/OFL-MonteCarlo.txt'), target('OFL-MonteCarlo.txt')),
	copyFile(source('public/brand/favicon.svg'), target('flower.svg')),
	copyFile(source('public/apple-touch-icon.png'), target('icon.png')),
	copyFile(source('public/patterns/rococo-filigree.webp'), target('rococo-filigree.webp')),
	cp(source('src/assets/images/series/'), target('series-cover-previews/'), { recursive: true }),
	build({
		entryPoints: [fileURLToPath(new URL('../client/app.js', import.meta.url))],
		outdir: fileURLToPath(output),
		chunkNames: 'chunks/[name]-[hash]',
		bundle: true,
		splitting: true,
		format: 'esm',
		platform: 'browser',
		target: 'es2022',
		minify: true,
	}),
]);
