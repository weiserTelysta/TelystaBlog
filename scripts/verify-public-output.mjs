import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

const output = path.resolve(process.argv[2] ?? 'dist');
const baseline = process.argv[3] && path.resolve(process.argv[3]);
const report = process.argv[4];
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
			['description', /<meta name="description" content="([^"]+)"/i],
			['ogTitle', /<meta property="og:title" content="([^"]+)"/i],
			['ogDescription', /<meta property="og:description" content="([^"]+)"/i],
			['ogImage', /<meta property="og:image" content="([^"]+)"/i],
		].map(([name, pattern]) => [name, html.match(pattern)?.[1]]),
	);
}

async function verify(directory) {
	const fileNames = new Set(await files(directory));
	const html = [...fileNames].filter((file) => file.endsWith('.html'));
	const metadata = {};
	const missing = new Set();
	let references = 0;
	function verifyReference(value, file) {
		const href = resolveHref(value, file);
		if (!href || workerRoute.test(href)) return;
		references++;
		if (!exists(href, fileNames)) missing.add(file + ' → ' + href);
	}
	for (const file of html) {
		const source = await readFile(path.join(directory, file), 'utf8');
		metadata[file] = readMeta(source);
		assert.doesNotMatch(source, /\bdata-lab-dock(?:[ ="<>])|\bdata-dock-show(?:[ ="<>])/i, file);
		for (const match of source.matchAll(/<(?:a|img|link|script|source)\b[^>]*?\s(?:href|src)="([^"]+)"/gi)) {
			const value = match[1];
			if (!value.startsWith('/') && !value.startsWith(publicOrigin + '/')) continue;
			verifyReference(value, file);
		}
		for (const [, sourceSet] of source.matchAll(/<(?:img|source)\b[^>]*?\ssrcset="([^"]+)"/gi)) {
			for (const entry of sourceSet.split(/,\s+(?=\/)/)) {
				const value = entry.trim().split(/\s+/)[0];
				if (value.startsWith('/')) verifyReference(value, file);
			}
		}
	}
	for (const file of fileNames) {
		if (!/\.(css|m?js)$/.test(file)) continue;
		const source = await readFile(path.join(directory, file), 'utf8');
		const urls = file.endsWith('.css')
			? Array.from(source.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)|@import\s+["']([^"']+)["']/g),
				(match) => match[1] ?? match[2] ?? match[3] ?? match[4])
			: ts.preProcessFile(source, true, true).importedFiles.map(({ fileName }) => fileName);
		for (const url of urls) {
			if (url.startsWith('/') || url.startsWith('.') || (file.endsWith('.css') && !/^(?:[a-z][a-z\d+.-]*:|#)/i.test(url))) {
				verifyReference(url, file);
			}
		}
	}
	assert.equal(missing.size, 0, [...missing].sort().slice(0, 20).join('\n'));
	for (const file of ['index.html', 'prologue/index.html', 'about/index.html', 'essays/index.html', 'gallery/index.html', 'library/index.html', 'resources/index.html', 'links/index.html', 'series/index.html']) {
		assert.equal(metadata[file]?.canonical, publicOrigin + '/' + file.replace(/index\.html$/, ''), file);
		assert.doesNotMatch(metadata[file].robots ?? '', /noindex/i, file);
	}
	for (const file of ['system/index.html', 'patterns/index.html', 'library/read/index.html']) {
		assert(!fileNames.has(file), 'Experiment published at ' + file);
	}
	assert(!html.some((file) => file.startsWith('essays/') && file !== 'essays/index.html'), 'Experiment essay permalinks published');

	const sitemap = await readFile(path.join(directory, 'sitemap.xml'), 'utf8');
	const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
	const sitemapUrlSet = new Set(sitemapUrls);
	assert.equal(sitemapUrlSet.size, sitemapUrls.length, 'Duplicate sitemap URLs');
	for (const entry of ['/prologue/', '/library/', '/links/']) {
		assert(sitemapUrlSet.has(publicOrigin + entry), 'Missing public section in sitemap: ' + entry);
	}
	const librarySitemapPaths = new Set();
	for (const url of sitemapUrls) {
		const href = resolveHref(url, '/');
		assert(href?.endsWith('/'), 'Sitemap URL must point to a canonical HTML route: ' + url);
		const page = metadata[href.slice(1) + 'index.html'];
		assert(page, 'Sitemap points to missing HTML: ' + url);
		assert.equal(page.canonical, url, 'Sitemap and canonical URL disagree: ' + url);
		assert(!page.refresh, 'Sitemap points to a redirect: ' + url);
		assert.doesNotMatch(page.robots ?? '', /noindex/i, 'Sitemap points to a noindex page: ' + url);
		if (href.startsWith('/ebooks/')) librarySitemapPaths.add(href);
	}
	const robots = await readFile(path.join(directory, 'robots.txt'), 'utf8');
	assert(robots.split(/\r?\n/).includes('Sitemap: ' + publicOrigin + '/sitemap.xml'), 'Missing sitemap directive');
	const disallowedPrefixes = [...robots.matchAll(/^Disallow:\s*(\S+)$/gm)].map((match) => match[1]);
	for (const href of librarySitemapPaths) {
		assert(!disallowedPrefixes.some((prefix) => href.startsWith(prefix)), 'Sitemap book, category or booklist is blocked by robots.txt: ' + href);
	}
	const library = JSON.parse(await readFile(path.join(directory, 'api/library-catalog.json'), 'utf8'));
	assert.equal(library.books.length, library.publicBooks);
	assert.equal(library.protectedBooks + library.publicBooks, library.totalBooks);
	assert.equal(new Set(library.books.map((book) => book.id)).size, library.books.length);
	assert(library.books.every((book) => book.ac === 'public' && librarySitemapPaths.has('/ebooks/' + book.id + '/')), 'Missing public book in sitemap');

	return { metadata, fileNames, sitemapUrls, references };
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
	if (report) {
		const checksum = async (directory, file) => createHash('sha256')
			.update(await readFile(path.join(directory, file))).digest('hex');
		const resources = /\.(?:css|m?js|png|webp|jpe?g|svg|avif|gif|ico|woff2?|ttf|otf)$/i;
		const names = [...new Set([...actual.fileNames, ...reference.fileNames])].sort();
		const staticFiles = [];
		for (const file of names.filter((name) => resources.test(name))) {
			const before = reference.fileNames.has(file) ? await checksum(baseline, file) : null;
			const after = actual.fileNames.has(file) ? await checksum(output, file) : null;
			staticFiles.push({ file, before, after });
		}
		await writeFile(report, JSON.stringify({
			pages: Object.keys(actual.metadata),
			sitemapUrls: actual.sitemapUrls,
			stable,
			references: { before: reference.references, after: actual.references },
			staticFiles,
		}, null, 2) + '\n');
	}
	console.log('Matched ' + Object.keys(actual.metadata).length + ' HTML routes and metadata, and ' + stable.length + ' stable files against baseline.');
}
console.log('Verified ' + Object.keys(actual.metadata).length + ' HTML outputs and ' + actual.sitemapUrls.length + ' sitemap URLs.');
