// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import remarkScore from './scripts/remark-score.mjs';
import remarkArticleTitle from './scripts/remark-article-title.mjs';
import rehypeCdnImages from './scripts/rehype-cdn-images.mjs';
import remarkPostLinks from './scripts/remark-post-links.mjs';

import react from '@astrojs/react';
import singleSitemap, { isDiscoverablePath } from './scripts/sitemap.mjs';
import { readPostLinkIndex } from './scripts/lib/post-link-index.mjs';
import { buildPostRedirects } from './src/lib/postLinks.mjs';
import { fileURLToPath } from 'node:url';
import webFonts, { editorialFontDirectory } from './scripts/web-fonts.mjs';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));

// GitHub Pages serves Astro's static HTML redirects; no server rewrite is needed.
const redirects = {
  ...buildPostRedirects(readPostLinkIndex(repoRoot)),
  '/series/serava-notes/': '/series/mirelle-notes/',
};

// https://astro.build/config
export default defineConfig({
  site: 'https://telysta.com',
  redirects,
  compressHTML: true,
  image: {
    remotePatterns: [{ protocol: 'https', hostname: 'assets.telysta.com', pathname: '/covers/**' }],
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  devToolbar: {
    enabled: false,
  },
  vite: {
    define: { 'import.meta.env.PUBLIC_TELYSTA_DESIGN_LAB': 'false' },
    resolve: { alias: {
      '@site': fileURLToPath(new URL('./src', import.meta.url)),
      '@editorial-fonts.scss': fileURLToPath(new URL(`./${editorialFontDirectory}/fonts.scss`, import.meta.url)),
      '@editorial-layout': fileURLToPath(new URL('./src/editorial/layouts/EditorialLayout.astro', import.meta.url)),
    } },
  },
  markdown: {
		syntaxHighlight: 'shiki',
		shikiConfig: {
			themes: {
				light: 'github-light',
				dark: 'github-dark-high-contrast',
			},
			wrap: false,
		},
    processor: unified({
      remarkPlugins: [remarkArticleTitle, remarkPostLinks, remarkMath, remarkScore],
      rehypePlugins: [rehypeKatex, rehypeCdnImages],
    }),
  },
  integrations: [webFonts(), webFonts({ profile: 'editorial' }), react(), singleSitemap((path, publicLibraryPaths) => {
    const pathname = decodeURI(path);
    return isDiscoverablePath(pathname, publicLibraryPaths) && !Object.hasOwn(redirects, pathname);
  })],
});
