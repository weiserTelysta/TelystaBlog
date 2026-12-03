import type { APIRoute } from 'astro';
import { getMajorSiteBulletins } from '@site/editorial/data/loaders/bulletin';

export const GET: APIRoute = () => {
	const items = getMajorSiteBulletins(5);
	return new Response(
		JSON.stringify({
			version: 1,
			source: 'static-milestone-queue',
			updatedAt: items[0]?.date || '2026-11-22',
			items,
		}),
		{
			headers: {
				'Content-Type': 'application/json; charset=utf-8',
				'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
			},
		},
	);
};
