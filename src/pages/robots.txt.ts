import type { APIRoute } from 'astro';
import policy from '../../data/seo/crawler-policy.json';

export const GET: APIRoute = async ({ site }) => {
	if (!site) throw new Error('robots.txt requires Astro site configuration.');
	const rules = [
		'User-agent: *',
		`Content-Signal: ${policy.contentSignal}`,
		...policy.excludedPaths.map(path => `Disallow: ${path}`),
		...(policy.crawlDelaySeconds > 0 ? [`Crawl-delay: ${policy.crawlDelaySeconds}`] : []),
		'',
		`Sitemap: ${new URL('/sitemap.xml', site).href}`,
		'',
	];
	return new Response(rules.join('\n'), {
		headers: { 'Content-Type': 'text/plain; charset=utf-8' },
	});
};
