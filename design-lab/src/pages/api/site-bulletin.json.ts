import type { APIRoute } from 'astro';
import { previewBulletins } from '../../data/fixtures';

export const GET: APIRoute = () => new Response(JSON.stringify({
	version: 1, source: 'design-lab-fixtures', updatedAt: previewBulletins[0].date, items: previewBulletins,
}), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
