import type { APIRoute } from 'astro';
import { getLibraryCatalogData } from '@site/editorial/data/loaders/library';
import { serializeLibraryCatalog } from '../../../shared/contracts/libraryCatalog';

export const GET: APIRoute = () => new Response(
	JSON.stringify(serializeLibraryCatalog(getLibraryCatalogData())),
	{ headers: { 'Content-Type': 'application/json; charset=utf-8' } },
);
