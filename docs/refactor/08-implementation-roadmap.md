# 08 · 分阶段实施路线与独立 Design Lab 验收计划（修订版）

> **本阶段硬边界（Phase 2 Only）**：  
> 仅在独立 Git 分支 **`redesign/design-lab`** 上建设与验证独立的 `design-lab/` 原型环境。  
> **严禁修改任何生产页面（`src/pages/`、`src/layouts/`、`src/components/`）、数据库（D1）、Cloudflare Workers、R2 及现有业务 API。**

---

## 一、全项目四阶段总览

```mermaid
flowchart LR
  P1["Phase 1: 审计 · 访谈 · 艺术指导 · 方案\n(已完成并按10项要求修订)"]
  P2["Phase 2: 独立 Design Lab\n(分支 redesign/design-lab)\nP1核心视觉→P2四栏目→P3低保真\nChromium + WebKit + macOS Safari 验收"]
  P3["Phase 3: 生产前端分步重构\n(待 Phase 2 审定后单独批准)\n底座→导航→各栏目→全量回归"]
  P4["Phase 4: 后端增量与 PDF 适配器\n(逐项单独审批)\n头像(0010)·茶话会(0011)·pdf.js"]
  P1 --> P2 --> P3 --> P4
```

---

## 二、Phase 2 独立 Design Lab 分级交付范围（严格按优先级推进）

所有开发均在从 `main` 切出的独立分支 **`redesign/design-lab`** 上进行，通过 `npm run lab` 绑定 `127.0.0.1:4329` 本地运行。

### Priority 1（核心优先 —— 视觉与空间定调基座）
1. **五套完全独立的 Art Direction 对照台**（**严禁提前混合方向 I/II/III**）：
   - 方向 I（压印织理画册）· 方向 II（晨雾光廊）· 方向 III（白石星象圣堂）· 方向 IV（现代和纸文芸志）· 方向 V（漆夜入昼双极）；
   - **公平对比铁律**：五套方向强制使用**同一份真实内容数据、完全相同的视口尺寸（1440 / 1024 / 390px）与对齐的页面基准结构**，并支持一键切换与同屏对比截图。
2. **全局布局与可折叠左侧导航系统**：
   - 品牌主名实排测试（`Vademecum Telysta` / `Vademecum Telystae` + 现有酒红线条侧影 `telysta-first-star-selected.webp` + `Telysta` 艺术花体）；
   - 统一用户可见栏目命名：`Prologue / 扉页`、`Essays / 手记`（含 `Series / 编册`）、`Gallery / 画廊`、`Library / 图书室`、`Resources / 典藏室`、`Tea Salon / 茶话会`、`Links / 导览`（**内置 `Annals · 《龙冠枯荣》编年史 ↗` 独立直达入口与内容发现区**）、底部 `About / 见我` & `Console / 账户`；
   - 桌面 Expanded / Collapsed 平滑折叠态 + `<900px` 移动端抽屉；
   - 7 栏目色彩平滑过渡测试（含实际 WCAG 2.1 文字对比度自动检验）。
3. **四套四方连续背景纹样实验室（`/patterns`）**：
   - Pattern A（多层次菱形花窗）、Pattern B（压印布纹玫瑰，呼应参考图）、Pattern C（星轨切圆）、Pattern D（裁缝织经现代和纹）；
   - 每套均提供：① 单单元、② 4×4 无缝边界检验（含 Chromium + WebKit `-webkit-mask-image` 验证）、③ 全页实景叠加阅读检验、④ 跨栏目平滑变色检验。
4. **首页 OC 展示舞台 3 套创意原型（`/home`）**：
   - 复用仓库内真实 5 位角色 × 7 张 `1:2` 透明竖图（Telysta 默认出场 + 五角色轻切换席位）；
   - 呈现 3 套明显不同的构图与轻微演出（跨页裁切画册式 / 无框晨雾柔光式 / 圣堂拱窗破框星轨式），含轻视差、柔化融合与 `prefers-reduced-motion` 对比。

### Priority 2（第二优先级 —— 四大核心内容栏目高保真原型）
5. **`Essays` & `Series` 原型（`/essays`）**：发丝线编号索引表、7 分类无框筛选、专题查阅条与 `note.com` 级空气感文章页（`620–680px` 主栏 + 左侧粘性元信息/TOC + 浅色代码块）。
6. **`Gallery` 瀑布流原型（`/gallery`）**：复用 28 组真实作品封面构建纵向最短列 Masonry（不硬裁切、显式 `width`/`height`/`aspect-ratio` 预留防偏移）+ 暗底看图过渡预览 + **实测 CLS 指标验证**。
7. **`Library` 图书室原型（`/library`）**：锐角书架、中图法筛选条、书籍规格详情页与统一 Reader Shell 外壳（纸白/护眼暗色、字号、目录、书签、DRM 提示态与预留 `PdfAdapter` 视图）。
8. **`Resources`《元素法典》特藏典籍原型（`/resources`）**：**不复制腾讯文档视觉外观**，但完整落地其优秀信息组织原则——多级可折叠卷目大纲、跨卷全文检索、锚点精准跳转、结构化内容分组、呈现层自动识别的一键复制 Prompt/参数盒、修复后的扉页题记与 SHA-256 溯源。

### Priority 3（低保真交互线框 —— 社区与账户概念验证）
9. **`Tea Salon` 茶话会低保真原型（`/salon`）**：置顶通用留言簿 + 3–4 分类轻话题目录与楼层回复线框（纯静态示例数据，明确标注“原型演示，Phase 4 接入真实 D1”）。
10. **`Console` 账户与后台低保真原型（`/console-preview`）**：对比展示「普通注册用户视图（头像上传预览、昵称修改、设备管理）」与「唯一最高管理员 `weiser@telysta.com` 控制台视图」。

---

## 三、Phase 2 量化验收标准（Acceptance Criteria）

Phase 2 结束交付前，必须**全部满足**以下 7 项可核验标准（缺一不可）：

| 编号 | 验收维度 | 量化过关标准 |
| :--- | :--- | :--- |
| **AC-1** | **五方向公平独立展示** | 5 套 Art Direction 严格独立存在、未提前混血；使用完全相同的真实内容样本、页面基准结构与 `1440×900` / `1024×768` / `390×844` 三档视口生成全套截图供直接比对。 |
| **AC-2** | **双引擎 + macOS Safari 兼容** | 完成 Playwright **Chromium** 与 **WebKit** 双引擎自动化测试（覆盖 3 视口、折叠侧栏、键盘 Tab/Escape、`prefers-reduced-motion`、无横向溢出）；额外完成本机 **macOS Safari** 人工核查清单（重点验证 `-webkit-mask-image`、SVG 四方纹样接缝、透明 OC 羽化边缘、动画流畅度与竖排中文）。 |
| **AC-3** | **真实 WCAG 2.1 文字对比度** | 自动化脚本提取 5 套方向 × 各栏目的实际渲染 sRGB 色值，确保正文对比度 **`>= 4.5:1`**、大标题/次要元数据/UI 控件及 `:focus-visible` 焦点轮廓 **`>= 3.0:1`**（不单凭 OKLCH 明度假设）。 |
| **AC-4** | **Gallery 真实零 CLS 验证** | Gallery 瀑布流原型全部图片显式预留 `width`/`height`/`aspect-ratio`，通过 Playwright `PerformanceObserver` 实测首屏加载、图片解码与筛选切换累计 **`CLS < 0.01`（目标 `0.000`）**。 |
| **AC-5** | **四方连续纹样无缝校验** | 4 套原生 SVG 纹样在 Chromium 与 WebKit 的 `4×4` 放大视图下四边衔接零断线、零错位，背景视觉权重克制不干扰正文阅读。 |
| **AC-6** | **实际生产 Build 零泄漏校验** | 实跑 `npm run check`、`npm run check --prefix workers/console`、`npm run check --prefix workers/library-gateway` 全部通过；自动检查确认 `dist/`、`dist/sitemap.xml`、`dist/robots.txt` 与搜索索引中 **0 条 `design-lab` 路径/产物泄漏**，且 `git diff main -- src/ workers/` 为空（零生产代码改动）。 |
| **AC-7** | **命名与信息架构一致性** | 所有原型导航统一使用 `Essays`（保留 `/blog/` 路由说明）、`Library / 图书室`、`Tea Salon / 茶话会`、`Vademecum Telysta` 品牌试排，且 `Annals` 在侧栏与 `Links` 均具备独立入口与显著发现能力。 |

---

## 四、Phase 2 停止条件（Hard Stop Conditions）

满足以下任一条件时**必须立即停止并汇报等待你的明确决策**：

1. **正常完成停止点（主停靠门禁）**：P1 → P2 → P3 交付完毕且 AC-1 至 AC-7 全部通过，汇总多端截图（Chromium + WebKit + macOS Safari 核查结果）、对比度报告、Gallery CLS 实测报告与零泄漏 Build 证明提交给你审阅——**在你亲自选定最终 Art Direction、背景纹样与首页舞台前，绝不启动 Phase 3 生产重构**。
2. **范围越界硬红线**：任何需要修改 `src/` 生产页面、`workers/`、D1 表结构、R2 桶或业务 API 的诉求，一律记录到技术待办并停留在 Phase 2 边界之外，**禁止越界修改**。
3. **跨引擎阻塞停止点**：若在 Safari / WebKit 实测中发现 `mask-image` 四方平铺或特定动画存在不可接受的渲染缺陷，立即停止该视觉方案并给出替代实现（如内联 `<svg><pattern>` 或静态双份着色）的对比验证报告后再继续。

---

## 五、后续阶段概要（待 Phase 2 验收批准后再细化启动）
- **Phase 3（生产前端重构，仍于独立分支推进）**：解耦 `workers/console` 令牌 → 落地选定 Design Tokens 与 `DESIGN.md` → 全局左栏壳层 → Home → Essays & Series → Gallery → Library（一期统一流式外壳）→ Resources《元素法典》→ Links（含 Annals）& About → 全量回归与终验合入 `main`。
- **Phase 4（后端增量，逐项单独审批）**：Migration `0010`（全员自助头像，仅 `weiser@telysta.com` 最高管理员）→ Migration `0011`（茶话会真实 D1 后端）→ Library 二期按需懒加载 `pdf.js` 适配器。
