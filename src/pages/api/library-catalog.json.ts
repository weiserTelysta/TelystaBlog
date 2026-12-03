import type { APIRoute } from 'astro';
import { getLibraryCatalogData } from '@site/editorial/data/loaders/library';

export const GET: APIRoute = () => {
	const data = getLibraryCatalogData();
	const compactBooks = data.books.map((b) => ({
		id: b.id,
		t: b.title,
		a: b.authors,
		d: b.description,
		p: b.publisher || '',
		l: b.language || '',
		cl: b.clcLetter,
		cn: b.clcClassName,
		cc: b.clcCode,
		cs: b.clcName,
		ac: b.access,
		cv: b.cover || '',
		cw: b.coverWidth,
		ch: b.coverHeight,
		fm: b.formats,
		fl: b.files,
	}));
	return new Response(
		JSON.stringify({
			totalBooks: data.totalBooks,
			publicBooks: data.publicBooks,
			protectedBooks: data.protectedBooks,
			formatCounts: data.formatCounts,
			classes: data.classes,
			books: compactBooks,
		}),
		{
			headers: { 'Content-Type': 'application/json; charset=utf-8' },
		},
	);
};
