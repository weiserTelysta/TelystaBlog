# 07 · 技术架构方案、成本利弊与后端扩展提案

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> 约束声明：本阶段仅输出方案设计与影响评估，**不修改**数据库（D1）、Cloudflare Workers、R2 桶结构及现有生产业务 API；涉及后端迁移与新依赖的条款须待用户单独批准后方可实施。

---

## 1. 现有架构零破坏保护（Cloudflare & Astro 边界）

### 1.1 解耦 `workers/console` 共享样式（阶段三首要前置步骤）
- **现状问题**：`workers/console/scripts/prepare-assets.mjs` 直接复制 `src/styles/tokens.css` 并打包 `src/components/starfield/*`，而 `workers/console/public/style.css` 硬编码暗色面板。
- **方案**：在动主站 CSS 之前，将当前深色令牌抽离为 `workers/console/public/console-tokens.css`（并保留 `starfieldRuntime.ts` 供控制台按需引用，主站浅色页不再加载星空脚本）。
- **收益**：主站视觉彻底革新时，`workers/console` 43 项测试与线上后台零风险；后续等公开站定调后，再按同一设计语言对 Console 做视觉收口。

### 1.2 字体与 Shiki 代码高亮适配
- **Web 字体**：复用现有构建时 [scripts/web-fonts.mjs](file:///Users/weiser/Code/TelystaBlog/scripts/web-fonts.mjs)，按最终选定的艺术方向扩展自托管拉丁字体（如 `Cormorant Garamond` / `Plus Jakarta Sans` / `IBM Plex Mono` / `Cinzel` / `MonteCarlo`），单字重 WOFF2 控制在 `20–50 KiB`；中文正文采用系统高质量宋体/黑体回退栈，仅对固定展示字（如竖排题辞、导航短语）做构建时 WOFF2 子集化。
- **代码块（Shiki）**：[astro.config.mjs](file:///Users/weiser/Code/TelystaBlog/astro.config.mjs#L38-L40) 当前使用 `github-dark-high-contrast`。切入浅纸主世界后，将 Shiki 主题升级为纸感浅色主题（如 `rose-pine-dawn` 或 `vitesse-light`），若采用双主题则用 Shiki `themes: { light, dark }` 原生双主题变量。

---

## 2. 四大核心高复杂度模块技术方案与利弊评估

### 2.1 Gallery 真正瀑布流 Masonry（28 组作品，支持不同比例）
- **现状**：`ResourceExplorer.scss` 为等高行式 flex 布局（非纵向瀑布流）。
- **方案对比**：

| 方案 | 原理 | 优点 | 缺点 |
| :--- | :--- | :--- | :--- |
| **A. CSS `columns` 多列** | `column-count: 3 / 2 / 1` + `break-inside: avoid` | 零 JS、极轻 | 阅读顺序从上到下而非从左到右，筛选切换时视觉跳动明显 |
| **B.（推荐）轻量 JS 最短列分配 + 已知宽高比防 CLS** | 服务端/构建时已持有每张封面的精确 `width / height`（`aspect-ratio`），客户端按视口列数（1440px 3–4 列 / 1024px 2–3 列 / 390px 1–2 列）将作品依次分配到当前累计高度最短的列；无 JS 时优雅回退 CSS Multi-Column | **自然从左到右时序阅读**、不同比例原貌呈现不硬裁切、结合已知 `aspect-ratio` 做到 **0 CLS**、无重型第三方库 | 需约 40 行轻量列布局 React 逻辑（并响应 `ResizeObserver`） |

- **交互保留**：点击继续打开深底 PhotoSwipe 5.4.4 看图器（保留键盘焦点陷阱、滚轮切换、原图下载与点赞）。
- **零 CLS 工程与实测要求**：
  - 每张画廊项在静态 HTML 渲染时必须输出真实 `width`、`height` 与 CSS `aspect-ratio` 占位（结合已有的 `src/generated/cdn-assets.json` 精确尺寸），防止图片异步解码撑开列高；
  - 筛选切换与懒加载解码期间，由 Playwright 注入 `PerformanceObserver({ type: 'layout-shift', buffered: true })` 实测累计位移，验收门禁为 **`CLS < 0.01`（目标 `0.000`）**，不得只凭目视宣称零偏移。

---

### 2.2 Library 图书室统一在线阅读器（1,095 本藏书，方案 C：统一架构、分步插拔）
- **完整格式核对（1,095 册闭合对账）**：
  - **公开 1,027 册**：EPUB **529** · PDF **448** · AZW3 **26** · MOBI **24**；
  - **受保护 68 册**：其中 `J` 艺术/漫画类 **65 册经 `docs/library.md` 核对全为 EPUB**；其余 **3 册**（`D` 类 1 册、`K` 类 2 册）在公开 Git 中为 `privateStub: true` 存根，其精确格式存于离线 `.library-private/catalog/`（本机工作区不含该私有目录），生产迁移前须对照私有清单补齐；
  - **AZW3 / MOBI 实查与 DRM 边界**：[readerKindle.ts](file:///Users/weiser/Code/TelystaBlog/src/lib/ebooks/readerKindle.ts) 基于 Foliate `mobi.js`（支持 MOBI6 / KF8 / Combo 双格式 + DOMPurify + `<iframe sandbox="allow-same-origin">`），**但不包含任何 DRM 解密逻辑**（`PALMDOC_HEADER.encryption !== 0` 时会解析失败；且不支持老式 `TEXtREAd` / KFX）。升级 Reader Shell 时应显式检测加密标记，对受 DRM 保护文件给出清晰的下载引导，并在 WebKit / Safari 中专项验证 `DecompressionStream('deflate')` 与多列分页精度。
- **统一架构设计**：
  ```text
  Unified Reader Shell (read.astro + readerClient.ts)
    ├── 统一工具栏（返回、书名、格式切换、目录抽屉、页码/进度条、字号/缩放、纸白/暖黄/夜读主题、书签、全屏）
    ├── 本地阅读状态层（localStorage 按 bookId 持久化：上次位置 CFI/页码、书签列表、主题与字号偏好）
    └── Format Adapters（统一 ReaderView 契约）
          ├── [一期重构] EpubAdapter (epubjs + DOMPurify 沙箱)
          ├── [一期重构] KindleAdapter (Foliate mobi.js + DOMPurify 沙箱)
          ├── [一期预留] PlainText / MarkdownAdapter（若未来入库 TXT/MD 零侵入接入）
          └── [二期专项] PdfAdapter（按需动态 import pdfjs-dist，保留浏览器原生/下载兜底）
  ```
- **二期 `pdf.js` 接入成本与对策**：
  - 依赖增量约 `400–600KB`（仅在打开 PDF 时懒加载，**零影响主站其他 1,577 页首屏**）；
  - 需把 `pdf.worker.mjs` 与中文 CMap 资源静态托管至 `public/` 或 R2，避免中文 PDF 缺字；
  - 继续复用 `library-gateway` 现有的 HTTP Range 流式分片加载与 Cookie 鉴权，并限制同时渲染的 Canvas 页数（当前页 ±2）防大扫描本内存溢出。

---

### 2.3 Resources 《元素法典》特藏数字典籍馆（摒弃腾讯文档）
- **现状与核心发现**：
  - 4 卷共 3,196 块、213 个标题、214 张 R2 插图、92 条原件批注、148 条编者注；构建时按不可变 SHA-256 校验拉取 JSON。
  - 现有 [ArchiveReader.astro](file:///Users/weiser/Code/TelystaBlog/src/components/archive/ArchiveReader.astro) 两处可**纯前端无损升级**（无需改动上游固定 SHA-256 档案包！）：
    1. 修复 `colophonBlocks` 索引阈值（原 `<= 12` 因原件空段跳过，改为扫描到首个正式 `heading` 之前且过滤空段），把重复机械的 DOCX 封面声明收纳为精致的**版本扉页题记**；
    2. 在呈现层识别连续的 `正面tag：` / `反面tag：` / `参数：` 段落模式，自动升级为**等宽字体的规范咒语/参数盒 + 一键复制按钮**（点击复制并给出轻量状态反馈），把《元素法典》从“大段密排普通文字”蜕变为真正好用且有收藏质感的**特藏数字魔导典籍**。
- **优秀信息组织原则保留（去其在线文档皮，取其知识检索骨）**：
  - **多级目录与快速过滤**：可折叠左侧四卷 × 213 条 H2/H3 层次大纲抽屉，支持按法术名称即时过滤；
  - **全文跨卷检索与锚点跳转**：构建时生成轻量跨卷搜索索引（`quintessence-index.json`，收录 213 条魔法标题、作者署名、正面/反面提示词片段与精确 `#pXXXX` 段号锚点），支持毫秒级搜索与跨卷精准跳转高亮；
  - **结构化内容分组**：将每条魔法词条按「词条题头 → 效果样图组 → 作者署名与评注 → 正/反面 Prompt 与参数盒（等宽字体 + 一键复制 + 状态提示）→ 可折叠编者注/原件批注」清晰分组，视觉完全服从 Telysta 典藏出版美学；
  - **特藏保存溯源**：底部保留版本日期、固定 SHA-256 校验和与原件 DOCX 下载。

---

### 2.4 Console 全员自助资料（头像 + 昵称）与轻话题沙龙（后端扩展提案）
> **状态：提案待审（本轮不执行任何 D1 迁移或 Worker 修改）**

#### A. Console 全员自助账户 + 唯一超级管理员
- **已就绪能力（审计证实）**：
  - 公开注册、登录、密码找回、邮箱验证、登录设备（Session）管理已完整上线；
  - `GET/PATCH /console/api/profile` 已支持所有登录用户修改昵称（`displayName`）；
  - 最高管理员已由数据库级约束 `CHECK(role != 'admin' OR email = 'weiser@telysta.com')` 与 `permissions.ts` 严格唯一锁定。
- **需新增的最小后端能力（未来 Migration `0010`）**：
  - **D1**：`ALTER TABLE users ADD COLUMN avatar_key TEXT;`
  - **API**：新增 `PUT /console/api/profile/avatar` 与 `DELETE /console/api/profile/avatar`，向**所有已验证正常账户（含 `viewer`）**开放：
    - 复用 `uploads.ts` 的文件头魔数校验（仅允许 PNG / JPEG / WebP），单文件严格限 `<= 2 MiB`，按用户每日限频（如 5 次/日）；
    - 上传至已有公开 R2 桶 `MEDIA_BUCKET`（路径 `user-avatars/{userId}/{uuid}.{ext}`，`Cache-Control: public, max-age=31536000, immutable`），替换时删除旧头像对象并写入 `audit_events`；
    - `sessionView()`、`/api/profile`、`/api/comments` 及未来沙龙接口自动附带 `avatarUrl`，未设置头像者回退优雅的文字首字母章。
  - **Console 前端**：普通用户登录后直接进入简洁的「个人账户中心」（头像上传/裁剪预览、昵称修改、密码与设备管理）；**仅当服务端验证为 `weiser@telysta.com`（`role === 'admin'`）时**才加载并呈现全站管理工作台（文章、系列、画廊、书目、沙龙/评论审核、用户权限与备份）。

#### B. 轻话题沙龙（Salon / 讨论区，未来 Migration `0011`）
- **为什么不复用 `documents` 表**：`documents` 表与 Git 仓库文件强同步且受限于 `kind IN ('post','ebook','gallery','score','config')`，沙龙话题属于纯社区动态内容，独立建表最干净安全。
- **最小 D1 数据模型**：
  - `salon_topics`：`id`, `author_id → users(id)`, `category`（`guestbook` 留言板 / `chat` 随谈 / `reading` 读书与影 / `creation` 创作与图）, `title`（`<=120` 字）, `body`（`<=8000` 字）, `is_pinned`, `is_locked`, `state`（`visible|hidden|deleted`）, `reply_count`, `last_reply_at`, `created_at`, `updated_at`。预置 1 条永久置顶「通用留言板」主题帖。
  - `salon_replies`：`id`, `topic_id → salon_topics(id)`, `author_id → users(id)`, `parent_id`（支持 2 级回复）, `body`（`<=4000` 字）, `state`, `created_at`, `updated_at`。
- **API 与安全风控**：
  - 路由挂载于现有 `workers/console`（`/console/api/salon/topics` 及 `/replies`），无需新建 Worker；
  - 读取对所有访客开放（匿名可读），发帖/回复需已验证邮箱登录态，复用现有原子滑动窗口频控（发帖如 5 次/小时，回复复用 10 次/分钟），前端严格纯文本渲染杜绝 XSS；
  - 置顶、锁帖、隐藏/删除仅限 `admin`（`weiser@telysta.com`）与受托审核角色执行，并纳入 Console 统一审核面板。

---

## 3. 独立 Design Lab 的零泄漏隔离架构

为确保阶段二的所有视觉探索、5 套艺术方向与 4 套四方纹样**既能复用仓库真实 OC 立绘与内容样本进行真机 Chromium 交互验收，又绝对不可能污染生产构建与线上站点**，采用仓库已有先例（`scripts/preview-local-archive.mjs`）验证过的**独立 Astro Root 方案**：

```text
design-lab/                    ← 完全独立于 src/ 之外
├── astro.config.mjs           ← root: './design-lab', outDir: '../.tmp/design-lab-dist'
│                                Vite server.fs.allow: ['..'] + alias '@site' -> '../src'（只读）
├── tsconfig.json              ← 独立类型配置，根目录 tsconfig.json 显式 exclude ["design-lab"]
└── src/
    ├── layouts/LabShell.astro ← 实时切换：5 套艺术方向 × 4 套四方暗纹 × 7 栏目色相 × 侧栏折叠
    └── pages/
        ├── index.astro        ← Art Direction 总览与首页 3 套 OC 舞台实景演出对比
        ├── patterns.astro     ← 4 套四方连续 SVG 纹样：单元 + 4×4 无缝检验 + 全页实景 + 变色
        ├── blog.astro         ← Blog 编目表 + note.com 级空气感文章页原型
        ├── gallery.astro      ← 真实瀑布流 Masonry + 暗底看图过渡原型
        ├── library.astro      ← 书室书架 + 统一阅读器外壳原型
        ├── resources.astro    ← 《元素法典》特藏典籍馆原型（含一键复制 Prompt 块）
        ├── salon.astro        ← 轻话题沙龙（置顶留言板 + 话题目录）与账户资料原型
        └── motion.astro       ← Motion Tokens 与无障碍 reduced-motion 实测台
```

### 七重生产零泄漏保险与实际 Build 校验命令
1. **Git 独立分支隔离**：所有 Phase 2 工作在独立分支 **`redesign/design-lab`**（从 `main` 检出）上推进，绝不污染 `main` 分支历史；
2. **源码根路径隔离**：`design-lab/` 位于 `src/` 之外，根目录 `astro build` 只编译 `src/pages/`，实验室页面物理上不可能进入 `dist/`；
3. **SEO 与爬虫白名单隔离**：`scripts/sitemap.mjs` 与 `src/pages/robots.txt.ts` 仅读取 `dist/` 白名单（`isDiscoverablePath`），不会纳入实验室路径；
4. **Cloudflare Pages / GitHub Pages 产物隔离**：双方 CI/CD 均执行 `npm run check` 且仅发布 `dist/`；
5. **内容校验与字体子集隔离**：`scripts/web-fonts.mjs`、`scripts/validate-content.ts`、`workers/console/scripts/prepare-assets.mjs` 均只扫描 `src/` 与 `src/content/`；
6. **类型检查与运行时隔离**：根 `tsconfig.json` 显式排除 `design-lab`；`npm run lab` 仅监听 `127.0.0.1:4329` 回环地址，所有原型页强制 `<meta name="robots" content="noindex, nofollow">`；
7. **临时文件 Git 忽略**：Design Lab 构建产物与多端截图全部写入 `.tmp/design-lab-*`（已在 `.gitignore` 中忽略）。

**强制自动化零泄漏 Build 验证（Phase 2 验收必跑）**：
- 执行生产级全量构建：`npm run check` + `npm run check --prefix workers/console` + `npm run check --prefix workers/library-gateway`；
- 自动断言扫描产物：`dist/` 目录内不得存在任何 `design-lab` 文件或路径，`dist/sitemap.xml`、`dist/robots.txt`、`dist/blog/search-index.json`、`dist/ebooks/search-index.json` 均不含任何 `design-lab` 字符串，且 Cloudflare Pages 发布目录 `dist/` 与基线页面数（1,578 页）完全一致。

---

## 4. Safari / WebKit 专项兼容性工程规范（回应审核要求 #2）

为防止四方连续纹样、动态变色与动效仅在 Chromium 正常而在 macOS / iOS Safari 翻车，Phase 2 起同步纳入 **Playwright WebKit 自动化测试** + **macOS Safari 手工实检**：

| 风险点 | WebKit / Safari 已知差异 | 强制防御写法与验证点 |
| :--- | :--- | :--- |
| **`mask-image` 动态着色四方纹样** | 旧/部分 WebKit 版本依赖 `-webkit-mask-image`、`-webkit-mask-repeat`、`-webkit-mask-size`，且非整数缩放下可能出现 1px 接缝 | 同时输出标准属性与 `-webkit-mask-*` 前缀；SVG 单元严格采用整数 `viewBox` + `shape-rendering="geometricPrecision"`，并在 WebKit 1x/2x DPR 下截放大图核查 4×4 接缝；必要时提供内联 `<svg><pattern>` 双轨对比 |
| **`oklch()` 与色彩平滑过渡** | Safari 15.4+ 支持 `oklch()`，但 CSS 变量颜色插值需显式 `@property`（或标准 `transition: background-color`）才平滑 | 用 `@property` 声明可过渡颜色变量并提供 sRGB 静态回退，确保切换过程无跳变闪帧 |
| **SVG 与透明 WebP 羽化边缘** | Safari 对 CSS `mask-image: radial-gradient(...)` 叠加 `transform: translate3d` 可能触发轻微边缘灰边 | 实测 5 位透明 `1:2` OC 立绘在浅纸与深底上的边缘融合，验证零灰边、零锯齿 |
| **动效与 `<dialog>` / `writing-mode`** | Safari 对 `@starting-style`、`::backdrop` 动画及 `writing-mode: vertical-rl` 标点对齐存在细微差异 | 在 WebKit 自动化中测试侧栏折叠、抽屉开关、减少动态偏好及竖排题辞边界，并在本机 **macOS Safari** 手工完整走查一遍 |

