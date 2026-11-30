import type { APIRoute } from 'astro';
import policy from '../../data/seo/crawler-policy.json';
import { getPublishedEbookEntries, toEbook } from '../lib/ebooks/ebooks';
import { ebookShelfHref, shelfBooklists, shelfCategories } from '../lib/ebooks/shelf';

export const GET: APIRoute = async ({ site }) => {
	if (!site) throw new Error('robots.txt requires Astro site configuration.');
	const books = (await getPublishedEbookEntries()).map(entry => toEbook(entry.data));
	const libraryPages = [
		'/ebooks/',
		...books.map(book => book.href),
		...shelfCategories(books).map(category => ebookShelfHref(1, category.code)),
		...shelfBooklists(books).map(list => ebookShelfHref(1, undefined, list.code)),
	];
	// Explicit public routes win over the shorter /ebooks/ disallow.
	const libraryRules = [...new Set(libraryPages)].sort().map(path => `Allow: ${path}$`);
	const rules = [
		'User-agent: *',
		`Content-Signal: ${policy.contentSignal}`,
		...policy.excludedPaths.map(path => `Disallow: ${path}`),
		...libraryRules,
		`Crawl-delay: ${policy.crawlDelaySeconds}`, '',
		`Sitemap: ${new URL('/sitemap.xml', site).href}`, '',
	];
	return new Response(rules.join('\n'), {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
};
