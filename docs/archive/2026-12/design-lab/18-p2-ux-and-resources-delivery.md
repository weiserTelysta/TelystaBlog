# 18 · Phase 2 UI/UX 纠偏、全站标题坐标锁定、首页消息队列与书室文件夹重构交付报告

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **分支**：`redesign/design-lab`（严格隔离于 `design-lab/` 与 `docs/refactor/`；生产目录 `src/`、`workers/`、`public/`、`data/`、`astro.config.mjs` 零改动，未向远端执行 `git push`）
> **核心原则**：内容优先 · 坐标恒定 · 交互清晰 · 视觉均衡 · 适度动态 · 拒绝冗余

---

## 一、实际修改与新增文件清单

### 1. 统一舞台网格（恒定 `<h1>` 坐标）、奶油提花织锦（Cream Silk Jacquard）与全站壳层
- `design-lab/src/styles/lab-shell.css`：
  - 新增统一外层版心 `.lab-stage`（`max-width: 1040px; margin-inline: auto;`）与 `.lab-page-title`（`font-weight: 500; font-synthesis: none;`），使 `Prologue / Essays / Series / Gallery / Library / Resources / About` 7 个主导航栏目的顶部 `<h1>` 标题锁定在完全一致的屏幕像素坐标（`1440×900` 视口下恒为 `x = 298px, y = 72px`，跨页最大漂移 `≤ 1px`），同时允许下方内容各自采用适合阅读或瀑布流的宽度（如 `.essays-timeline` 740px 左对齐、`.about-body-measure` 680px 左对齐、`.gallery-masonry` 1040px 铺满）。
  - 保留纤秀书卷衬线字重（`Songti SC / Baskerville`，`font-weight: 500`），避开 macOS Safari CoreText 在 `font-weight >= 550` 时将宋体粗暴跳变为黑粗体（700）的阈值。
  - 升级全站美化版 **Telysta 竖排丝线菱钿 `BackToTop`**（细长渐变丝线 + 竖排衬线 `TOP` + `45°` 菱形花钿）。
- `design-lab/public/patterns/rococo-celestial.webp` & `design-lab/public/patterns/rococo-trellis.webp`：新增法式缎光玫瑰菱形提花（`Resources`）与洛可可贝母花格（`Series`），移除废弃的 `rococo-foliate.webp`。
- `design-lab/src/styles/themes.css` & `design-lab/src/styles/damask-silk.css`：校准奶油底色（`--bg: oklch(97.1% 0.013 78)`）与双层丝绸提花浮雕光学渲染（`-1.25px` 象牙高光丝线 + 暖杏香槟暗纹织底），抽屉/面板（`.surface-damask`）同步继承织锦质感。
- `design-lab/src/data/directions.ts` + `design-lab/src/layouts/LabShell.astro`：将 `Series`（`Se`）提升为左侧一级主导航；7 大核心栏目自动切换独立丝绸暗纹并支持 SSR 首帧预加载。

### 2. 数据加载层与接口（只读消费真实内容，零生产侵入）
- `design-lab/src/data/loaders/bulletin.ts` + `design-lab/src/pages/api/site-bulletin.json.ts` + `docs/refactor/19-homepage-bulletin-worker-design.md`：
  - 构建首页右侧跨栏目重大更新**消息队列（Milestone Bulletin Queue）**，遵循「只报重要节点、聚合批次入库、绝不刷屏琐碎改动」原则，从真实入库日志（`data/library/ingest-*.json`）、已发布随笔、画廊上新与资源归档中合并生成 5 条核心动态（如 `书室新增收录 379 册藏书 · Nov. 22`、`画廊新增《Telysta · 细剑版服饰》等 3 幅作品 · Sept. 29`），并输出与 Cloudflare Worker（`workers/console` D1 `site_bulletins` 队列）同契约的 `/api/site-bulletin.json`。
- `design-lab/src/data/loaders/posts.ts`：新增 `buildPostExcerpt()` 提取文章正文开篇前几句原话（替代生硬 SEO 摘要），解析 `h2 / h3 / h4` 多级目录树，并提供最新更新单篇《人类完蛋啦！》。
- `design-lab/src/data/loaders/gallery.ts`：新增 `thumbSrc`（`960px` 渐进缩略图预载）与 `type: 'illustration' | 'image'` 归类。
- `design-lab/src/data/loaders/library.ts` + `design-lab/src/pages/api/library-catalog.json.ts`：还原 `telysta.com/ebooks/` 的多级中图法（CLC）档案袋数据结构（每个一级大类 `A–Z` 聚合封面预览 `covers[]` 与二级细分类书单 `booklists[]`，如 `K0 · 史学理论`、`K1 · 世界史`、`K134 · 拜占庭帝国`），清理机械拼接简介，保留真实 R2 阅读与下载链接。
- `design-lab/src/data/loaders/resources.ts` & `design-lab/src/data/loaders/quintessence.ts`：通用资源目录模型 `ResourceCatalogItem`（`LAB_SCENARIO_B_VOCALOID=1` 隔离测试夹具）与《元素法典》四卷三栏解析。

### 3. 各栏目页面与交互脚本
- **Prologue**：`design-lab/src/pages/index.astro`
- **Essays**：`design-lab/src/pages/essays/index.astro`、`design-lab/src/pages/essays/[slug].astro`（移除旧版演示页 `design-lab/src/pages/essay.astro`）
- **Series**：`design-lab/src/pages/series/index.astro`、`design-lab/src/pages/series/[id].astro`
- **Gallery & Lightbox**：`design-lab/src/pages/gallery.astro`、`design-lab/src/scripts/lightbox.ts`、`design-lab/src/styles/lightbox.css`
- **Library**：`design-lab/src/pages/library/index.astro`、`design-lab/src/pages/library/read.astro`
- **Resources**：`design-lab/src/components/ResourceCard.astro`、`design-lab/src/pages/resources/index.astro`、`design-lab/src/pages/resources/[slug]/index.astro`、`design-lab/src/pages/resources/[slug]/[volume].astro`
- **About**：`design-lab/src/pages/about.astro`

### 4. 自动化多引擎验证脚本与架构文档
- `design-lab/verify/run-p2-checks.mjs`：Chromium + WebKit 双引擎、`1440×900` / `1024×768` / `390×844` 三视口、7 栏目 `<h1>` 像素坐标一致性断言、首页消息队列断言、书室两级文件夹钻取断言、画廊瀑布流与套图灯箱滚轮/键盘断言、电子书 `HTTP 200` 下载校验。
- `design-lab/verify/verify-resources-scenario-b.mjs`：Resources 场景 B（临时注入第 2 个异构无封面资源 `Vocaloid`）专项校验。
- `docs/refactor/16-p2-research-and-ia.md`、`docs/refactor/17-p2-ux-correction-plan.md`、`docs/refactor/18-p2-ux-and-resources-delivery.md`、`docs/refactor/19-homepage-bulletin-worker-design.md`。

---

## 二、各栏目重构前后对比摘要

| 栏目 / 维度 | 重构前核心问题 | 重构后实现方案 |
| :--- | :--- | :--- |
| **全站顶栏与 `<h1>` 标题对齐** | 切换不同导航栏目时，各页外层容器宽度不一（`660px` ~ `1120px` 居中），导致页面大标题 `<h1>` 左右跳动；Mac Safari 下 `600` 字重把宋体渲染成笨重粗体。 | 统一 `.lab-stage`（`1040px`）与 `.lab-page-title`，7 大栏目顶部 `<h1>` **严格固定在同一 `(x=298, y=72)` 坐标**；全站中英衬线标题统一 `font-weight: 500; font-synthesis: none;`，恢复清秀典雅笔触。 |
| **Prologue (`/`)** | 早期删减失衡；后续中部放 Gallery 最近两图仍显突兀；每日三书堆砌北京时间与统计小字。 | 顶部保持 **7:5 序言 + 柔光羽化 5 角色立绘切换**；**取消首页 Gallery 预览**，中部重构为平衡双栏——**左侧 `Recent Essays`** 聚焦最新单篇《人类完蛋啦！》及正文开篇原句，**右侧 `Updates` 消息队列**恢复经典 5 行细线账本样式（左标题 + 右短日期），仅聚合播报全站重要里程碑（藏书批次入库、新随笔、画廊新绘、资源归档）；底部 `每日三书` 仅保留封面、书名与作者。 |
| **Essays (`/essays` & `/essays/[slug]`)** | 搜索提示冗长；标签与系列筛选过多/重复；仅点标题才能进入；放 SEO 介绍而非正文开篇；文章视觉粘连；右侧目录长文截断、不跟随、不可折叠；底部「收录于专题 · 2/2 · 查看全部章节」臃肿。 | 搜索栏仅提示系统快捷键（macOS/iPadOS `⌘ K`，Win/Linux `Ctrl K`）；去掉冗余标签筛选与重复系列下拉；**整卡可点击**；提取**正文开篇前几句话**；细丝菱钿月度时间线拉开三级层级；详情页右侧目录支持 `h2/h3/h4` 滚动、实时阅读线自动跟随与**一键折叠隐藏**（收起后留右侧边缘书签触发器，窄屏转奶油提花抽屉）；底部系列栏精简为 **`系列名 + ← 上一章 · 目录 · 下一章 →`**；升级竖排丝线菱钿 `TOP` 回到顶部。 |
| **Series (`/series`)** | 混在二级入口；单系列占满整行并摊开子文章；堆叠卷号与伪阅读状态。 | 独立为**左侧一级主导航 `Series`**（配 `rococo-trellis` 暗纹）；总览页采用**双列紧凑封面卡片**，点击进入详情页按序阅读。 |
| **Gallery (`/gallery`)** | 等高衬框留白生硬；全图鉴 57 张混切；下载原图为文字；滚轮与键盘响应缺失。 | 改为**完全跟随图片原始长宽比的自适应三列瀑布流（Masonry）**；灯箱严格按**单组作品隔离**（单图无左右箭头与全局计数，仅多图套图如《Telysta · 新服饰设计 · 1 / 4》可左右切换）；**下载原图改为右上角 SVG 图标按钮**；补齐鼠标滚轮（惯性翻页 / 光标缩放 / 放大平移）与键盘（`←/→/Esc/+/-/0/Tab`）完整响应。 |
| **Library (`/library`)** | 缺少原有的「档案袋文件夹分类」；顶部重复今日三书与统计字；抽屉暴露内部 ID 与伪本地状态。 | **完整恢复两级档案袋文件夹分类体系**（`telysta.com/ebooks/` 同源触感：露出双封面的半透明奶油书袋 `.lib-folder`）：**第 1 层**展示 A–Z 一级学科文件夹，点击进入 **第 2 层细分类书单文件夹**（如 `K · 历史、地理` → `K0 · 史学理论`、`K134 · 拜占庭帝国` 等），再点进入 **第 3 层具体书单**，配完整面包屑导航与 URL `?category=&booklist=` 历史同步；保留 `⌘ K` 搜索、快捷中图抽屉、阿坎瑟斯提花详情抽屉与真实阅读/下载。 |
| **Resources (`/resources`)** | 将首页做成《元素法典》单品专题页；分卷页顶部堆叠下载碎字，缺少目录与右侧词条栏。 | **三层解耦**：`/resources` 为可扩展通用资源目录（少于 4 项自动省去筛选栏）；`/resources/[slug]/` 承载分卷与 DOCX 下载；`/resources/quintessence/[volume]/` 采用**左侧章节目录 + 中间纯净正文 + 右侧词条锚点索引栏**。 |

---

## 三、测试与多引擎验证结果

| 验证套件 | 覆盖范围 | 结果 |
| :--- | :--- | :--- |
| **生产代码零污染检查** | `git diff -- src/ workers/ astro.config.mjs public/ data/ infra/` 及构建产物扫描 | **通过（0 文件改动 / 0 测试数据泄漏）** |
| **全站 `<h1>` 标题像素坐标一致性** | `/`, `/essays`, `/series`, `/gallery`, `/library`, `/resources`, `/about` 7 个路由在 `1440×900` 下的 `getBoundingClientRect()` | **通过（全部锁定于 `x = 298, y = 72..73`，`maxH1XDiff = 0px`, `maxH1YDiff = 1px`）** |
| **Design Lab 双引擎 + 三视口回归 (`run-p2-checks.mjs`)** | **Chromium + WebKit（Safari 内核）**；`1440×900`、`1024×768`、`390×844`；首页消息队列 + `/api/site-bulletin.json`、书室两级文件夹钻取与面包屑回退、画廊瀑布流与套图灯箱滚轮/键盘、Essays 整卡点击与可折叠 TOC、Reduced Motion `0s` | **通过（`chromiumPassed: true`, `webkitPassed: true`, `errors: []`）** |
| **Library 真实下载链路验证** | 对 `library-files.telysta.com/books/...?download=1` 发起真实 HEAD 校验 | **通过（`HTTP 200`，`content-disposition: attachment`）** |
| **Resources 场景 A / B / C 验证** | 默认单卡纯净构建 + `verify-resources-scenario-b.mjs` 临时双卡异构无封面扩展验证 | **通过（`scenarioBPassed: true`）** |

---

## 四、本地预览与线上同源说明

1. **本地预览服务**：运行 `npm run lab`（默认监听 `http://127.0.0.1:4329/`），底栏切换器可随时一键开关或加 `?clean=1` 纯净审阅。
2. **首页消息队列线上 Worker 衔接方案**：已在 `docs/refactor/19-homepage-bulletin-worker-design.md` 中完整定义 `workers/console` D1 `site_bulletins` 表结构、`dedupe_key` 批次幂等合并规则与管理台一键勾选「同步写入首页消息队列」开关；静态构建阶段由 `design-lab/src/data/loaders/bulletin.ts` 同构生成 `/api/site-bulletin.json` 兜底，未来切入线上时前端无需改版即可无缝消费实时队列。
3. **书室在线阅读防盗链说明**：线上 `library-files.telysta.com` 对浏览器原生链接下载（`?download=1`）返回 `200 attachment`（本地点击「下载 EPUB/PDF」100% 真实可用），对 JS `fetch()` 流式读取仅放行 `https://telysta.com` Origin；本地 `/library/read` 会友好提示并提供一键下载入口，合并上线后自动恢复流式阅读。
