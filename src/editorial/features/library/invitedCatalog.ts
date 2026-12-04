import { readInvitedLibraryBooks, type CompactLibraryBook } from '../../../../shared/contracts/libraryCatalog';
import { checkLibrarySession, getLibraryCatalog, initLibraryAccess, isLibraryUnlocked } from '@site/lib/ebooks/libraryAccess';

let checked = false;

export async function refreshInvitedSession() {
	initLibraryAccess();
	await checkLibrarySession();
	checked = true;
}

export async function loadInvitedBooks(): Promise<CompactLibraryBook[] | null> {
	if (!checked) await refreshInvitedSession();
	if (!isLibraryUnlocked()) return null;
	const books = await getLibraryCatalog();
	if (!isLibraryUnlocked()) return null;
	return readInvitedLibraryBooks(books.filter((book) => book.access === 'protected').map((book) => ({
		id: book.id,
		t: book.title,
		a: book.authors,
		d: book.description || '',
		p: book.publisher || '',
		l: '',
		cl: book.clcCode?.[0] || '',
		cn: '',
		cc: book.clcCode || '',
		cs: book.clcName || '',
		ac: book.access,
		cv: book.cover || '',
		fm: book.files.map((file) => file.format),
		fl: book.files.map((file) => ({ ...file, bytes: file.bytes ?? 0 })),
	})));
}
