# 16 · Phase 2 · P2 现状审计、设计研究与四大核心栏目信息架构（Steps 1–3）

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **阶段定位**：在 P1 已验证的视觉基座（Logo B、透明侧栏 + `MonteCarlo` 花体折叠、7 组栏目专属无缝洛可可暗纹、色温锁定 OKLCH 体系、文学宋体标题）之上，推进 Phase 2 · P2 —— 完成 **Prologue 终版精简** 与 **Essays & Series / Gallery / Library / Resources（《元素法典》）** 四大核心内容栏目的高保真真实交互原型。  
> **安全边界**：全部实现与验证严格隔离于 `redesign/design-lab` 分支的 `design-lab/`，**零修改 `src/`、`workers/`、D1、R2 与生产 API，绝不执行部署或进入 Phase 3**。

---

## Step 1 · 现状审计（P1 基座与生产真实数据核查）

### 1.1 P1 基座微调清单（响应用户本轮审阅意见）
1. **强化洛可可暗纹显色**：将 `--pattern-base-opacity` 从 `0.056–0.062` 提升至 **`0.108–0.118`**，并弱化中央减噪遮罩，使 7 组手绘铜版暗纹清晰可赏而不喧宾夺主。
2. **Prologue 首页开篇去噪**：
   - 删除顶部多余的 `Weiser · 宁波`、`一些多余的话` 副题、四句信念前的竖线、以及无充分构图动机的 `Weiser` 肖像与图注；
   - 将 `GitHub / Bilibili / X / Steam / Email` 等社交外链迁至独立的 **`About`** 页；
   - 首页开篇回归纯粹文学扉页：`Vademecum Telystae` 标题直承「如蒙不弃，你可以叫我 Weiser……」九句完整自述。
3. **Prologue 画廊区比例自适应**：依据最新真实画廊作品的自然宽高比自动排版——**横图或方图展示 1 张，竖图并排展示 2 张**，去除冗余边框与多余图注。
4. **Prologue 底部改为「每日三书」（依北京时间 `Asia/Shanghai` 每日确定性随机推荐）**：取消首页底部冗余的 `Resources` / `Annals` 区块，改为从 1,027 册公开带封面电子书中按北京时间日期稳定抽取 3 册展示，点击直达 Library 对应书目详情。

### 1.2 仓库真实数据盘点（全部只读复用，零虚构）
| 栏目 | 真实数据源（只读） | 实测规模 |
| :--- | :--- | :--- |
| **Essays & Series** | `src/content/weiser-posts/**/*.md`、`blogCategories.ts`、`blogSeries.ts` | **23 篇**真实文章、**7 个**分类、**9 个**专题（17 篇归属专题） |
| **Gallery** | `src/content/resources/**/*.md` + `src/generated/cdn-assets.json`（遵循 `isPublicIllustration`） | **28 组**公开作品（26 插画 + 2 精选皮肤），全部具备精确 `width/height` 与 R2 CDN 地址（实测 HTTP 200） |
| **Library** | `src/content/ebooks/catalog/*.json` + `_classes.json` | **1,095 册**藏书（**1,027** 公开 + **68** 受保护占位；**1,004** 真实封面；**21** 个中图分类；`529 EPUB / 448 PDF / 26 AZW3 / 24 MOBI`） |
| **Resources（《元素法典》）** | `src/config/content/archives.ts` + 4 份固定 SHA-256 校验 JSON（只读缓存于 `.tmp/quintessence-cache/`） | **4 卷**（`1 / 1-5 / 2 / 2-5`），**3,196** 个原始块、**213** 个标题、**214** 幅原插图板，SHA-256 100% 校验一致 |

---

## Step 2 · 设计研究与原则提炼（借鉴逻辑，绝不照搬界面）

1. **Essays & Series（编辑出版物 + `note.com` 空气感）**：
   - 以「年/月编年流 + 极细发丝线」替代卡片墙，支持长期积累上百篇文章而不失序；
   - 详情页严守 `640px` 黄金行宽、文学宋体各级标题 + 霞鹜文楷正文、静默背景（关闭动态干扰）、可折叠目录与上下篇承接；
   - Series 采用「专集书目 / Monograph」编册思维，突出专题导语、章节序次与专题间脉络，而非冷冰冰的标签聚合。
2. **Gallery（美术馆藏品陈列 × 真纵向最短列 Masonry）**：
   - 使用基于真实 `width / height` 的**最短列纵向瀑布流**（区别于等高 Grid 与易断序的 CSS `column-count`），保留每幅画原始比例、零裁剪、零装饰画框与常驻文字噪声；
   - 全部图像显式声明 `width / height / aspect-ratio` 并启用原生懒加载，确保首屏与筛选实测 **`CLS < 0.01`**；
   - 看图交互接入仓库已安装的 **`PhotoSwipe 5.4.4`** 深色沉浸灯箱，支持多图版翻阅、双指/滚轮缩放、键盘导览与原图下载。
3. **Library（当代数字图书馆 × 统一 Reader Shell）**：
   - 默认提供**编目清帐列表视图**（辅以按需切换的书脊/封面书架视图），彻底告别密集卡片墙；
   - 中图法 21 类快速索引 + 实时检索 + 格式/权限筛选 + 书籍详情抽屉（含本地阅读状态记录）；
   - 统一阅读器壳层（Reader Shell）支持进度、书签、三套阅读主题、字号/字体调节与章节目录；对 **PDF** 明确呈现 `PdfAdapter` 接口与外链/二期占位，对 **DRM** 文件给出诚实提示与下载兜底，绝不虚报或绕过。
4. **Resources · 《元素法典》（数字校勘典籍 × 非腾讯文档外观）**：
   - 融合古籍校勘本的「扉页 + 卷目 + 溯源版记」与现代知识库的高效查阅：多级可折叠目录、跨 4 卷 3,196 块全文搜索与锚点直达；
   - 在**完全不改动上游固定 SHA-256 JSON** 的前提下，通过纯展示层解析器自动识别投稿署名、图版、**正面 Tag**、**反面 Tag** 与**生成参数**，提供清爽的一键复制交互。

---

## Step 3 · 四大核心栏目信息架构与动效分工

| 路由（Design Lab） | 对应栏目与暗纹 | 核心页面结构 | 专属动效策略（严守 `prefers-reduced-motion`） |
| :--- | :--- | :--- | :--- |
| `/` | Prologue · `rococo-filigree` | 纯文字开篇 → 左大右小全宋体 Essays → 比例自适应画廊（1 横/方 或 2 竖）→ 北京时间「每日三书」 | 极克制：仅图像轻揭幕与发丝线延展 |
| `/essays`、`/essays/[slug]` | Essays · `rococo-camellia` | 年月编年流 + 无框 7 分类筛选 + 实时搜索 + 专题带；文章页 `640px` + 粘性 TOC + 进度细线 + 上下篇 | **最少动画**：专注静态阅读，仅保留顶部阅读进度细线与链接墨色反馈 |
| `/series`、`/series/[id]` | Essays / Series · `rococo-camellia` | 9 个专题编册总览；单专题序言 + 编号章节流 + 已读进度 + 同类专题导览 | 极微墨色与进度线反馈 |
| `/gallery` | Gallery · `rococo-lily` | 分类筛选条 → 真最短列 Masonry（28 组真实作品，零 CLS）→ PhotoSwipe 5 深底看图与原图下载 | 轻微入场揭幕、柔和 Hover 显题、PhotoSwipe 原生缩放转场 |
| `/library`、`/library/read` | Library · `rococo-acanthus` | 每日三书条 + 中图法 21 类索引 + 搜索/筛选 + 清帐/书架切换 + 详情抽屉；独立全屏 Reader Shell（EPUB/AZW3/MOBI + `PdfAdapter` + DRM 提示） | 详情抽屉滑入、阅读器主题与工具栏平滑过渡 |
| `/resources`、`/resources/[vol]` | Resources · `rococo-celestial` | 典籍总览 + 跨卷全文检索 + SHA-256 校验表；分卷多级折叠目录 + 扉页 + 结构化正/反 Tag 与参数一键复制 + 图版灯箱 | 目录折展、检索结果更新反馈、平滑锚点定位 |
| `/about` | About · `rococo-filigree` | 个人简介、兴趣与真实社交外链（从首页迁入） | 无额外动画 |
