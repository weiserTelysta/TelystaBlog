# 23 · Stage 5.9：Resources 与 Series 编辑式视觉构图精修与验收报告

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **分支**：`redesign/design-lab`（严格隔离于 `design-lab/` 与 `docs/refactor/`；生产目录 `src/`、`workers/`、`public/`、`data/`、`infra/`、`astro.config.mjs`、`package.json` 零改动）  
> **关联文档**：[21-global-visual-review-and-refinement.md](21-global-visual-review-and-refinement.md)（全站视觉审阅与六大栏目差异化体系） · [22-media-design-system-and-stage58-closure.md](22-media-design-system-and-stage58-closure.md)（Stage 5.8 工程基线）
> **状态**：**PASS（Design Lab 阶段验收通过，待人工审阅确认；不进入生产迁移）**

---

## 一、核心问题审计（Stage 5.9 前现状）

在保留全站洛可可七栏目丝绸提花底纹、古典衬线字阶、无卡片细线秩序及六类语义媒体组件的前提下，对原首版（文档 20）真实浏览器截图审计发现两页均存在**「图文空间割裂、视觉重心分散」**问题：

1. **`/resources`（原 16 列 `3:8:5` 构图）**：
   - `互联网档案` 孤悬于远左（Cols 1–3），`元素法典` 与 `2022 年 · 四卷本` 浮于中轨上方，因 `justify-content: space-between; align-items: stretch;` 将 `进入档案` 强行压至 `356px` 高的底部基线，造成中轨内部出现约 `190px` 垂直断层，同时与贴在最右侧的 `237×356px` 封面之间形成超过 `300px` 的横向空白鸿沟。
   - 无封面条目（如场景 B 中的 `Vocaloid 调校与工程资料集`）在右侧渲染了一个与封面等大的 `3:4` 双线空框，空洞感明显。
   - 封面图片上残留 `1px` 细边框，与全站无默认相框的媒体展示原则存在轻微冲突。
2. **`/series`（原奇偶自适应 Lead Spread + 双列目录）**：
   - 仅因总条数（`9`）或筛选结果（`3` / `1`）为奇数，便将第 1 条强制展开为 `1040px` 全宽 Lead Spread，致使左侧简短文案与最右侧插画相隔约 `450px` 空白，视觉关系断裂。
   - 普通双列条目中 `N 篇` 单独飘在右上角插画上方；部分画作带有 `1px` 外框线，在白底原画四周形成生硬方框感。

---

## 二、定稿构图规范与局部实现

本轮严格限定修改 3 个 UI 文件及 2 个配套验证脚本，**零改动 13 项 Stage 5.8 受保护基线文件**，**零改动全站背景纹样、字体、Logo、导航与配色**，**零虚构文案、零卡片背景/阴影/卡纸**。

### 1. `Resources`：Compact Editorial Archive（紧凑编辑式档案）

- **修改文件**：`design-lab/src/components/ResourceCard.astro`、`design-lab/src/components/media/ResourceCover.astro`（`design-lab/src/pages/resources/index.astro` 保持 `1040px` 统一舞台中轴与 `x=298, y=72` 恒定标题坐标）。
- **桌面端（`1440×900`）**：
  - 有封面条目采用紧凑三轨：`grid-template-columns: 104px minmax(0, 520px) 198px; column-gap: 32px; justify-content: start; align-items: start; padding-block: 36px;`。
  - **视觉聚合**：分类（`104px`）紧贴标题左侧 `32px`；中轨取消 `space-between`，将标题（`clamp(1.65rem, 2.5vw, 2.05rem)`，实测 `32.8px`）、年代（`2022 年 · 四卷本`）、既有真实简介（`resource.description`，直接消费原数据，零捏造）与 `进入档案`（位于简介下方 `20px` 处，实测间距 `27px`）凝聚为单一稳定文字块。
  - **无框封面**：`ResourceCover.astro` 实测渲染 `198×297px`（原始 `495×743`，精确 `2:3` 无裁切、`border: 0`、`box-shadow: none`），距文字右侧仅 `32px`，并在 `1040px` 细线右侧自然留出 `154px` 透气余白，不再贴边孤悬。
  - **无封面条目（`.res-entry--coverless`）**：轨道调整为 `104px minmax(0, 600px) auto`，允许正文自然舒展至 `40em`；右侧呈现紧凑水平透明双细线活字印记（`.res-folio-imprint`：`84×32px`，双细线 + 菱钿直接浮于丝绸提花之上），彻底消除巨大空框。
- **平板端（`<= 1120px`，实测 `1024×768`）**：压缩为 `92px minmax(0, 1fr) 168px`（无封面 `92px minmax(0, 1fr) auto`），列距 `24px`，封面最大 `168×252px`。
- **移动端（`<= 720px`，实测 `390×844`）**：转为纯单列阅读流（分类 → 标题 → 年代 → 真实简介 → 自然比例无框封面 `max-width: min(54vw, 184px)` → `进入档案`）；无封面条目在移动端自动隐藏印记，保持干净单列文本节奏。

### 2. `Series`：True Two-Column Editorial Periodical Catalogue（纯粹双列编辑目录）

- **修改文件**：`design-lab/src/pages/series/index.astro`。
- **保留不变**：`Series` 主标题（`x=298, y=72`）、双细线分类导航账本（Taxonomy Ledger）、分类筛选与 `01 — 09` 动态编号区间完全保留并共享 `1040px` 统一中轴。
- **取消数组长度驱动的自动 Lead Spread**：
  - 彻底移除「可见条目数为奇数时自动把第 1 条拉宽为全宽展位」的逻辑。
  - 保留休眠态 `.series-row[data-featured='true']` 有界展位样式（`max-width: 760px; margin-inline: auto; grid-template-columns: minmax(0, 1fr) 176px; column-gap: 40px`），仅在未来真实数据明确声明精选意图时生效。
- **桌面端双列目录（`1440×900`）**：
  - 外层 `grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 56px;`（每列 `492px`）。
  - 单条内部自洽组合：`grid-template-columns: minmax(0, 1fr) 124px; column-gap: 24px; align-items: start; padding: 28px 0 32px;`。
  - 左侧文学内容块（`344px`）统一收束：`01 · 分类` → 标题（`20px` 宋体 `500`）→ 真实简介（`14.5px`）→ 篇数（`N 篇`），不再将篇数拆离至右上角。
  - 右侧视觉识别插画：`width: 124px`，`img` 采用 `max-width: 124px; max-height: 148px; border: 0; object-fit: contain;`，9 组竖幅/方幅/横幅原画全部零裁切、零拉伸（实测 `arDiff = 0.000`）。
  - **奇数末尾条目**：在 9 条全量、3 条 `人物与角色研究`、1 条 `代码与项目` 状态下，末条稳定保持标准 `492px` 宽度并自然对齐第 1 列，不强行拉宽。
- **平板端（`<= 1120px`，实测 `1024×768`）**：双列间距收紧为 `40px`，条目内部 `minmax(0, 1fr) 100px`（间距 `18px`，图限 `100×128px`），确保文字区充裕可读。
- **移动端（`<= 720px`，实测 `390×844`）**：转为纯单列纵向堆叠（文字块 100% 占满可用宽度，原比例画作置于文字下方 `max-width: min(44vw, 136px); max-height: 160px`），彻底避免小图挤压标题与简介。

---

## 三、双引擎实测与 Stage 5.8 零回归验证

### 1. Stage 5.9 专项几何与视觉验收（Chromium + Playwright WebKit）

| 验证场景 | Chromium 实测指标 | Playwright WebKit 实测指标 | 判定 |
| :--- | :--- | :--- | :--- |
| **`/resources` 场景 A（单条《元素法典》· `1440×900`）** | `h1=(298,72)` · `tax→title=32px` · `desc→img=32px` · `desc→action=27px` · 封面 `198×297px` (`border:0`) · 右留白 `154px` · 0 溢出 | 完全一致：`198×297px` (`border:0`)、`desc→img=32px`、`desc→action=27px` · 0 溢出 | **PASS** |
| **`/resources` 场景 B（2 条有封+无封混排 · `1440` & `390`）** | `verify-resources-scenario-b.mjs` 全量通过；无封 `Vocaloid` 印记 `84×32px`，详情页零污染；移动端无封隐藏印记 | 同源结构 0 溢出 | **PASS** |
| **`/resources` 场景 C（8 条异构混合 · `1440` & `390`）** | `5` 张自然封面 + `3` 枚轻量印记交替节奏自然，0 冗余筛选栏，0 溢出 | — | **PASS** |
| **`/series` 全量 9 条 / 3 条奇数 / 2 条偶数 / 1 条单列（`1440×900`）** | `leadCount=0` · 9/9 卡宽 `492px` · 9/9 插画 `border:0` & `arDiff=0.000`（竖 `84×148`、方 `124×118`、横 `124×94`）· 奇末对齐首列 · `01 — 09` / `01 — 03` / `01 — 02` / `01` 联动准确 | 全部 9 项渲染尺寸与 Chromium 像素级一致（`492px`, `arDiff=0.000`, `border:0`）· 0 溢出 | **PASS** |
| **平板 `1024×768` & 移动 `390×844` 响应式** | `/resources` 与 `/series` 双视口 0 横向溢出，移动端文字 100% 占宽无挤压 | 双视口 0 横向溢出，布局与 Chromium 一致 | **PASS** |

### 2. 自动化回归与生产隔离核验

| 验证套件 | 覆盖内容 | 结果 |
| :--- | :--- | :--- |
| **`npx astro build --root design-lab`** | 全量 47 个 Design Lab 静态路由构建 | **PASS**（379ms，0 错误） |
| **`node design-lab/verify/verify-resources-scenario-b.mjs`** | Resources 场景 B（2 条混排 + Vocaloid 详情隔离）与场景 C（8 条异构）+ 恢复纯净构建 | **PASS**（`scenarioBC_Passed: true, errors: []`） |
| **Stage 5.8 P1 双引擎回归（`stage58-p1-verify.mjs`）** | Codex `214/214`、Essays `42/42`、P1-1 灯箱焦点陷阱/ARIA、P1-2 20× 压力与幂等、P1-3 WebKit 抽屉 4 类书封、P1-4 冷加载 `#p0137`（`maxDocShift: 0.05–0.07px`） | **PASS**（Chromium & Playwright WebKit 零回归） |
| **`node design-lab/verify/run-p2-checks.mjs`** | 7 栏目暗纹、`h1` 坐标（`maxH1XDiff=0, maxH1YDiff=0`）、Series、Resources、Gallery、Library（含 `HTTP 200` 下载校验）、响应式与 Reduced Motion | **Series / Resources / Gallery / Library / Patterns / H1 / Responsive 全部 PASS**；仅 2 项既有历史 P2 断言（Prologue 文本检查 `阅读全文` 与 Essays 期望以 `（说了一些嘲讽的话）` 开头）与现行受保护文件 `index.astro` / `buildPostExcerpt` 存在历史口径差异，未改动受保护文件 |
| **生产主站完整性（`npm run typecheck && npm test`）** | 生产站 Astro + TypeScript 校验（287 文件）与 164 项单元测试 | **PASS**（`0 errors, 0 warnings`, `164/164 pass`） |
| **生产隔离检查** | `git diff -- src/ workers/ public/ data/ infra/ astro.config.mjs package.json package-lock.json` | **PASS（零改动）** |

> **附注**：`/series/[id]` 详情页（`design-lab/src/pages/series/[id].astro`）已于全站视觉精修（文档 21）同步移除封面 `1px` 细框（`border: 0`），与 `/series` 总览页无边框规范保持一致。
