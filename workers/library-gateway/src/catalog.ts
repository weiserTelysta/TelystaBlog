import bundledCatalog from './catalog.generated.json';

type Book = {
  id: string; title: string; authors: string[]; access: 'public' | 'protected';
  href: string; cover?: string; files: { href: string; format: string; bytes?: number }[];
  [key: string]: unknown;
};
type Catalog = {
  key: string;
  books: readonly Book[];
  assets: ReadonlyMap<string, boolean>;
};

let catalogCache: Catalog | undefined;
function assetKey(href: string) {
  const url = new URL(href);
  if (url.origin !== 'https://library-files.telysta.com') throw new Error('Unexpected asset origin');
  const key = decodeURIComponent(url.pathname.slice(1));
  if (!/^(books|covers)\//.test(key) || key.includes('\\') || key.split('/').includes('..')) throw new Error('Unexpected asset key');
  return key;
}
export function readCatalog(key: string): Catalog {
  if (catalogCache?.key === key) return catalogCache;
  const books = bundledCatalog as Book[];
  if (!Array.isArray(books) || books.length > 10000) throw new Error('Invalid catalog');
  const assets = new Map<string, boolean>();
  for (const book of books) {
    if (!['public', 'protected'].includes(book.access) || !Array.isArray(book.files)) throw new Error('Invalid access policy');
    for (const file of book.files) {
      const key = assetKey(file.href), restricted = book.access === 'protected';
      // A shared object must remain protected if any record requires protection.
      assets.set(key, (assets.get(key) ?? false) || restricted);
    }
    if (book.cover) {
      const key = assetKey(book.cover);
      // A cover already used by a public book is a public image.
      assets.set(key, (assets.get(key) ?? true) && book.access === 'protected');
    }
  }
  catalogCache = { key, books, assets };
  return catalogCache;
}
