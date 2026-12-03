import type { APIRoute } from 'astro';
import { previewCatalog } from '../../data/fixtures';
import { serializeLibraryCatalog } from '../../../../shared/contracts/libraryCatalog';

export const GET: APIRoute = () => new Response(JSON.stringify(serializeLibraryCatalog(previewCatalog)), {
	headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
