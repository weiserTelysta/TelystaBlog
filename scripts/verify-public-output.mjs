import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const output = path.resolve(process.argv[2] ?? 'dist');
const baseline = process.argv[3] && path.resolve(process.argv[3]);
const publicOrigin = 'https://telysta.com';
const workerRoute = /^\/(?:telysta-)?console(?:\/|$)/;

async function files(directory) {
	return (await readdir(directory, { recursive: true, withFileTypes: true }))
		.filter((entry) => entry.isFile())
		.map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
		.sort();
}

function resolveHref(value, page) {
	const url = new URL(value.replaceAll('&amp;', '&'), new URL(page.startsWith('/') ? page : '/' + page, publicOrigin));
	return url.origin === publicOrigin ? decodeURI(url.pathname) : null;
}

function exists(href, fileNames) {
	if (href === '/404/' && fileNames.has('404.html')) return true;
	const name = href.replace(/^\//, '');
	return fileNames.has(name) || fileNames.has(name + (name && !name.endsWith('/') ? '/' : '') + 'index.html');
}

function readMeta(html) {
	return Object.fromEntries(
		[
			['canonical', /<link rel="canonical" href="([^"]+)"/i],
			['robots', /<meta name="robots" content="([^"]+)"/i],
			['refresh', /<meta http-equiv="refresh" content="([^"]+)"/i],
			['giscusTerm', /<script\b[^>]*\bsrc="https:\/\/giscus\.app\/client\.js"[^>]*\bdata-term="([^"]+)"/i],
			['post', /\bdata-telysta-post="([^"]+)"/],
			['source', /\bdata-post-source="([^"]+)"/],
			['revision', /\bdata-post-revision="([^"]+)"/],
			['title', /<title>([^<]*)<\/title>/i],
		].map(([name, pattern]) => [name, html.match(pattern)?.[1]]),
	);
}

async function verify(directory) {
	const fileNames = new Set(await files(directory));
	const html = [...fileNames].filter((file) => file.endsWith('.html'));
	const metadata = {};
	const missing = new Set();
	for (const file of html) {
		const source = await readFile(path.join(directory, file), 'utf8');
		metadata[file] = readMeta(source);
		assert.doesNotMatch(source, /\bdata-lab-dock(?:[ ="<>])|\bdata-dock-show(?:[ ="<>])/i, file);
		for (const match of source.matchAll(/<(?:a|img|link|script|source)\b[^>]*?\s(?:href|src)="([^"]+)"/gi)) {
			const value = match[1];
			if (!value.startsWith('/') && !value.startsWith(publicOrigin + '/')) continue;
			const href = resolveHref(value, file);
			if (href && !workerRoute.test(href) && !exists(href, fileNames)) missing.add(file + ' → ' + href);
		}
	}
	assert.equal(missing.size, 0, [...missing].sort().slice(0, 20).join('\n'));
	for (const file of ['index.html', 'about/index.html', 'essays/index.html', 'gallery/index.html', 'library/index.html', 'resources/index.html', 'series/index.html']) {
		assert.equal(metadata[file]?.canonical, publicOrigin + '/' + file.replace(/index\.html$/, ''), file);
		assert.doesNotMatch(metadata[file].robots ?? '', /noindex/i, file);
	}
	for (const file of ['system/index.html', 'patterns/index.html', 'library/read/index.html']) {
		assert(!fileNames.has(file), 'Experiment published at ' + file);
	}
	assert(!html.some((file) => file.startsWith('essays/') && file !== 'essays/index.html'), 'Experiment essay permalinks published');

	const sitemap = await readFile(path.join(directory, 'sitemap.xml'), 'utf8');
	const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
	assert(sitemapUrls.length > 0, 'Empty sitemap');
	for (const url of sitemapUrls) {
		const href = resolveHref(url, '/');
		assert(href && exists(href, fileNames), 'Sitemap points to missing URL ' + url);
	}
	const library = JSON.parse(await readFile(path.join(directory, 'api/library-catalog.json'), 'utf8'));
	assert.equal(library.books.length, library.publicBooks);
	assert.equal(library.protectedBooks + library.publicBooks, library.totalBooks);
	assert.equal(new Set(library.books.map((book) => book.id)).size, library.books.length);
	assert(library.books.every((book) => book.ac === 'public' && exists('/ebooks/' + book.id + '/', fileNames)));

	return { metadata, fileNames, sitemapUrls };
}

const actual = await verify(output);
if (baseline) {
	const reference = await verify(baseline);
	assert.deepEqual(actual.metadata, reference.metadata, 'Public HTML route inventory or metadata differs');
	assert.deepEqual(actual.sitemapUrls, reference.sitemapUrls, 'Sitemap routes differ');
	const stable = [...reference.fileNames].filter((file) =>
		/^(?:api\/|.*search-index\.json$|rss\.xml$|robots\.txt$|sitemap\.xml$|brand\/|patterns\/|featured\/|favicons\/|fonts\/|CNAME$)/.test(file),
	);
	for (const file of stable) {
		const target = path.join(output, file);
		assert((await stat(target)).isFile(), 'Missing compatibility file ' + file);
		assert.deepEqual(await readFile(target), await readFile(path.join(baseline, file)), 'Changed compatibility file ' + file);
	}
	console.log('Matched ' + Object.keys(actual.metadata).length + ' HTML routes and metadata, and ' + stable.length + ' stable files against baseline.');
}
console.log('Verified ' + Object.keys(actual.metadata).length + ' HTML outputs and ' + actual.sitemapUrls.length + ' sitemap URLs.');
