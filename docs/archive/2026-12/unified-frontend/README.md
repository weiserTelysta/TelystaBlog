# 统一前端实施与旧画廊档案

历史记录 · 2026 年 12 月统一前端阶段，2026-12-04 整理。现行架构与命令见[运行架构](../../../architecture.md)和[工程门禁](../../../engineering/README.md)。

- [迁移与验收记录](unified-frontend-refactor.md)原位于 `docs/unified-frontend-refactor.md`。[逐批文件清单](unified-frontend-files.md)原位于 `docs/unified-frontend-files.md`。保留实施决策、原始路径和差异数据。
- `legacy-gallery-tests/` 原位于 `tests/browser/`。两个测试文件使用旧 `/resources/` 图库的 CSS 选择器、下载选择子弹窗和星空背景。文件保持原样，复现需要归档前的 Git 版本及当时的页面。正式栏目改为 `/gallery/`，现行用例见 [生产浏览器套件](../../../../tests/production-browser/published-site.spec.ts)。
- 旧画廊运行代码可由 Git 中 `b798c7e^` 的原路径查看。它由正式 Gallery 的资源加载器、PhotoSwipe 适配和逐张下载取代。[逐项处理和验证](../../../engineering/source-tree-cleanup.md)。

根 TypeScript 配置排除 `docs/archive`。生产和 Lab 的隔离构建都省略整个归档目录。现行测试入口只发现各自的 `tests` 目录。
