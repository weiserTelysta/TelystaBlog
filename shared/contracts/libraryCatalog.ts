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

function isRecord(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isWebAsset(value: unknown): value is string {
	if (typeof value !== 'string' || !value || value.includes('\\')) return false;
	if (value.startsWith('/')) return !value.startsWith('//');
	try {
		return new URL(value).protocol === 'https:';
	} catch {
		return false;
	}
}

function isPositiveDimension(value: unknown) {
	return value === undefined || (typeof value === 'number' && Number.isSafeInteger(value) && value > 0);
}

function isBookFile(value: unknown): value is LibraryBookFile {
	return isRecord(value) && typeof value.format === 'string' && isWebAsset(value.href)
		&& typeof value.bytes === 'number' && Number.isSafeInteger(value.bytes) && value.bytes >= 0;
}

const textFields = ['t', 'd', 'p', 'l', 'cl', 'cn', 'cc', 'cs', 'cv'] as const;
function isCompactBook(value: unknown, access: LibraryBook['access']): value is CompactLibraryBook {
	return isRecord(value) && typeof value.id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value.id)
		&& value.ac === access && textFields.every((field) => typeof value[field] === 'string')
		&& (value.cv === '' || isWebAsset(value.cv))
		&& isPositiveDimension(value.cw) && isPositiveDimension(value.ch)
		&& Array.isArray(value.a) && value.a.every((author) => typeof author === 'string')
		&& Array.isArray(value.fm) && value.fm.every((format) => typeof format === 'string')
		&& Array.isArray(value.fl) && value.fl.every(isBookFile);
}

export function readPublicLibraryBooks(response: unknown): CompactLibraryBook[] {
	if (!isRecord(response) || !Array.isArray(response.books) || !response.books.every((book) => isCompactBook(book, 'public'))) {
		throw new Error('Invalid public library catalogue');
	}
	return response.books;
}

export function readInvitedLibraryBooks(books: unknown): CompactLibraryBook[] {
	if (!Array.isArray(books) || !books.every((book) => isCompactBook(book, 'protected'))) {
		throw new Error('Invalid invited library catalogue');
	}
	return books;
}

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
