# Telysta 统一前端分批修改清单

历史清单 · 2026-12 前端统一阶段。现行源码分类见[源码清理](../../../engineering/source-tree-cleanup.md)。

状态沿用 Git 的 A、M、D、R，分别表示新增、修改、删除、重命名。归档保留原文和 Git 历史。实施与测试见 [执行记录](unified-frontend-refactor.md)。

## 1 基线与回归

```text
A	docs/decisions/001-unified-frontend.md
A	docs/unified-frontend-refactor.md
M	package.json
A	playwright.production.config.ts
A	scripts/preview-production.mjs
A	scripts/verify-public-output.mjs
A	tests/production-browser/published-site.spec.ts
```

## 2 栏目和阅读迁移

```text
M	design-lab/astro.config.mjs
R094	design-lab/src/data/loaders/quintessence.ts	design-lab/src/data/quintessence.ts
A	design-lab/src/data/resource-fixtures.ts
M	design-lab/src/pages/404.astro
M	design-lab/src/pages/about.astro
M	design-lab/src/pages/api/library-catalog.json.ts
M	design-lab/src/pages/api/site-bulletin.json.ts
M	design-lab/src/pages/essays/[slug].astro
M	design-lab/src/pages/essays/index.astro
M	design-lab/src/pages/gallery.astro
M	design-lab/src/pages/index.astro
M	design-lab/src/pages/library/index.astro
M	design-lab/src/pages/library/read.astro
M	design-lab/src/pages/patterns.astro
M	design-lab/src/pages/resources/[slug]/[volume].astro
M	design-lab/src/pages/resources/[slug]/index.astro
M	design-lab/src/pages/resources/index.astro
M	design-lab/src/pages/series/[id].astro
M	design-lab/src/pages/series/index.astro
M	design-lab/src/pages/system.astro
M	docs/unified-frontend-refactor.md
R100	design-lab/public/brand/telysta-icon.png	public/brand/telysta-icon.png
R100	design-lab/public/brand/telysta-profile-mark.png	public/brand/telysta-profile-mark.png
R100	design-lab/public/brand/telysta-silhouette-clean.png	public/brand/telysta-silhouette-clean.png
R100	design-lab/public/brand/telysta-touch-icon.png	public/brand/telysta-touch-icon.png
R100	design-lab/public/patterns/rococo-acanthus.webp	public/patterns/rococo-acanthus.webp
R100	design-lab/public/patterns/rococo-camellia.webp	public/patterns/rococo-camellia.webp
R100	design-lab/public/patterns/rococo-celestial.webp	public/patterns/rococo-celestial.webp
R100	design-lab/public/patterns/rococo-filigree.webp	public/patterns/rococo-filigree.webp
R100	design-lab/public/patterns/rococo-lily.webp	public/patterns/rococo-lily.webp
R100	design-lab/public/patterns/rococo-porcelain.webp	public/patterns/rococo-porcelain.webp
R100	design-lab/public/patterns/rococo-trellis.webp	public/patterns/rococo-trellis.webp
A	scripts/lab-public-assets.mjs
R100	design-lab/src/components/BrandIdentity.astro	src/editorial/components/BrandIdentity.astro
R100	design-lab/src/components/BrandLogo.astro	src/editorial/components/BrandLogo.astro
R100	design-lab/src/components/ResourceCard.astro	src/editorial/components/ResourceCard.astro
R100	design-lab/src/components/SectionSearch.astro	src/editorial/components/SectionSearch.astro
R100	design-lab/src/components/media/ArticleImage.astro	src/editorial/components/media/ArticleImage.astro
R100	design-lab/src/components/media/CodexPlate.astro	src/editorial/components/media/CodexPlate.astro
R100	design-lab/src/components/media/GalleryImage.astro	src/editorial/components/media/GalleryImage.astro
R100	design-lab/src/components/media/ResourceCover.astro	src/editorial/components/media/ResourceCover.astro
R100	design-lab/src/components/media/ResourceHero.astro	src/editorial/components/media/ResourceHero.astro
R100	design-lab/src/data/directions.ts	src/editorial/data/directions.ts
R100	design-lab/src/data/loaders/bulletin.ts	src/editorial/data/loaders/bulletin.ts
R100	design-lab/src/data/loaders/gallery.ts	src/editorial/data/loaders/gallery.ts
R100	design-lab/src/data/loaders/library.ts	src/editorial/data/loaders/library.ts
R098	design-lab/src/data/loaders/posts.ts	src/editorial/data/loaders/posts.ts
R054	design-lab/src/data/loaders/resources.ts	src/editorial/data/loaders/resources.ts
R100	design-lab/src/data/media-dimensions.json	src/editorial/data/media-dimensions.json
R100	design-lab/src/data/mediaDimensions.ts	src/editorial/data/mediaDimensions.ts
R100	design-lab/src/data/publication.ts	src/editorial/data/publication.ts
R100	design-lab/src/data/realContent.ts	src/editorial/data/realContent.ts
R100	design-lab/src/layouts/LabShell.astro	src/editorial/layouts/LabShell.astro
A	src/editorial/screens/About.astro
A	src/editorial/screens/Essays.astro
A	src/editorial/screens/Gallery.astro
A	src/editorial/screens/Home.astro
A	src/editorial/screens/Library.astro
A	src/editorial/screens/NotFound.astro
A	src/editorial/screens/ResourceDetail.astro
A	src/editorial/screens/Resources.astro
A	src/editorial/screens/Series.astro
A	src/editorial/screens/SeriesDetail.astro
R100	design-lab/src/scripts/lightbox.ts	src/editorial/scripts/lightbox.ts
R100	design-lab/src/scripts/motion.ts	src/editorial/scripts/motion.ts
R100	design-lab/src/styles/controls.css	src/editorial/styles/controls.css
R100	design-lab/src/styles/damask-silk.css	src/editorial/styles/damask-silk.css
R100	design-lab/src/styles/fonts.css	src/editorial/styles/fonts.css
R100	design-lab/src/styles/lab-shell.css	src/editorial/styles/lab-shell.css
R100	design-lab/src/styles/lightbox.css	src/editorial/styles/lightbox.css
R100	design-lab/src/styles/media.css	src/editorial/styles/media.css
R100	design-lab/src/styles/motion.css	src/editorial/styles/motion.css
R100	design-lab/src/styles/section-index.css	src/editorial/styles/section-index.css
R100	design-lab/src/styles/themes.css	src/editorial/styles/themes.css
A	src/pages/404.astro
D	src/pages/404.md
A	src/pages/about.astro
D	src/pages/about.md
A	src/pages/api/library-catalog.json.ts
A	src/pages/api/site-bulletin.json.ts
M	src/pages/blog/[...slug].astro
A	src/pages/essays/index.astro
M	src/pages/gallery.astro
M	src/pages/index.astro
A	src/pages/library/index.astro
D	src/pages/resources/[archive].astro
A	src/pages/resources/[archive]/index.astro
M	src/pages/resources/index.astro
M	src/pages/series/[series].astro
M	src/pages/series/index.astro
M	tests/article-comments.test.ts
M	tests/blog-series-index.test.ts
```

## 3 默认生产切换

```text
M	astro.config.mjs
M	design-lab/astro.config.mjs
M	design-lab/src/pages/essays/[slug].astro
M	design-lab/src/pages/library/read.astro
M	design-lab/src/pages/patterns.astro
M	design-lab/src/pages/resources/[slug]/[volume].astro
M	design-lab/src/pages/system.astro
M	docs/unified-frontend-refactor.md
M	package.json
R100	design-lab/public/featured/telysta-ui-specimen.webp	public/featured/telysta-ui-specimen.webp
R100	design-lab/public/featured/weiser-artnouveau.webp	public/featured/weiser-artnouveau.webp
M	scripts/build-site.mjs
M	scripts/lab-public-assets.mjs
M	scripts/sitemap.mjs
M	scripts/verify-public-output.mjs
M	src/editorial/data/publication.ts
R099	src/editorial/data/realContent.ts	src/editorial/data/siteContent.ts
R099	src/editorial/layouts/LabShell.astro	src/editorial/layouts/EditorialLayout.astro
M	src/editorial/screens/About.astro
M	src/editorial/screens/Essays.astro
M	src/editorial/screens/Gallery.astro
M	src/editorial/screens/Home.astro
M	src/editorial/screens/Library.astro
M	src/editorial/screens/NotFound.astro
M	src/editorial/screens/ResourceDetail.astro
M	src/editorial/screens/Resources.astro
M	src/editorial/screens/Series.astro
M	src/editorial/screens/SeriesDetail.astro
R100	src/editorial/styles/lab-shell.css	src/editorial/styles/editorial-shell.css
M	src/layouts/Layout.astro
M	src/pages/blog/[...slug].astro
M	src/pages/ebooks/read.astro
```

## 4 共享边界、工具与归档

```text
A	.github/workflows/verify-frontend.yml
M	.gitignore
M	DESIGN.md
M	README.md
A	design-lab/README.md
M	docs/README.md
M	docs/architecture.md
M	docs/archive/2026-09/README.md
M	docs/archive/2026-09/admin-plan-2026-09-13.md
R093	docs/admin-ux-plan-2026-09-15.md	docs/archive/2026-09/admin-ux-plan-2026-09-15.md
M	docs/archive/2026-09/category-localization-2026-09-13.md
M	docs/archive/2026-09/category-resource-release-2026-09-21.md
M	docs/archive/2026-09/category-series-scores-2026-09-20.md
M	docs/archive/2026-09/config-entrypoints-2026-09-06.md
M	docs/archive/2026-09/development-record-2026-09-05.md
M	docs/archive/2026-09/documentation-audit-2026-09-14.md
M	docs/archive/2026-09/link-sharing-2026-09-06.md
M	docs/archive/2026-09/loading-stability-2026-09-05.md
R097	docs/local-admin-assessment-2026-09-13.md	docs/archive/2026-09/local-admin-assessment-2026-09-13.md
R098	docs/multilingual-markdown-assessment-2026-09-21.md	docs/archive/2026-09/multilingual-markdown-assessment-2026-09-21.md
M	docs/archive/2026-09/resource-gallery-2026-09-05.md
M	docs/archive/2026-09/review-2026-09-06.md
M	docs/archive/2026-09/tab-search-gallery-2026-09-05.md
R093	docs/home-series-language-2026-10-03.md	docs/archive/2026-10/home-series-language-2026-10-03.md
R095	docs/project-audit-2026-10-11.md	docs/archive/2026-10/project-audit-2026-10-11.md
R097	docs/seo-about-2026-10-02.md	docs/archive/2026-10/seo-about-2026-10-02.md
R094	docs/console-product-redesign.md	docs/archive/2026-11/console-product-redesign.md
R084	docs/feature-map.md	docs/archive/2026-11/feature-map.md
R095	docs/gallery-ebooks-proposal-2026-11-13.md	docs/archive/2026-11/gallery-ebooks-proposal-2026-11-13.md
R095	docs/visual-optimization-plan-2026-11-22.md	docs/archive/2026-11/visual-optimization-plan-2026-11-22.md
R098	docs/refactor/01-current-state-audit.md	docs/archive/2026-12/design-lab/01-current-state-audit.md
R098	docs/refactor/02-reference-research.md	docs/archive/2026-12/design-lab/02-reference-research.md
R098	docs/refactor/03-information-architecture.md	docs/archive/2026-12/design-lab/03-information-architecture.md
R099	docs/refactor/04-visual-directions.md	docs/archive/2026-12/design-lab/04-visual-directions.md
R097	docs/refactor/05-pattern-system.md	docs/archive/2026-12/design-lab/05-pattern-system.md
R097	docs/refactor/06-motion-system.md	docs/archive/2026-12/design-lab/06-motion-system.md
R099	docs/refactor/07-technical-proposal.md	docs/archive/2026-12/design-lab/07-technical-proposal.md
R098	docs/refactor/08-implementation-roadmap.md	docs/archive/2026-12/design-lab/08-implementation-roadmap.md
R097	docs/refactor/09-decision-log.md	docs/archive/2026-12/design-lab/09-decision-log.md
R098	docs/refactor/10-p1-verification-and-comparison.md	docs/archive/2026-12/design-lab/10-p1-verification-and-comparison.md
R097	docs/refactor/11-p1-correction-audit.md	docs/archive/2026-12/design-lab/11-p1-correction-audit.md
R097	docs/refactor/12-revised-art-direction.md	docs/archive/2026-12/design-lab/12-revised-art-direction.md
R098	docs/refactor/13-p1-correction-report.md	docs/archive/2026-12/design-lab/13-p1-correction-report.md
R097	docs/refactor/14-visual-audit-and-system.md	docs/archive/2026-12/design-lab/14-visual-audit-and-system.md
R098	docs/refactor/15-step-e-f-critique-and-comparison.md	docs/archive/2026-12/design-lab/15-step-e-f-critique-and-comparison.md
R097	docs/refactor/16-p2-research-and-ia.md	docs/archive/2026-12/design-lab/16-p2-research-and-ia.md
R097	docs/refactor/17-p2-ux-correction-plan.md	docs/archive/2026-12/design-lab/17-p2-ux-correction-plan.md
R098	docs/refactor/18-p2-ux-and-resources-delivery.md	docs/archive/2026-12/design-lab/18-p2-ux-and-resources-delivery.md
R096	docs/refactor/19-homepage-bulletin-worker-design.md	docs/archive/2026-12/design-lab/19-homepage-bulletin-worker-design.md
R096	docs/refactor/20-series-and-resources-editorial-spec.md	docs/archive/2026-12/design-lab/20-series-and-resources-editorial-spec.md
R097	docs/refactor/21-global-visual-review-and-refinement.md	docs/archive/2026-12/design-lab/21-global-visual-review-and-refinement.md
R098	docs/refactor/22-media-design-system-and-stage58-closure.md	docs/archive/2026-12/design-lab/22-media-design-system-and-stage58-closure.md
R096	docs/refactor/23-stage59-editorial-composition-refinement.md	docs/archive/2026-12/design-lab/23-stage59-editorial-composition-refinement.md
R095	docs/refactor/24-preview-readiness.md	docs/archive/2026-12/design-lab/24-preview-readiness.md
R099	docs/refactor/MASTER-BRIEF.md	docs/archive/2026-12/design-lab/MASTER-BRIEF.md
A	docs/archive/2026-12/design-lab/README.md
M	docs/article-authoring.md
A	docs/asset-ownership.md
M	docs/current-status.md
M	docs/deployment.md
M	docs/local-admin.md
M	docs/maintenance.md
A	docs/refactor/README.md
M	docs/scroll-performance-2026-10-02.md
M	docs/stage-log.md
M	docs/unified-frontend-refactor.md
M	package.json
A	playwright.compat.config.ts
M	scripts/import-post-publication.ts
M	scripts/lib/post-link-index.mjs
M	scripts/lib/post-scaffold.ts
M	scripts/verify-public-output.mjs
R100	src/styles/tokens.css	shared/browser/site-tokens.css
R100	src/components/starfield/StarfieldBackground.css	shared/browser/starfield/StarfieldBackground.css
R100	src/components/starfield/animationClock.ts	shared/browser/starfield/animationClock.ts
R100	src/components/starfield/clickEffects.ts	shared/browser/starfield/clickEffects.ts
R100	src/components/starfield/heartConstellation.ts	shared/browser/starfield/heartConstellation.ts
R100	src/components/starfield/starfieldConfig.ts	shared/browser/starfield/starfieldConfig.ts
R100	src/components/starfield/starfieldMath.ts	shared/browser/starfield/starfieldMath.ts
R100	src/components/starfield/starfieldRuntime.ts	shared/browser/starfield/starfieldRuntime.ts
R100	src/lib/postPaths.d.mts	shared/contracts/postPaths.d.mts
R100	src/lib/postPaths.mjs	shared/contracts/postPaths.mjs
R100	src/lib/postPublicationSource.ts	shared/contracts/postPublicationSource.ts
R100	src/lib/annotations/selector.ts	shared/contracts/quoteSelector.ts
M	src/components/article/ArticleHeader.astro
D	src/components/home/HomeArchive.astro
D	src/components/home/HomeArchive.scss
D	src/components/home/HomeFirstStar.astro
D	src/components/home/HomeFlowerTrail.astro
D	src/components/home/HomeHero.astro
D	src/components/home/HomeReveal.astro
D	src/components/home/HomeSection.astro
D	src/components/home/HomeSocialNav.astro
D	src/components/home/homeIntroRuntime.ts
D	src/components/resources/ResourceExplorer.scss
D	src/components/resources/ResourcePage.astro
D	src/components/resources/ResourcePage.scss
D	src/components/site/TabIdentity.astro
M	src/components/starfield/StarfieldBackground.astro
M	src/editorial/data/loaders/bulletin.ts
M	src/editorial/data/loaders/gallery.ts
M	src/editorial/data/loaders/library.ts
M	src/editorial/data/loaders/posts.ts
A	src/editorial/data/repository.ts
D	src/layouts/MarkdownPage.astro
M	src/lib/annotations/anchor.ts
M	src/lib/annotations/selection.ts
M	src/lib/commentsClient.ts
M	src/lib/postLinks.mjs
M	src/lib/postLoader.ts
M	src/lib/postMetadata.ts
M	src/lib/structuredData.ts
M	src/pages/blog/[...slug].astro
M	src/styles/editorial-article.scss
M	src/styles/global.scss
M	tests/animation-clock.test.ts
M	tests/browser/post-permalinks.spec.ts
A	tests/module-boundaries.test.ts
M	tests/production-browser/published-site.spec.ts
M	workers/console/client/app.js
R098	workers/console/public/app.js	workers/console/client/workspace.js
M	workers/console/package-lock.json
M	workers/console/package.json
M	workers/console/scripts/prepare-assets.mjs
M	workers/console/src/comments.ts
M	workers/console/src/content.ts
M	workers/console/src/postPublication.ts
M	workers/library-gateway/package-lock.json
M	workers/library-gateway/package.json
A	docs/unified-frontend-files.md
```
