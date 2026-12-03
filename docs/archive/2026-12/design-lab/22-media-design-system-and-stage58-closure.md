# 22 · Telysta Media Design System 落地与 Stage 5.8 工程缺陷闭环报告

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **分支**：`redesign/design-lab`（严格隔离于 `design-lab/` 与 `docs/refactor/`；生产目录 `src/`、`workers/`、`public/`、`data/`、`infra/`、`astro.config.mjs`、`package.json` 零改动）  
> **状态**：**Stage 5.8 PASS（Design Lab 稳定工程基线）**  
> **测试引擎说明**：双引擎验证由 **Chromium** 与 **Playwright 内置 WebKit** 执行；不替代生产迁移前的真实 macOS/iOS `Safari.app` 人工抽检，本阶段不进入生产迁移。

---

## 一、Telysta Media Design System 核心架构（Stages 5.1–5.7）

遵循核心设计原则：**「统一技术规范，不统一视觉表现；图片虽在技术上都是 `<img>`，但在设计上并非同一种内容。」**

### 1. 六类语义媒体组件与样式层

| 语义类型 | 组件 / 样式入口 | 设计职责与比例策略 | 装裱与边框规则 |
| :--- | :--- | :--- | :--- |
| **文章插图（ArticleImage）** | `design-lab/src/components/media/ArticleImage.astro` · `.t-media--article` | 正文自然阅读节奏；桌面柔性限高 `min(82svh, 760px)`，移动端 `<=640px` 解除限高按可用宽度自然展示，点击打开共享灯箱 | 无默认卡纸、无阴影、无裁切；小图不拉伸 |
| **元素法典卷册图版（CodexPlate）** | `design-lab/src/components/media/CodexPlate.astro` · `.t-media--codex` | 资料完整性与清晰度优先；放宽柔性限高至 `min(92svh, 1180px)`，移动端无压扁，支持点击灯箱 | 零边框、零阴影、完整纵横比 |
| **画廊作品（GalleryImage）** | `design-lab/src/components/media/GalleryImage.astro` · `.t-media--gallery` | 自然比例三列瀑布流（Masonry），严禁固定比例容器叠加 `object-fit: cover` 假装展示原图 | 零外框、零裁切；单组作品独立隔离灯箱 |
| **资源封面（ResourceCover / ResourceHero）** | `design-lab/src/components/media/ResourceCover.astro` · `ResourceHero.astro` | 完整保留原始纵横比（如《元素法典》`495×743` 2:3 竖幅），无封面资源使用轻盈透明活字印记而非灰盒/大空框 | 零默认边框、零白底卡纸、零阴影 |
| **人物立绘（PortraitImage）** | `design-lab/src/styles/media.css`（`.t-media--portrait`） | 首页柔光羽化 5 角色立绘切换舞台，保留透明底竖幅完整形制 | 零框线、柔化边缘融入洛可可丝绸底纹 |
| **书室书封与界面截图（BookCover / Screenshot / DarkPlate）** | `design-lab/src/styles/media.css`（`.t-media--book-cover` / `.t-media--screenshot` / `.t-media--dark-plate`） | 书封在书卡（`68×96`）与抽屉（`108×154`）内 `contain` 零裁切；浅色 UI 截图保留极淡 `1px` 边界区分；白色透明 SVG 标识自动归入深底展板（`.t-media--dark-plate`） | 仅针对语义需要的截图与深底展板保留必要光学托底 |

### 2. 共享 PhotoSwipe 灯箱接口（实际源码核实）

- 唯一实现：`design-lab/src/scripts/lightbox.ts` + `design-lab/src/styles/lightbox.css`（封装 `photoswipe@5.4.4`）。
- 实际导出函数（严格保留原名，历史文档曾提及的 `bindArticleLightbox` 已由 `bindZoomLightbox` 统一承担）：
  - `bindGalleryLightbox(grid, allItems)`：仅由 `design-lab/src/pages/gallery.astro` 调用。
  - `bindZoomLightbox(container)`：由 `essays/[slug].astro`、`resources/[slug]/index.astro`、`resources/[slug]/[volume].astro`、`system.astro` 四页共享调用。

---

## 二、Stage 5.8 · P1 工程缺陷闭环修复

Stage 5.7 独立验收共检出 4 项 P1 阻塞缺陷，Stage 5.8 在严格保留视觉设计成果的前提下完成根因闭环修复：

| 缺陷编号 | 根因摘要 | 定向修复方案 | 关键文件 |
| :--- | :--- | :--- | :--- |
| **P1-1：共享灯箱焦点陷阱与模态 ARIA** | PhotoSwipe 5.4.4 原生仅设 `role="dialog"`，未设 `aria-modal="true"` / `aria-label`，且不拦截 `Tab`/`Shift+Tab` 循环，也不隔离背景 DOM。 | 在 `afterInit` 写入完整模态 ARIA；增加捕获阶段 `trapModalTabKey` + `attachFocusInGuard`；打开时通过 `acquireModalEnvironment` 对背景直系节点施加 `inert` 与 `aria-hidden="true"`，关闭时先解除隔离再精准恢复触发按钮焦点（关闭原生 `returnFocus` 防竞争）。 | `design-lab/src/scripts/lightbox.ts` |
| **P1-2：灯箱重复初始化幂等与滚动锁防残留** | 多次调用会在同一容器重复绑定点击监听并叠开双实例，后一个实例捕获到 `overflow: hidden` 导致全部关闭后永久锁死页面滚动。 | 引入 `WeakMap` 登记表 + `AbortController` 返回幂等 `cleanup()`；将 `activeViewer` 提升为模块级单实例守卫；滚动锁改为引用计数（`modalLockDepth` 仅在 `0→1` 锁定、`1→0` 恢复原值）。 | `design-lab/src/scripts/lightbox.ts` |
| **P1-3：WebKit 书籍抽屉高瘦书封裁切 38px** | `.t-media--book-cover` 原为一维 `display: flex`，在 WebKit 点击已缓存书封卡片打开 `<dialog>.showModal()` 时交叉轴 `max-height: 100%` 无法反传至主轴宽度，导致 `270×480` 封面渲染为 `108×192px` 并被底部裁去 `38px`。 | 升级为二维定轨 `display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr);` + `img { min-width: 0; min-height: 0; max-width: 100%; max-height: 100%; object-fit: contain; }`，同步更新卡片/抽屉/阅读器对齐属性；无浏览器私有 hack。 | `design-lab/src/styles/media.css`、`library/index.astro`、`library/read.astro` |
| **P1-4：固有尺寸缺失与冷加载锚点 CLS 漂移** | Codex 214 张图版与 Library 1,000 张唯一书封缺少宽高元数据；且 `width: auto; height: auto` 在 `fit-content` 内使未加载懒图坍塌为 `0×0px`，导致冷加载 `/resources/quintessence/1/#p0137` 产生大幅位移。 | 实测真实二进制图片头与 SVG `viewBox` 生成构建期只读表 `media-dimensions.json`（214 Codex + 4 Essay 增补 + 1,000 Library = **1,218/1,218 零缺失**）；`posts.ts` 优先复用 `cdn-assets.json`；`media.css` 对 `img[data-intrinsic]` 采用纯 CSS 数学预占位（加载前后渲染尺寸误差 `0.00px`），冷加载 `#p0137` 文档漂移降至 `0.05–0.19px`。 | `media-dimensions.json`、`media.css`、`quintessence.ts`、`CodexPlate.astro`、`ArticleImage.astro`、`posts.ts`、`library.ts`、`library-catalog.json.ts`、`library/index.astro`、`library/read.astro`、`index.astro` |

---

## 三、受保护基线文件清单（13 项，后续阶段不得破坏）

1. `design-lab/src/scripts/lightbox.ts`
2. `design-lab/src/styles/lightbox.css`
3. `design-lab/src/styles/media.css`
4. `design-lab/src/data/media-dimensions.json`
5. `design-lab/src/data/loaders/quintessence.ts`
6. `design-lab/src/components/media/CodexPlate.astro`
7. `design-lab/src/components/media/ArticleImage.astro`
8. `design-lab/src/data/loaders/posts.ts`
9. `design-lab/src/data/loaders/library.ts`
10. `design-lab/src/pages/api/library-catalog.json.ts`
11. `design-lab/src/pages/library/index.astro`
12. `design-lab/src/pages/library/read.astro`
13. `design-lab/src/pages/index.astro`

---

## 四、量化验收结果（Chromium + Playwright WebKit）

| 验证维度 | 实测结果 | 判定 |
| :--- | :--- | :--- |
| **P1-1 模态 ARIA / Tab 循环 / 三种关闭焦点恢复** | Chromium & WebKit：16/16 `Tab`/`Shift+Tab` 留在灯箱内；Esc / 关闭钮 / 背景点击均精准还原焦点、清除 `inert`、`overflow=""` | **PASS** |
| **P1-2 3× 重复初始化 / 20× 压力开关 / 清理重绑 / DOM 重挂载** | Chromium & WebKit：同一 `cleanup` 引用、单实例守卫（`1 → 0`）、20/20 无残留、移动端触摸零滚动漂移 | **PASS** |
| **P1-3 书籍抽屉 4 类书封（高瘦 / 竖版 / 方形 / 横版 · 桌面+移动）** | Chromium & WebKit（含已缓存点击打开）：高瘦 `270×480 → 86.6×154.0`（`clipped: false, arDiff: 0`），4/4 零裁切 | **PASS** |
| **P1-4 固有尺寸与冷加载 `#p0137` CLS** | Codex `214/214`、Essays `42/42`、Library `1,000/1,000` 精准匹配；冷加载 `#p0137` 桌面漂移 `0.05–0.08px`、移动漂移 `0.07–0.19px` | **PASS** |
| **7 页 × 8 边界视口全量回归**（`1241/1240/901/900/641/640/390/320px`） | Chromium `0/56` 横向溢出、Playwright WebKit `0/56` 横向溢出；`641→640px` 限高切换精确 | **PASS** |
