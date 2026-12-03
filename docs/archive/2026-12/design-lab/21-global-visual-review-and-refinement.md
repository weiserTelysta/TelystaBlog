# 21 · 全站视觉设计审阅、Stage 5.9 空间构图精修与六大栏目差异化体系定稿

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **分支**：`redesign/design-lab`（严格隔离于 `design-lab/` 与 `docs/refactor/`；生产目录 `src/`、`workers/`、`D1`、`R2`、`astro.config.mjs` 零改动）  
> **品牌硬约束**：7 幅独立绘制的洛可可连续丝绸提花纹样（`rococo-filigree` / `camellia` / `trellis` / `lily` / `acanthus` / `celestial` / `porcelain`）、`damask-silk.css` 双层浮雕显色、Logo B、古典宋体与西文衬线体系 **100% 完整保留，无任何弱化、模糊或实心色块遮挡**。

---

## 一、全站共性问题诊断与分阶段优化矩阵

基于对全站 12 个核心路由真实源码、实时 DOM 盒模型与 `1440×900` / `1024×768` / `390×844` 渲染结果的系统排查，共识别出四类跨页面共性问题，并按影响权重分三阶段完成精修：

### 1. 四项共性症结
1. **图文空间离散（Stage 5.9 核心痛点）**：早期 `Resources` 采用满铺 16 列 `3:8:5` 并将书封 `flex-end` 贴死画布最右端（`x = 1338`），同时用 `justify-content: space-between` 将「进入档案」压到底角，造成分类距标题 `130px`、年代距操作 `249px`、文字距书封 `450px` 的三处断层；`Series` 则因 `visible.length % 2 === 1` 机械拉宽首条，产生 `467px` 图文鸿沟。
2. **局部残留实心卡片遮罩与多余图片边框**：
   - `/resources/quintessence/` 的四卷入口（`.volume-card`）与 `/system` 的字标展台（`.logo-specimen__stage`）残留半不透明浅白底色，局部遮挡了洛可可丝绸提花；
   - `ResourceCover.astro`、`series/index.astro`、`series/[id].astro` 及首页 `.daily-book__cover` 残留 `1px` 图片框或 `76×108` 衬底盒。
3. **部分单列页面视觉重心左偏**：`/essays` 与 `/about` 的 `660px–680px` 内容区直接贴靠 `1040px` 舞台最左缘，导致画布右侧约三分之一长期悬空；`/resources/quintessence/` 则因 `820px` 独立居中导致左轴相对 `/resources` 右跳 `100px`。
4. **系统规范页与主站标题体系脱节**：`/system` 与 `/patterns` 仍使用旧版 `.canvas-wide` 与 `37.6px` 标题，且 `/system` 首节仍展示已废弃的早期三方案切换按钮。

---

## 二、六大内容栏目的差异化编辑构图母型（拒绝统一套模板）

全站共享统一的**品牌骨骼**（锁定于 `x = 298, y = 72` 的 `.lab-page-title` 主标题、`1040px` `.lab-stage` 内容中轴、克制 `1px` 细线秩序、无边框自然比例媒体、7 栏专属洛可可提花），但每个栏目均依据自身内容属性采用独立的编辑构图：

| 栏目 | 专属丝绸暗纹 | 编辑构图母型 | 核心空间与图文关系设计 |
| :--- | :--- | :--- | :--- |
| **Prologue (`/`)** | `rococo-filigree` | **7:5 个人书简序厅 + 双栏消息账本** | 首屏左侧自序配右侧边缘柔光羽化的五角色立绘呼吸切换；中部左置单篇最新随笔（保留正文首段原话、无多余引导按钮）与右侧 5 行跨栏目重要更新消息队列；底部配**无边框、零衬底**自然比例三书推荐。 |
| **Essays (`/essays`)** | `rococo-camellia` | **居中舒朗编年手稿流** | 双细线顶栏统合分类筛选与年份跳转；正文采用居中的 `680px` 纯文字阅读流（与文章详情页阅读中轴一致，消除原版右侧大片留空偏斜），每篇整卡可点，以三级字阶（宋体标题 → 两行正文首段原话 → 安静发布日期）建立呼吸。 |
| **Series (`/series`)** | `rococo-trellis` | **双列编辑式专题文艺刊物** | 取消基于数组奇偶数的全宽首条展开；双列（列距 `56px`）内部采用 `minmax(0, 1fr) 124px`（间距 `24px`），将「序号·分类 + 标题 + 简介 + 篇数」收拢为左侧完整文字块，紧邻右侧无边框原比例画作（竖轴、方幅、横幅各自舒展）；奇数末条自然对齐首列；`390×844` 手机端彻底转为单列纵向排布，绝不挤压标题。 |
| **Resources (`/resources`)** | `rococo-celestial` | **三轨紧凑数字档案目录** | 单列全宽细线分隔，条目内采用 `104px minmax(0, 520px) 198px`（间距 `32px`）左起内聚构图：分类与标题首行对齐，「标题 → 年代卷数 → 真实馆藏摘要 → 进入档案」自然顺接，右侧 `198px` 无边框书封紧邻文字而非孤悬最右端；无封面条目采用 `84×32px` 横向全透明双细线菱钿题签并允许文字区自然展宽。详情页四卷入口亦改为全透明细线卷目账本。 |
| **Gallery (`/gallery`)** | `rococo-lily` | **自然比例三列瀑布流展厅** | 双细线作品类型栏定界，下方三列最短列均衡瀑布流预设原图 `aspect-ratio`（首帧零位移、零裁切、零相框）；点击进入按单组套图隔离的深色灯箱，支持 SVG 图标原图下载及滚轮/键盘完整交互。 |
| **Library (`/library`)** | `rococo-acanthus` | **双层档案袋分类书室** | 还原露出双书封的一级中图法学科档案袋（首屏前 16 袋 `eager` 直出）与二级细分类书单钻取，配完整面包屑、快捷分类抽屉、阿坎瑟斯提花详情抽屉及 `HTTP 200` 真实电子书下载。 |
| **About & System** | `rococo-porcelain` / `filigree` | **书末版权名录 & 视觉规范总览** | `/about` 采用上方个人自述 + 下方 `7:5` 双栏名录（「往来与联络」细线账本 + 「旗下子站与空间」推介）；`/system` 与 `/patterns` 统一接入 `.lab-stage` 大标题坐标并移除全部实心展台底板。 |

---

## 三、涉及修改与维护的核心文件清单

- **首页与随笔数据层**：`design-lab/src/data/loaders/posts.ts`、`design-lab/src/pages/index.astro`、`design-lab/src/pages/essays/index.astro`
- **专题目录与详情**：`design-lab/src/pages/series/index.astro`、`design-lab/src/pages/series/[id].astro`
- **档案目录、详情与媒体**：`design-lab/src/pages/resources/index.astro`、`design-lab/src/pages/resources/[slug]/index.astro`、`design-lab/src/components/ResourceCard.astro`、`design-lab/src/components/media/ResourceCover.astro`、`design-lab/src/data/loaders/resources.ts`
- **画廊、书室、关于与系统规范**：`design-lab/src/pages/gallery.astro`、`design-lab/src/components/media/GalleryImage.astro`、`design-lab/src/pages/library/index.astro`、`design-lab/src/pages/about.astro`、`design-lab/src/pages/system.astro`、`design-lab/src/pages/patterns.astro`
- **多引擎自动化验收套件**：`design-lab/verify/run-p2-checks.mjs`、`design-lab/verify/verify-resources-scenario-b.mjs`

---

## 四、真实浏览器多引擎验收门禁

1. **Impeccable 机械反模式扫描**：全站 13 个受检页面/组件 **0 硬性违规（Hard violations: 0）**。
2. **Chromium + WebKit（Safari 内核）双引擎回归**（`run-p2-checks.mjs`）：
   - 全站主栏目顶部 `<h1>` 像素坐标严格锁定 `x = 298, y = 72`（`maxH1XDiff = 0px, maxH1YDiff = 0px`）；
   - `1440×900`、`1024×768`、`390×844` 三视口零横向溢出、零控制台报错、`prefers-reduced-motion` 过渡归零；
   - 图片无多余边框（`framelessCover: true`），卡片容器零实心遮罩（`zeroCardBg: true`）。
3. **Resources 场景 A / B / C 扩展性验证**（`verify-resources-scenario-b.mjs`）：1 条、2 条（含无封面 `Vocaloid` 紧凑题签）、8 条混排均通过，测试结束后自动恢复纯净单资源构建产物。
