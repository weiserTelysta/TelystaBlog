import { readFile, writeFile } from 'node:fs/promises';
import submittedBooklists from '../data/seo/sitemap-booklists.json' with { type: 'json' };

const PUBLIC_ENTRY_POINTS = new Set(['/', '/prologue/', '/about/', '/blog/', '/essays/', '/library/', '/gallery/', '/resources/', '/series/', '/links/']);
const ARTICLE_PATH = /^\/blog\/WEISER[0-9a-f]{12}\/$/;
const BOOK_PATH = /^\/ebooks\/[A-Za-z0-9][A-Za-z0-9_-]{0,63}\/$/;
const CATEGORY_PATH = /^\/ebooks\/clc\/[A-Z]\/$/;
const BOOKLIST_PATH = /^\/ebooks\/booklists\/[^/]+\/$/;
const editorialBooklists = new Set(submittedBooklists);

/** @param {string} pathname @param {ReadonlySet<string>} [publicLibraryPaths] @param {ReadonlySet<string>} [booklists] */
export function isDiscoverablePath(pathname, publicLibraryPaths, booklists = editorialBooklists) {
 return PUBLIC_ENTRY_POINTS.has(pathname)
  || ARTICLE_PATH.test(pathname)
  || /^\/resources(?:\/[a-z0-9-]+){1,2}\/$/.test(pathname)
  || /^\/(?:blog\/category|series)\/[a-z0-9-]+\/$/.test(pathname)
  || (publicLibraryPaths?.has(pathname) === true
   && (BOOK_PATH.test(pathname) || CATEGORY_PATH.test(pathname) || booklists.has(pathname)));
}

/** @param {string} value */
const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
/** @param {string} site @param {string[]} paths @param {(pathname: string) => boolean} include @param {ReadonlyMap<string, string>} [lastModified] */
export function sitemapXml(site, paths, include = () => true, lastModified) {
 const urls = [...new Set(paths.map(path => new URL('/' + path.replace(/^\/+/, ''), site).href))].filter(url => include(new URL(url).pathname)).sort();
 const entries = urls.map(url => {
  const date = lastModified?.get(new URL(url).pathname);
  const lastmod = date ? `<lastmod>${escapeXml(date)}</lastmod>` : '';
  return `  <url><loc>${escapeXml(url)}</loc>${lastmod}</url>`;
 });
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries.join('\n') + '\n</urlset>\n';
}

/** @param {URL} dir @param {string[]} paths */
async function contentDates(dir, paths) {
 const dates = new Map();
 for (const path of paths) {
  const article = ARTICLE_PATH.test(path);
  if (!article && !BOOK_PATH.test(path)) continue;
  const html = await readFile(new URL(path.slice(1) + 'index.html', dir), 'utf8');
  const date = article
   ? html.match(/<meta property="article:modified_time" content="([^"]+)">/)?.[1]
  : html.match(/<article [^>]*data-book-lastmod="([^"]+)"/)?.[1];
  if (date) dates.set(path, date.replace(/T00:00:00\.000Z$/, ''));
 }
 return dates;
}

/** @param {(pathname: string, publicLibraryPaths: ReadonlySet<string>) => boolean} include @returns {import('astro').AstroIntegration} */
export default function singleSitemap(include) {
 /** @type {string | undefined} */
 let site;
 return { name: 'telysta-single-sitemap', hooks: {
  'astro:config:done': ({ config }) => { site = config.site; },
  'astro:build:done': async ({ dir, pages }) => {
   if (!site) throw new Error('A canonical site URL is required for sitemap.');
   const paths = pages.map(page => '/' + page.pathname.replace(/^\/+/, ''));
   const searchIndex = JSON.parse(await readFile(new URL('ebooks/search-index.json', dir), 'utf8'));
   // Derive public library routes directly from the generated public search index (which tracks getPublishedEbookEntries).
   const publicLibraryPaths = new Set();
   for (const book of searchIndex ?? []) {
    if (book.href) publicLibraryPaths.add(book.href);
    const letter = typeof book.clcCode === 'string' ? book.clcCode.match(/^[A-Z]/)?.[0] : undefined;
    if (letter) publicLibraryPaths.add(`/ebooks/clc/${letter}/`);
    if (typeof book.clcCode === 'string' && book.clcCode) publicLibraryPaths.add(`/ebooks/booklists/${book.clcCode}/`);
   }
   for (const booklist of editorialBooklists) {
    if (!BOOKLIST_PATH.test(booklist) || !publicLibraryPaths.has(booklist) || !paths.includes(booklist)) {
     throw new Error('Sitemap booklist must be a generated, public booklist: ' + booklist);
    }
   }
   const discoverable = path => include(path, publicLibraryPaths);
   const dates = await contentDates(dir, paths.filter(discoverable));
   await writeFile(new URL('sitemap.xml', dir), sitemapXml(site, paths, discoverable, dates));
  },
 } };
}
