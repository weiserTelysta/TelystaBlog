import assert from 'node:assert/strict';
import test from 'node:test';
import { LIBRARY_PAGE_SIZE, readPublicLibraryBooks, serializeLibraryCatalog, type LibraryBook } from '../shared/contracts/libraryCatalog';

test('正式书室每页条数整除 5 / 4 / 2 / 1 列网格布局', () => {
	assert.equal(LIBRARY_PAGE_SIZE, 20);
	for (const cols of [5, 4, 2, 1]) {
		assert.equal(LIBRARY_PAGE_SIZE % cols, 0);
	}
});

test('公开书目投影在跨过数据源边界时拒绝写出受限书目地址', () => {
	const book: LibraryBook = {
		id: 'public-book', title: '公开书目', authors: [], description: '', clcLetter: 'K',
		clcClassName: '历史、地理', clcCode: 'K0', clcName: '史学理论', access: 'public',
		files: [{ format: 'EPUB', href: 'https://example.invalid/public.epub', bytes: 64 }], formats: ['EPUB'],
	};
	const response = serializeLibraryCatalog({
		totalBooks: 2, publicBooks: 1, protectedBooks: 1, formatCounts: { EPUB: 1 }, classes: [],
		books: [book, {
			...book, id: 'invite-only', access: 'protected',
			files: [{ format: 'EPUB', href: 'https://example.invalid/private.epub', bytes: 32 }],
		}],
	});
	assert.deepEqual(response.books.map(({ id, ac }) => [id, ac]), [['public-book', 'public']]);
	assert(!JSON.stringify(response).includes('private.epub'));
	assert.equal(response.protectedBooks, 1);
	assert.deepEqual(readPublicLibraryBooks(response), response.books);
	assert.throws(() => readPublicLibraryBooks({ books: [{ ...response.books[0], a: null }] }));
	assert.throws(() => readPublicLibraryBooks({ books: [{ ...response.books[0], ac: 'protected' }] }));
	assert.deepEqual(readPublicLibraryBooks({ books: [{
		...response.books[0], id: 'preview-book-1', fl: [{ format: 'EPUB', href: '/fixtures/preview-book.epub', bytes: 0 }],
	}] }).map(({ id }) => id), ['preview-book-1']);
});
