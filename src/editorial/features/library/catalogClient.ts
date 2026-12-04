import type { CompactLibraryBook, LibraryCatalogResponse } from '../../../../shared/contracts/libraryCatalog';

export function createCatalogClient(endpoint: string, signal?: AbortSignal) {
	let pending: Promise<CompactLibraryBook[]> | undefined;

	return function loadBooks() {
		pending ??= fetch(endpoint, { signal })
			.then(async (response) => {
				if (!response.ok) throw new Error('Library catalog request failed (' + response.status + ')');
				const catalog: LibraryCatalogResponse = await response.json();
				if (!Array.isArray(catalog.books)) throw new Error('Library catalog has no book list');
				return catalog.books;
			})
			.catch((error) => {
				pending = undefined;
				throw error;
			});
		return pending;
	};
}

export function filterBooks(
	books: CompactLibraryBook[],
	{ category, booklist, query }: { category: string; booklist: string; query: string },
) {
	const term = query.trim().toLowerCase();
	return books.filter((book) => {
		if (booklist && book.cc !== booklist) return false;
		if (!booklist && category !== 'ALL' && book.cl !== category) return false;
		if (!term) return true;
		return [book.t, book.a.join(' '), book.p, book.cc, book.cs].join(' ').toLowerCase().includes(term);
	});
}
