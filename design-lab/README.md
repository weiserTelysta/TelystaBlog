# Telysta Design Lab

本地设计预览、样板和交互实验。正式路由由根 Astro 构建，Lab 复用根 `src/editorial` 的已批准视图。

从仓库根目录运行 `npm run lab`，或用 `npm run lab -- --build` 生成 `.tmp/design-lab-dist`。`npm run lab:check` 检查独立实验工程的类型。`/system/`、`/patterns/`、实验文章、阅读器及档案卷的预览路由保留在此处。

`node design-lab/verify/verify-resources-scenario-b.mjs` 使用 Chromium 和 WebKit 检查 Resources 的 2 条和 24 条模拟数据。只有 Lab 资源加载入口可读这些数据。`run-p1-checks.mjs` 与 `run-p2-checks.mjs` 保留历史验收范围，对应原阶段记录。正式产物测试由根目录的 `npm run test:browser` 执行。

[历史设计与验收](../docs/archive/2026-12/design-lab/README.md) · [当前架构](../docs/architecture.md)
