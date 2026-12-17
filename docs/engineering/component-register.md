# Component and frontend module register

This register records direct consumers and dependency-based scope for Astro components, editorial screens, and the independently packaged Console client. Generated from `node scripts/inventory-components.mjs` (0 circular dependencies). Runtime injection and published URL consumers are described in [architecture](../architecture.md) and [asset records](../asset-ownership.md).

Use the [quality checklist](component-quality.md#review-checklist) across responsibilities, interfaces, state, lifecycle, CSS, accessibility, performance and verification.

| Entry | Scope | Direct consumers |
| --- | --- | --- |
| `src/components/CloudComments.astro` | Production graph | `src/pages/blog/[...slug].astro`, `src/pages/ebooks/[id].astro` |
| `src/components/DiscussionIcon.astro` | Production graph | `src/components/CloudComments.astro`, `src/components/DiscussionLink.astro` |
| `src/components/DiscussionLink.astro` | Production graph | `src/components/article/ArticleHeader.astro`, `src/pages/ebooks/[id].astro` |
| `src/components/ReactionButton.astro` | Production graph | `src/components/article/ArticleHeader.astro`, `src/editorial/screens/ArchiveOverview.astro`, `src/pages/ebooks/[id].astro` |
| `src/components/archive/ArchiveReader.astro` | Production graph | `src/pages/resources/[archive]/[volume].astro` |
| `src/components/archive/EditionBlock.astro` | Production graph | `src/components/archive/ArchiveReader.astro` |
| `src/components/archive/EditionSpans.astro` | Production graph | `src/components/archive/EditionBlock.astro` |
| `src/components/article/ArticleAside.astro` | Production graph | `src/components/archive/ArchiveReader.astro`, `src/pages/blog/[...slug].astro` |
| `src/components/article/ArticleComments.astro` | Production graph | `src/pages/blog/[...slug].astro` |
| `src/components/article/ArticleHeader.astro` | Production graph | `src/pages/blog/[...slug].astro` |
| `src/components/article/ArticleMathStyles.astro` | Production graph | `src/pages/blog/[...slug].astro` |
| `src/components/article/ArticleSeriesNav.astro` | Production graph | `src/pages/blog/[...slug].astro` |
| `src/components/article/ArticleToc.astro` | Production graph | `src/components/article/ArticleAside.astro` |
| `src/components/article/ArticleTocBranch.astro` | Production graph | `src/components/article/ArticleToc.astro` |
| `src/components/ebooks/EbookCard.astro` | Production graph | `src/components/ebooks/EbookShelf.astro` |
| `src/components/ebooks/EbookPagination.astro` | Production graph | `src/components/ebooks/EbookShelf.astro` |
| `src/components/ebooks/EbookShelf.astro` | Production graph | `src/pages/ebooks/booklists/[booklist]/index.astro`, `src/pages/ebooks/booklists/[booklist]/page/[page].astro`, `src/pages/ebooks/clc/[category]/index.astro`, `src/pages/ebooks/clc/[category]/page/[page].astro`, `src/pages/ebooks/index.astro`, `src/pages/ebooks/page/[page].astro` |
| `src/components/ebooks/ProtectedBookView.astro` | Production graph | `src/pages/ebooks/[id].astro` |
| `src/components/home/SocialIcon.astro` | Production graph | `src/editorial/screens/About.astro` |
| `src/components/site/PageScrollIndicator.astro` | Production graph | `src/pages/blog/[...slug].astro` |
| `src/components/site/ShareMetadata.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro`, `src/layouts/ReaderLayout.astro` |
| `src/components/site/SiteIcons.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro`, `src/layouts/ReaderLayout.astro` |
| `src/editorial/components/ArchiveLayout.astro` | Production graph | `src/components/archive/ArchiveReader.astro`, `src/editorial/screens/ArchiveOverview.astro` |
| `src/editorial/components/BrandIdentity.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` |
| `src/editorial/components/BrandLogo.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` |
| `src/editorial/components/EditorialBreadcrumb.astro` | Production graph | `src/components/archive/ArchiveReader.astro`, `src/components/article/ArticleHeader.astro`, `src/editorial/screens/ArchiveOverview.astro`, `src/editorial/screens/ResourceDetail.astro`, `src/editorial/screens/SeriesDetail.astro`, `src/pages/ebooks/[id].astro` |
| `src/editorial/components/FirstStarColophon.astro` | Production graph | `src/editorial/screens/Home.astro` |
| `src/editorial/components/LinkExchange.astro` | Production graph | `src/editorial/screens/Links.astro` |
| `src/editorial/components/MobileNavigationLinks.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` |
| `src/editorial/components/ResourceCard.astro` | Production graph | `src/editorial/screens/Resources.astro` |
| `src/editorial/components/ResourceSources.astro` | Production graph | `src/editorial/screens/ArchiveOverview.astro`, `src/editorial/screens/ResourceDetail.astro` |
| `src/editorial/components/SectionSearch.astro` | Production graph | `src/editorial/screens/Essays.astro`, `src/editorial/screens/Library.astro` |
| `src/editorial/components/SidebarToggle.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` |
| `src/editorial/components/media/GalleryImage.astro` | Production graph | `src/editorial/screens/Gallery.astro` |
| `src/editorial/components/media/ResourceCover.astro` | Production graph | `src/editorial/components/ResourceCard.astro` |
| `src/editorial/components/media/ResourceHero.astro` | Production graph | `src/editorial/screens/ResourceDetail.astro` |
| `src/editorial/features/library/BookCard.astro` | Production graph | `src/editorial/screens/Library.astro` |
| `src/editorial/layouts/EditorialLayout.astro` | Production graph | `src/components/ebooks/EbookShelf.astro`, `src/editorial/components/ArchiveLayout.astro`, `src/editorial/screens/About.astro`, `src/editorial/screens/Essays.astro`, `src/editorial/screens/Gallery.astro`, `src/editorial/screens/Home.astro`, `src/editorial/screens/Library.astro`, `src/editorial/screens/Links.astro`, `src/editorial/screens/NotFound.astro`, `src/editorial/screens/ResourceDetail.astro`, `src/editorial/screens/Resources.astro`, `src/editorial/screens/SeriesDetail.astro`, `src/pages/blog/[...slug].astro`, `src/pages/ebooks/[id].astro` |
| `src/editorial/screens/About.astro` | Production graph | `src/pages/about.astro` |
| `src/editorial/screens/ArchiveOverview.astro` | Production graph | `src/editorial/screens/ResourceDetail.astro` |
| `src/editorial/screens/Essays.astro` | Production graph | `src/pages/blog.astro`, `src/pages/blog/category/[category].astro`, `src/pages/essays/index.astro`, `src/pages/series/index.astro` |
| `src/editorial/screens/Gallery.astro` | Production graph | `src/pages/gallery.astro` |
| `src/editorial/screens/Home.astro` | Production graph | `src/pages/index.astro` |
| `src/editorial/screens/Library.astro` | Production graph | `src/pages/library/index.astro`, `src/pages/library/invited/index.astro` |
| `src/editorial/screens/Links.astro` | Production graph | `src/pages/links.astro` |
| `src/editorial/screens/NotFound.astro` | Production graph | `src/pages/404.astro` |
| `src/editorial/screens/ResourceDetail.astro` | Production graph | `src/pages/resources/[archive]/index.astro` |
| `src/editorial/screens/Resources.astro` | Production graph | `src/pages/resources/index.astro` |
| `src/editorial/screens/SeriesDetail.astro` | Production graph | `src/pages/series/[series].astro` |
| `src/layouts/ReaderLayout.astro` | Production graph | `src/pages/ebooks/read.astro` |
| `workers/console/client/account-menu.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/app.js` | Console bundle | entry / direct |
| `workers/console/client/auth-copy.js` | Console bundle | `workers/console/client/auth.js`, `workers/console/client/comments.js`, `workers/console/client/editor.js`, `workers/console/client/link-exchange.js`, `workers/console/client/operations.js`, `workers/console/client/profile.js`, `workers/console/client/publication-verification.js`, `workers/console/client/series.js`, `workers/console/client/settings.js`, `workers/console/client/workspace.js` |
| `workers/console/client/auth.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/avatar-cropper.js` | Console bundle | `workers/console/client/profile.js` |
| `workers/console/client/comments.js` | Console bundle | `workers/console/client/operations.js` |
| `workers/console/client/console-api.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/editor.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/link-exchange.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/markdown-preview.js` | Console bundle | `workers/console/client/editor.js` |
| `workers/console/client/operations.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/profile.js` | Console bundle | `workers/console/client/auth.js` |
| `workers/console/client/publication-dialog.js` | Console bundle | `workers/console/client/editor.js` |
| `workers/console/client/publication-verification.js` | Console bundle | `workers/console/client/publication-dialog.js`, `workers/console/client/site-display.js` |
| `workers/console/client/returnTo.js` | Console bundle | `workers/console/client/workspace.js`, `workers/console/tests/comment-return.test.mjs` |
| `workers/console/client/series.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/settings.js` | Console bundle | `workers/console/client/editor.js` |
| `workers/console/client/site-display.js` | Console bundle | `workers/console/client/workspace.js` |
| `workers/console/client/turnstile.js` | Console bundle | `workers/console/client/publication-verification.js` |
| `workers/console/client/ui.js` | Console bundle | `workers/console/client/account-menu.js`, `workers/console/client/auth-copy.js`, `workers/console/client/auth.js`, `workers/console/client/avatar-cropper.js`, `workers/console/client/comments.js`, `workers/console/client/editor.js`, `workers/console/client/link-exchange.js`, `workers/console/client/markdown-preview.js`, `workers/console/client/operations.js`, `workers/console/client/profile.js`, `workers/console/client/publication-dialog.js`, `workers/console/client/publication-verification.js`, `workers/console/client/series.js`, `workers/console/client/settings.js`, `workers/console/client/site-display.js`, `workers/console/client/workspace.js` |
| `workers/console/client/workspace.js` | Console bundle | `workers/console/client/app.js` |
| `workers/console/public/index.html` | Console bundle | entry / direct |
| `workers/console/public/style.css` | Console bundle | entry / direct |
