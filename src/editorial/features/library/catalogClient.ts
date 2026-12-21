import { readPublicLibraryBooks, type CompactLibraryBook } from '../../../../shared/contracts/libraryCatalog';

export function createCatalogClient(endpoint: string, signal?: AbortSignal) {
	let pending: Promise<CompactLibraryBook[]> | undefined;

	return function loadBooks() {
		pending ??= fetch(endpoint, { signal })
			.then(async (response) => {
				if (!response.ok) throw new Error('Library catalog request failed (' + response.status + ')');
				return readPublicLibraryBooks(await response.json());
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
	{ category, booklist, query, format }: { format?: string; category: string; booklist: string; query: string },
) {
	const term = query.trim().toLowerCase();
	return books.filter((book) => {
		if (format && !book.fm.some(f => f.toUpperCase() === format)) return false;
		if (booklist && book.cc !== booklist) return false;
		if (!booklist && category !== 'ALL' && book.cl !== category) return false;
		if (!term) return true;
		return [book.t, book.a.join(' '), book.p, book.fm.join(" "), book.cc, book.cs].join(' ').toLowerCase().includes(term);
	});
}
