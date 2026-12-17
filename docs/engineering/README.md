# Telysta 工程治理

2026-12-16 · 依据 [ADR-001](../decisions/001-unified-frontend.md) · 已完成双轨退役与全站收口

[运行架构](../architecture.md) 维护现行职责和公开接口。[原始验收基线](../archive/2026-12/unified-frontend/unified-frontend-refactor.md) 记录迁移历史。[资源登记](../asset-ownership.md) 维护原始素材与生产交付文件。

## 工作基线与回退

原生产基线为 9afb279。统一前端验收起点为 e714e46。8c45a4e 把当时生产主线 b55a17c 的 Library 封面网格并入统一页面，保留了两个提交祖先。该点用作后续产物、行为和性能对照。各功能提交可以独立审阅。需要重建对照产物时，从相应提交导出新目录并用 npm ci 安装，不重写旧分支或回退线上数据。

| 批次 | 主要职责 | 验证 |
| --- | --- | --- |
| 8c45a4e | 保留已发布的封面网格，同时让正式站和 Lab 继续使用同一界面组件 | 根构建、公开路径及双引擎浏览 |
| eb19cfd | 根正式字体与 Lab 字体分别生成并由各自配置选取 | 专项字形测试、双引擎与两种 Lab 场景 |
| d705536 | 书目 DTO、请求重试、唯一 SSR 和动态卡片模板 | 查询、结果重建、故障重试、详情和焦点 |
| 544a56a | 导航、背景、返回顶部与预览控制各自负责初始化 | 响应式导航、无脚本降级、Lab 场景 |
| 1514a39 | 内容投影、系列装配、独立 Lab 样稿与书目 | 正式路由、元数据、静态接口、实验原型 |
| db394f0 | Kindle 安全沙箱内保持正文，父页面承接 WebKit 的页侧和键盘翻页 | 两种真实格式、两个浏览器引擎 |
| 59865ea | 相册及单图分开，打开、关闭、焦点循环和背景隔离共享 | 双引擎相册交互、文章图片的 10 项回归 |
| 15b1f65 与 d03228c | 构建隔离、兼容门禁、性能预算、已确认退役的首页原型归档 | 独立构建、电子书浏览器用例、双引擎和审阅 CI |

## 安装与门禁

~~~
npm ci
npm run check
npx playwright install chromium webkit
npm run test:production
npm run test:compat
npm run test:console
npm run test:admin
npx playwright test --config playwright.ebooks.config.ts
npm run docs:check -- --strict-archive
~~~

`npm run check` 检查正式代码（Astro/TS 类型、单元测试、内容校验、简谱检查、单套字体子集构建）并核对 `dist` 静态产物与链接。历史 `design-lab` 原型、旧版暗色星空壳与 React 依赖已于 2026-12-16 退役，清理依据见[源码清理](source-tree-cleanup.md)。

Worker 使用各自的锁文件。兼容浏览器套件需要先对 workers/console 和 workers/library-gateway 分别执行 npm ci，测试以本地 Miniflare、模拟 D1 和 R2 运行。各 Worker 的 npm run check 与 npm test 保留为独立步骤。

[仓库治理记录](repository-quality.md) 与 [组件登记和证据说明](component-quality.md) 记录后续的 Console、导航、Library、Reader 和 Worker 内部调整。

### 历史浏览器用例

[149 项逐例登记](browser-contracts.tsv)保留统一前端迁移起点的原断言与替代台账。2026-12-16 清理中，绑定已退役旧壳（`CategoryAccordion`、`BlogSearch`、`SiteHeader`、`Layout.astro` 等）的失效浏览器用例已移除；仍有持续价值的断言（简谱、匿名点赞、无 JS 分享元数据、永久链接跳转、`robots.txt`/`sitemap.xml`/404、文章稳定性）已并入 `playwright.compat.config.ts`，同时补齐 `/blog/category/[category]/`、友链蜜罐/限额、评论自动续期与 `profile.js` 回归。历史 Lab 原型留档见 [旧首页构图、源稿和数据](../archive/2026-12/design-lab/26-retired-home-prototypes.md)。

### 真实 Kindle 书籍

~~~
node scripts/prepare-kindle-fixtures.mjs
TELYSTA_KINDLE_FIXTURES=.tmp/kindle-fixtures npx playwright test --config playwright.kindle.config.ts
~~~

脚本从固定上游提交读取公开的 MOBI v6 和 AZW3/KF8 电子书。下载后核对两份 SHA-256，保留上游说明。正式产品只使用 Git 中的真实书目与授权文件。测试样本用于独立临时预览，不进入生产 dist。样本覆盖同一书目两种原始格式，DRM 和其他 Kindle 文件仍需要独立样本。 [上游样本](https://github.com/regueiro/spring-reference-ebook/tree/9552eac8c463b08a3112986eeb477d92ee9161fb)

WebKit 在禁止执行脚本的沙箱文档中阻止输入监听器。跨引擎页侧按键和可聚焦正文区域位于外层，iframe 维持 allow-same-origin 且没有 allow-scripts。Chromium 兼容测试保留原来的正文点击行为。

### 性能与无障碍

~~~
node scripts/measure-site.mjs dist .tmp/performance.json --verify-budgets
~~~

采样使用 Chromium 冷上下文、390 和 1440 CSS 像素视口、减少动态模式与本地正式产物。首次基线来自 8c45a4e 的 12 次实际导航。预算检查同源资源解码体积和布局偏移，按字节记录在 [性能预算](performance-budgets.json)。外部网络请求被拦截并单独计数，真实 CDN 传输、缓存、设备差异和线上 LCP 需要另外测量。

键盘和无脚本操作由正式 Chromium/WebKit 检查，覆盖导航、书室、目录和图库焦点。长文的完整屏幕阅读器矩阵、中文大字模式、实际移动设备和外部资源性能仍需要独立验证。本地预算不取代这些验收。

## 继续维护

| 事项 | 影响 | 归属及下一步 |
| --- | --- | --- |
| 遗留站点配置清理 | 部分旧首页/分类文案字段仅被作者工具与 Console 配置编辑器读取，已不影响线上页面 | 在后续单独批次评估并平稳退役对应 D1 配置草稿与前端表单项 |
| 文楷与背景字节 | 移动首屏仍会请求数百 KiB 的文楷和纹样 | 字体与图像维护者基于实际冷加载，评估分区子集及纹样规格并核对字形与像素 |
| `site-tokens.css` 暗色默认值 | 仍供文章、档案、阅读器与 Console 读取字号与动效 token（各表面局部覆写色彩） | 后续单独批次抽离纯排版/动效 token，移除历史暗色 `:root` 默认色 |
| 部署和数据边界 | 远端真实 OAuth、数据权限和 CDN 请求需要发布验证 | 只使用经过批准的预览或生产验收窗口，线上存储与配置另行授权 |
