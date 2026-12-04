# Telysta 统一前端重构执行路线

历史记录 · 2026-12 前端统一阶段。现行说明见[运行架构](../../../architecture.md)和[工程门禁](../../../engineering/README.md)。

依据 [ADR-001](../../../decisions/001-unified-frontend.md)。起点为生产源码 `9afb27979ab0e49ae35e87c001bae1322d3ff8ad`。本地 `refactor/unified-frontend-baseline` 保留原双构建，用独立静态产物进行前后比较。当前改动在 `refactor/unified-frontend` 上分批记录。

| 批次 | 范围 | 验收 |
| --- | --- | --- |
| 1 · 验收基线 | 固定已发布的路由、公开 API、永久链接、SEO 数据与媒体引用，加入正式产物的 Chromium 和 WebKit 回归 | 构建原双前端，记录各套件实际结果并保存可比较产物 |
| 2 · 栏目与阅读 | 根应用接管首页、About、Essays、Series、Gallery、Library 和 Resources。共享排版和功能由根源码提供，Design Lab 将其嵌入独立预览，保留实验路径。文章、旧博客分类、书籍原有入口和档案卷保留路由及数据 | 标记路由归属，比较实际 HTML 结构、API、JSON/XML、站点资源与重定向；验证双引擎浏览 |
| 3 · 单构建切换 | 根 Astro 成为唯一正式编译与 sitemap 来源。处理正式资源路径与实验数据，退出双构建覆盖机制 | 对比双构建基线，确认正式产物中实验页和测试数据隔离，运行实际浏览器回归 |
| 4 · 边界、历史和维护 | 下沉跨运行时纯契约，保留 Worker 自治。梳理内容、生成文件、依赖与旧入口。更新维护入口和有历史价值的文档归档 | 两个 Worker 独立检查、内容和字体生成、完整生产构建、只读文档链接核对 |

每批以 Git 提交或命名基线回退。验证均在本地或隔离产物中完成。生产部署流程、D1 迁移、R2 对象和现有账号契约需另行授权。

## 批次 1 验收基线

- 文件见本批提交。新增本路线、ADR、生产 Playwright 配置、静态预览入口、输出检查器和生产浏览器用例。
- 原双构建正常完成。主站 164 项、Console 43 项、书库网关 11 项通过。生成 1,612 个 HTML 与 1,421 条 sitemap URL。生产 Chromium、WebKit 共 12 项通过，覆盖三种宽度、键盘菜单、正文目录、卷页、旧 Gallery 查询参数和两份静态 API。
- 先前审计的 Legacy 套件两项文章目录失败已经记入基线。当前生产亦记录了移动端无 JavaScript 的菜单回退缺口。
- 回退使用 `refactor/unified-frontend-baseline` 原双构建。后续以 `.tmp/refactor-baseline` 的本地产物对照单构建。

## 批次 2 栏目与阅读迁移

- 根 `src/editorial` 接管已批准的栏目视图、样式、壳层、页面数据和浏览器交互。`src/pages` 有正式路由及静态 API。Design Lab 改用薄路由预览相同视图，实验文章、阅读器、卷页、样板和试验数据留在 Lab。
- 正式文章继续走 Astro Markdown 管线。书籍详情、阅读器、博客分类、档案原文、历史跳转和署名保留原入口。Resources 只从真实档案数据构建。Lab 可单独注入 2 条、24 条测试场景。
- 单次根编译候选与原双构建比对，1,612 个 HTML 路由和元数据、37 个稳定文件、1,421 条 sitemap 地址一致。生产 Chromium／WebKit 12 项、TS 单测 165 项、Design Lab 两个目录场景和两套类型检查通过。旧系列测试改为验证正式的集合、分类和文章关系。
- 本批保留双构建命令；下一批在同一回归上切换默认。回退可检出上一批 `4be65bd` 或原始基线分支。

## 批次 3 默认生产构建切换

- `npm run build` 只调用根 Astro 一次。移除覆盖与环境变量切换，sitemap 直接从根路由生成，`npm run check` 增加发布静态校验。实验配置只在 Lab 编译决定。
- 正式文章显式使用 `EditorialLayout`，书籍和兼容入口继续保持既有视觉外壳。之前发布的 `/featured/` 素材按旧公共 URL 保留，并标记为兼容资产。两套构建不再互相拷贝或覆盖。
- `npm run check` 通过。与原双构建比对，1,612 个 HTML 路由和元数据、1,421 个 sitemap 地址、39 个稳定文件完全一致。Chromium／WebKit 12 项通过。局部截图对照保留了暖色栏目和正式文章的显示效果。
- 回退至 `refactor/unified-frontend-baseline` 可在隔离检出重建旧双构建。该分支也保留原 Legacy 浏览器套件和全部断言。

## 批次 4 共享边界、归档和回归

- `shared/contracts` 接管文章路径、发布署名与段落引用契约。`shared/browser` 接管两个浏览器客户端共用的星空与基础变量。现有 Console 内容编辑和 D1 文档的登记路径保持兼容。新增模块边界测试，检查生产不引用 Lab，Worker 运行时不引用视图或浏览器实现。
- 四个编辑式内容加载器共用同一仓库根查找。正式首页、About、Gallery 完成验证后退役不可达的旧页面组件。旧 Gallery 的独立实现级单测仍留作历史契约保护。审计曾将 Console 的 `public/app.js` 列为退役候选，实际入口通过动态导入使用它，已将其移动到 `client/workspace.js`，生成的 `app.js` SHA-256 前后一致。
- 两份 Worker 锁文件只替换 Miniflare 的开发依赖 `ws`，更新至 `8.23.0`，不改 Wrangler、生产部署或数据。两份完整 npm 审计均为零条告警。 [上游安全公告](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
- 归档 35 份旧方案和验收文档，更新相对链接，补充资产所有权和 Design Lab 启动说明。新增只读 PR 工作流，独立验证正式产物。现有发布工作流保留。
- 干净 `npm ci` 与 `npm run check` 通过。主站 168 项、Console 43 项、书库网关 11 项、Python 书库 17 项通过。正式 Chromium／WebKit 18 项通过。现行兼容套件 37 项通过，2 项因无真实 MOBI／AZW3 私有样本跳过。Design Lab 的 2 条和 24 条资源场景通过两引擎。最终与双构建再次对齐 1,612 个 HTML 路由和元数据、1,421 条 sitemap 地址及 39 个稳定文件。
- 仍待核验真实 MOBI／AZW3 样本及手机无 JavaScript 的菜单回退。旧版全量回归仍保留两个既有 TOC 失败记录。新 PR 工作流已做本地语法解析，尚无 GitHub Actions 运行记录。
- 本批可按提交单独回退。若需要重建旧双前端发布，使用 `refactor/unified-frontend-baseline` 下原始 `9afb279`。未推送、部署或修改线上数据。下一步先审阅本批差异并运行只读 PR 验收，再由维护者单独决定发布。

[各批文件清单](unified-frontend-files.md)
