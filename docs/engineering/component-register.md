# Component and frontend module register

This register records direct consumers and dependency-based scope. It includes Astro and React components, editorial screens, and the independently packaged Console client. The graph also includes shared code, Worker services, build tools and test imports. Runtime injection and published URL consumers are described in the [architecture](../architecture.md) and [asset records](../asset-ownership.md).

Use the [quality checklist](component-quality.md#review-checklist) across responsibilities, interfaces, state, lifecycle, CSS, accessibility, performance and verification. The consumer column is static evidence and does not imply that conditional markup is in the production HTML.

| Entry | Scope | Direct consumers | State / CSS ownership to check |
| --- | --- | --- | --- |
| `design-lab/src/components/LabLayout.astro` | Experimental | Lab layout alias for reused screens and Lab routes | props, slots, imported CSS |
| `design-lab/src/components/PreviewHead.astro` | Experimental | `design-lab/src/components/LabLayout.astro` | preview initialization |
| `design-lab/src/components/PreviewControls.astro` | Experimental | `design-lab/src/components/LabLayout.astro` | preview lifecycle and CSS |
| `src/components/CloudComments.astro` | Production graph | `src/pages/blog/[...slug].astro`, `src/pages/ebooks/[id].astro` | props, imported CSS |
| `src/components/DiscussionIcon.astro` | Production graph | `src/components/CloudComments.astro`, `src/components/DiscussionLink.astro` | local CSS |
| `src/components/DiscussionLink.astro` | Production graph | `src/components/article/ArticleHeader.astro`, `src/pages/ebooks/[id].astro` | local CSS |
| `src/components/ReactionButton.astro` | Production graph | `src/components/archive/ArchiveReader.astro`, `src/components/article/ArticleHeader.astro`, `src/editorial/screens/ResourceDetail.astro`, `src/pages/ebooks/[id].astro` | props, imported CSS |
| `src/components/archive/ArchiveReader.astro` | Production graph | `src/pages/resources/[archive]/[volume].astro` | props, lifecycle, imported CSS |
| `src/components/archive/EditionBlock.astro` | Production graph | `src/components/archive/ArchiveReader.astro` | props |
| `src/components/archive/EditionSpans.astro` | Production graph | `src/components/archive/EditionBlock.astro` | props |
| `src/components/article/ArticleAside.astro` | Production graph | `src/pages/blog/[...slug].astro` | props, local CSS |
| `src/components/article/ArticleComments.astro` | Production graph | `src/pages/blog/[...slug].astro` | props, lifecycle, local CSS |
| `src/components/article/ArticleHeader.astro` | Production graph | `src/pages/blog/[...slug].astro` | props, local CSS |
| `src/components/article/ArticleMathStyles.astro` | Production graph | `src/pages/blog/[...slug].astro` | rendering / assets |
| `src/components/article/ArticleSeriesNav.astro` | Production graph | `src/pages/blog/[...slug].astro` | props, local CSS |
| `src/components/article/ArticleToc.astro` | Production graph | `src/components/article/ArticleAside.astro` | props, local CSS |
| `src/components/article/ArticleTocBranch.astro` | Production graph | `src/components/article/ArticleToc.astro` | props, local CSS |
| `src/components/blog/BlogCategoryIndex.astro` | Production graph | `src/components/blog/BlogNavigationPage.astro` | props, local CSS |
| `src/components/blog/BlogEmptyState.astro` | Production graph | `src/components/blog/BlogNavigationPage.astro` | props, local CSS |
| `src/components/blog/BlogIndexHeader.astro` | Production graph | `src/components/blog/BlogNavigationPage.astro` | local CSS |
| `src/components/blog/BlogMonthSection.astro` | Production graph | `src/components/blog/BlogTimeline.astro` | props, local CSS |
| `src/components/blog/BlogNavigationPage.astro` | Production graph | `src/pages/blog.astro`, `src/pages/blog/category/[category].astro` | props, local CSS |
| `src/components/blog/BlogPostItem.astro` | Production graph | `src/components/blog/BlogMonthSection.astro` | props, local CSS |
| `src/components/blog/BlogSearch.astro` | Production graph | `src/components/blog/BlogIndexHeader.astro` | lifecycle, local CSS |
| `src/components/blog/BlogSeriesIndexLink.astro` | Production graph | `src/components/blog/BlogNavigationPage.astro` | imported CSS |
| `src/components/blog/BlogTimeline.astro` | Production graph | `src/components/blog/BlogNavigationPage.astro` | props, local CSS |
| `src/components/blog/CategoryAccordion.tsx` | Production graph | `src/components/blog/BlogCategoryIndex.astro` | props, lifecycle, imported CSS |
| `src/components/ebooks/EbookCard.astro` | Production graph | `src/components/ebooks/EbookShelf.astro` | props |
| `src/components/ebooks/EbookPagination.astro` | Production graph | `src/components/ebooks/EbookShelf.astro` | props |
| `src/components/ebooks/EbookShelf.astro` | Production graph | `src/pages/ebooks/booklists/[booklist]/index.astro`, `src/pages/ebooks/booklists/[booklist]/page/[page].astro`, `src/pages/ebooks/clc/[category]/index.astro`, `src/pages/ebooks/clc/[category]/page/[page].astro`, `src/pages/ebooks/index.astro`, `src/pages/ebooks/page/[page].astro` | props, local CSS, imported CSS |
| `src/components/ebooks/ProtectedBookView.astro` | Production graph | `src/pages/ebooks/[id].astro` | props |
| `src/components/home/SocialIcon.astro` | Production graph | `src/editorial/screens/About.astro` | props |
| `src/components/site/BackToTop.astro` | Production graph | `src/layouts/Layout.astro` | lifecycle, imported CSS |
| `src/components/site/PageScrollIndicator.astro` | Production graph | `src/layouts/Layout.astro`, `src/pages/blog/[...slug].astro` | lifecycle |
| `src/components/site/ShareMetadata.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro`, `src/layouts/Layout.astro` | props |
| `src/components/site/SiteFooter.astro` | Production graph | `src/layouts/Layout.astro` | local CSS |
| `src/components/site/SiteHeader.astro` | Production graph | `src/layouts/Layout.astro` | rendering / assets |
| `src/components/starfield/StarfieldBackground.astro` | Production graph | `src/layouts/Layout.astro` | props, imported CSS |
| `src/editorial/components/BrandIdentity.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` | local CSS |
| `src/editorial/components/BrandLogo.astro` | Production graph | `design-lab/src/pages/system.astro`, `src/editorial/layouts/EditorialLayout.astro` | props |
| `src/editorial/components/EditorialBreadcrumb.astro` | Production graph | `src/components/archive/ArchiveReader.astro`, `src/components/article/ArticleHeader.astro`, `src/editorial/screens/ArchiveOverview.astro`, `src/editorial/screens/ResourceDetail.astro`, `src/editorial/screens/SeriesDetail.astro` | props, local CSS |
| `src/editorial/components/FirstStarColophon.astro` | Production graph | `src/editorial/screens/Home.astro` | props, lifecycle (`firstStarAge.ts`), local CSS |
| `src/editorial/components/MobileNavigationLinks.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` | props |
| `src/editorial/components/ResourceCard.astro` | Production graph | `src/editorial/screens/Resources.astro` | props, local CSS |
| `src/editorial/components/SectionSearch.astro` | Production graph | `src/editorial/screens/Essays.astro`, `src/editorial/screens/Library.astro` | props, lifecycle, local CSS |
| `src/editorial/components/SidebarToggle.astro` | Production graph | `src/editorial/layouts/EditorialLayout.astro` | props, `navigation.ts` lifecycle |
| `design-lab/src/components/media/ArticleImage.astro` | Lab | `design-lab/src/pages/system.astro` | props |
| `design-lab/src/components/media/CodexPlate.astro` | Lab | `design-lab/src/pages/resources/[slug]/[volume].astro` | props |
| `src/editorial/components/media/GalleryImage.astro` | Production graph | `src/editorial/screens/Gallery.astro` | props, local CSS |
| `src/editorial/components/media/ResourceCover.astro` | Production graph | `src/editorial/components/ResourceCard.astro` | props, local CSS |
| `src/editorial/components/media/ResourceHero.astro` | Production graph | `src/editorial/screens/ResourceDetail.astro` | props |
| `src/editorial/features/library/BookCard.astro` | Production graph | `src/editorial/screens/Library.astro` | props |
| `src/editorial/layouts/EditorialLayout.astro` | Production graph | `design-lab/src/pages/essays/[slug].astro`, `design-lab/src/pages/library/read.astro`, `design-lab/src/pages/patterns.astro`, `design-lab/src/pages/resources/[slug]/[volume].astro`, `design-lab/src/pages/system.astro`, `src/editorial/screens/About.astro`, `src/editorial/screens/Essays.astro`, `src/editorial/screens/Gallery.astro`, `src/editorial/screens/Home.astro`, `src/editorial/screens/Library.astro`, `src/editorial/screens/NotFound.astro`, `src/editorial/screens/ResourceDetail.astro`, `src/editorial/screens/Resources.astro`, `src/editorial/screens/Series.astro`, `src/editorial/screens/SeriesDetail.astro`, `src/pages/blog/[...slug].astro` | props, lifecycle, imported CSS |
| `src/editorial/screens/About.astro` | Production graph | `design-lab/src/pages/about.astro`, `src/pages/about.astro` | local CSS |
| `src/editorial/screens/Essays.astro` | Production graph | `design-lab/src/pages/essays/index.astro`, `design-lab/src/pages/series/index.astro`, `src/editorial/screens/Series.astro`, `src/pages/essays/index.astro`, `src/pages/series/index.astro` | props, lifecycle, local CSS |
| `src/editorial/screens/Gallery.astro` | Production graph | `design-lab/src/pages/gallery.astro`, `src/pages/gallery.astro` | props, lifecycle, local CSS |
| `src/editorial/screens/Home.astro` | Production graph | `design-lab/src/pages/index.astro`, `src/pages/index.astro` | props, lifecycle, local CSS |
| `src/editorial/screens/Library.astro` | Production graph | `design-lab/src/pages/library/index.astro`, `src/pages/library/index.astro` | props, lifecycle, local CSS |
| `src/editorial/screens/NotFound.astro` | Production graph | `design-lab/src/pages/404.astro`, `src/pages/404.astro` | rendering / assets |
| `src/editorial/screens/ResourceDetail.astro` | Production graph | `design-lab/src/pages/resources/[slug]/index.astro`, `src/pages/resources/[archive]/index.astro` | props, local CSS |
| `src/editorial/screens/Resources.astro` | Production graph | `design-lab/src/pages/resources/index.astro`, `src/pages/resources/index.astro` | props, lifecycle, local CSS |
| `src/editorial/screens/Series.astro` | Compatibility wrapper | delegates to `src/editorial/screens/Essays.astro` (`initialView="series"`) | props |
| `src/editorial/screens/SeriesDetail.astro` | Production graph | `design-lab/src/pages/series/[id].astro`, `src/pages/series/[series].astro` | props, local CSS |
| `src/layouts/Layout.astro` | Production graph | `src/components/archive/ArchiveReader.astro`, `src/components/blog/BlogNavigationPage.astro`, `src/components/ebooks/EbookShelf.astro`, `src/pages/ebooks/[id].astro`, `src/pages/ebooks/read.astro` | props, imported CSS |
| `workers/console/client/account-menu.js` | Production graph | `workers/console/client/workspace.js` | lifecycle |
| `workers/console/client/app.js` | Production graph | `workers/console/public/index.html` | client implementation |
| `workers/console/client/auth.js` | Production graph | `workers/console/client/comments.js`, `workers/console/client/editor.js`, `workers/console/client/operations.js`, `workers/console/client/series.js`, `workers/console/client/settings.js`, `workers/console/client/workspace.js` | lifecycle |
| `workers/console/client/comments.js` | Production graph | `workers/console/client/operations.js` | lifecycle |
| `workers/console/client/console-api.js` | Production graph | `workers/console/client/workspace.js` | client implementation |
| `workers/console/client/editor.js` | Production graph | `workers/console/client/workspace.js` | lifecycle |
| `workers/console/client/markdown-preview.js` | Production graph | `workers/console/client/editor.js` | lifecycle, isolated sanitization |
| `workers/console/client/operations.js` | Production graph | `workers/console/client/workspace.js` | lifecycle |
| `workers/console/client/returnTo.js` | Production graph | `workers/console/client/workspace.js`, `workers/console/tests/comment-return.test.mjs` | client implementation |
| `workers/console/client/series.js` | Production graph | `workers/console/client/workspace.js` | lifecycle |
| `workers/console/client/settings.js` | Production graph | `workers/console/client/editor.js` | lifecycle |
| `workers/console/client/ui.js` | Production graph | `workers/console/client/account-menu.js`, `workers/console/client/auth.js`, `workers/console/client/comments.js`, `workers/console/client/editor.js`, `workers/console/client/operations.js`, `workers/console/client/series.js`, `workers/console/client/settings.js`, `workers/console/client/workspace.js` | lifecycle |
| `workers/console/client/workspace.js` | Production graph | `workers/console/client/app.js` | lifecycle |
| `workers/console/public/index.html` | Production graph | Entry point / adapter | imported CSS |
| `workers/console/public/style.css` | Production graph | `workers/console/public/index.html` | rendering / assets |

The register maps 79 entries. The generated graph also lists non-component source and test files and reports detected static import cycles.
