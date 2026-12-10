import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDiscoverablePath, sitemapXml } from '../scripts/sitemap.mjs';
test('单一站点地图去重、转义URL，不包含被过滤的后台与受保护地址', () => {
 const output = sitemapXml('https://telysta.com', ['','blog/','blog/','console/','ebooks/private/','about/?q=a&b=c'], path => !['/console/','/ebooks/private/'].includes(path));
 assert.equal((output.match(/<url>/g)||[]).length,3);
 assert.ok(output.includes('https://telysta.com/blog/'));
 assert.ok(output.includes('&amp;b=c'));
 assert.ok(!output.includes('/console/') && !output.includes('/ebooks/private/'));
});

test('只从指定入口和文章路由生成站点地图', () => {
 for (const route of ['/', '/blog/', '/library/', '/links/', '/blog/WEISER012345abcdef/', '/series/my-journal/']) {
  assert.equal(isDiscoverablePath(route), true, route);
 }
 for (const route of ['/console/', '/library/invited/', '/links/preview/', '/link/', '/ebooks/WEISER012345abcdef/', '/ebooks/read/', '/ebooks/page/2/', '/ebooks/booklists/J238/', '/blog/reading/旧地址/', '/blog/search-index.json', '/rss.xml']) {
  assert.equal(isDiscoverablePath(route), false, route);
 }
});

test('已批准的书室页面加入 sitemap，并且只输出具有明确来源的 lastmod', () => {
 const article = '/blog/WEISER012345abcdef/';
 const book = '/ebooks/WEISER012345abcdef/';
 const withheld = '/ebooks/WEISER000000000000/';
 const approved = new Set(['/ebooks/', book, '/ebooks/clc/J/', '/ebooks/booklists/J238/']);
 const xml = sitemapXml('https://telysta.com', ['/ebooks/', article, book, withheld, '/ebooks/clc/J/', '/ebooks/booklists/J238/', '/ebooks/page/2/'],
  path => isDiscoverablePath(path, approved), new Map([[article, '2026-11-29']]));
 assert.match(xml, /WEISER012345abcdef\/<\/loc><lastmod>2026-11-29<\/lastmod>/);
 assert.equal((xml.match(/<lastmod>/g) || []).length, 1);
 assert.ok(!xml.includes('<loc>https://telysta.com/ebooks/</loc>'));
 assert.ok(xml.includes(book));
 assert.ok(xml.includes('/ebooks/clc/J/') && xml.includes('/ebooks/booklists/J238/'));
 assert.ok(!xml.includes(withheld) && !xml.includes('/ebooks/page/2/'));
});
