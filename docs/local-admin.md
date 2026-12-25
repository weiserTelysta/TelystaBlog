# 本地后台（已退役）

状态：**已于 2026-12-26 退役并移除源码**。

原本地编辑器 `npm run admin`（`scripts/admin/`）及其配套 `playwright.admin.config.ts`、`tests/admin*` 测试已从仓库移除，以精简维护面与 CI 流水线。如需查阅历史实现，可通过 Git 历史检出退役前提交。

现行维护入口：
- **线上账户、角色、草稿与发布**：见 [线上管理](console.md)
- **文章写作与目录配置**：见 [文章写作](article-authoring.md) 与 [配置文件地图](../src/config/README.md)
- **日常维护与构建检查**：见 [维护指南](maintenance.md)
