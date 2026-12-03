export interface LibraryBookFile {
	format: string;
	href: string;
	bytes: number;
}

export interface LibraryBookCoverAsset {
	src: string;
	width?: number;
	height?: number;
}

export interface LibraryBook {
	id: string;
	title: string;
	authors: string[];
	description: string;
	publisher?: string;
	language?: string;
	clcLetter: string;
	clcClassName: string;
	clcCode: string;
	clcName: string;
	access: 'public' | 'protected';
	cover?: string;
	coverWidth?: number;
	coverHeight?: number;
	files: LibraryBookFile[];
	formats: string[];
}

export interface ClcBooklistSummary {
	code: string;
	name: string;
	letter: string;
	count: number;
	covers: string[];
	coverAssets: LibraryBookCoverAsset[];
}

export interface ClcClassSummary {
	letter: string;
	name: string;
	count: number;
	publicCount: number;
	protectedCount: number;
	covers: string[];
	coverAssets: LibraryBookCoverAsset[];
	booklists: ClcBooklistSummary[];
}

export interface LibraryCatalogData {
	totalBooks: number;
	publicBooks: number;
	protectedBooks: number;
	formatCounts: Record<string, number>;
	classes: ClcClassSummary[];
	books: LibraryBook[];
}

export const LIBRARY_PAGE_SIZE = 24;

export interface CompactLibraryBook {
	id: string;
	t: string;
	a: string[];
	d: string;
	p: string;
	l: string;
	cl: string;
	cn: string;
	cc: string;
	cs: string;
	ac: LibraryBook['access'];
	cv: string;
	cw?: number;
	ch?: number;
	fm: string[];
	fl: LibraryBookFile[];
}

export type LibraryCatalogResponse = Omit<LibraryCatalogData, 'books'> & {
	books: CompactLibraryBook[];
};

export function serializeLibraryCatalog(data: LibraryCatalogData): LibraryCatalogResponse {
	return {
		totalBooks: data.totalBooks,
		publicBooks: data.publicBooks,
		protectedBooks: data.protectedBooks,
		formatCounts: data.formatCounts,
		classes: data.classes,
		books: data.books.filter((book) => book.access === 'public').map((book) => ({
			id: book.id,
			t: book.title,
			a: book.authors,
			d: book.description,
			p: book.publisher || '',
			l: book.language || '',
			cl: book.clcLetter,
			cn: book.clcClassName,
			cc: book.clcCode,
			cs: book.clcName,
			ac: book.access,
			cv: book.cover || '',
			cw: book.coverWidth,
			ch: book.coverHeight,
			fm: book.formats,
			fl: book.files,
		})),
	};
}
