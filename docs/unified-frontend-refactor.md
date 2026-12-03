# Telysta 统一前端重构执行路线

依据 [ADR-001](decisions/001-unified-frontend.md)。起点为生产源码 `9afb27979ab0e49ae35e87c001bae1322d3ff8ad`。本地 `refactor/unified-frontend-baseline` 保留原双构建，用独立静态产物进行前后比较。当前改动在 `refactor/unified-frontend` 上分批记录。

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
