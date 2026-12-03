# 17 · Phase 2 P2 UI/UX 纠偏审查与执行清单

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> 基准分支：`redesign/design-lab`（P1 基准 `3abd738`，本轮严格限定在 `design-lab/` 与 `docs/refactor/` 内，生产 `src/`、`workers/`、D1、R2 零改动）。
> 核心原则：**内容优先、交互清晰、视觉均衡、适度动态、拒绝冗余。**

---

## Stage 1 · 现状问题 → 对应修改 → 验收方式

| 模块 | 现状问题 | 对应修改 | 验收方式 |
| :--- | :--- | :--- | :--- |
| **全局导航、纹样与动效 (`directions.ts`, `LabShell.astro`, `lab-shell.css`)** | 1. `Series` 未作为左侧独立一级导航。<br>2. `localStorage('vt.v3.pattern')` 锁死单次测试纹样，造成全站栏目纹样全部变成 `Lily` 的串用 Bug；抽屉面板为纯色遮盖纹样。<br>3. 缺失返回顶部控件与自然入场/错拍过渡。 | 1. 左侧一级导航增设独立 **`Series` (`Se`)**。<br>2. 移除跨页单纹样缓存锁死，默认严格按栏目自动映射独立纹样（`Prologue: filigree`、`Essays: camellia`、`Series: trellis`、`Gallery: lily`、`Library: acanthus`、`Resources: celestial`、`About: porcelain`）；可展开面板同步渲染所属栏目的低对比度暗纹。<br>3. 增加全局 **BackToTop** 返回顶部控件，复用 `06-motion-system.md` 柔和入场、列表微错拍与 `prefers-reduced-motion` 即时降级。 | 实测各栏目 `data-active-pattern` 互不串用；详情面板可见当前栏目纹样；滚动后返回顶部按钮可用；Reduced Motion 生效。 |
| **1. Prologue / 首页 (`index.astro`)** | 1. 右侧删除图片后大片空白，左右视觉重量失衡。<br>2. `Recent Essays` 误取旧文《拜占庭的赠礼》，右侧重复文章列表与跳转链接。<br>3. `Gallery` 两图高度不一，点击丢失放大 Lightbox。<br>4. `每日三书` 堆叠北京时间说明小字与右侧重复图书室入口。 | 1. 恢复首屏 7:5 均衡构图：左侧保留站点名与《如蒙不弃…》自述；右侧恢复现有五位 OC 透明立绘（只读引用 `accordion_*.webp`），主体清晰、底边与外缘柔和羽化融入暖底，支持 `700ms` 交叉淡入淡出 + 微位移、`6.8s` 自动切换与悬停/聚焦暂停。<br>2. `Recent Essays` 严格按真实 `updatedAt ?? publishedAt` 仅展示**最新一篇**（《人类完蛋啦！》），去除右侧重复列表与跳转链接，清晰分组日期分类、标题与原始摘要。<br>3. `Gallery` 取**最新更新的两幅作品**，双框**高度严格一致**，`object-fit: contain` 保留原始比例，点击直接打开 PhotoSwipe 深色高清 Lightbox（支持放大、切换、Esc、原图下载）。<br>4. `每日三书` 删除北京时间随机说明小字、CLC 编号与右侧「进入图书室 →」。 | 1440×900 / 1024×768 / 390×844 渲染核验左右均衡；验证立绘切换与悬停暂停；验证双画框高度差 `0px` 且点击弹出高清 Lightbox。 |
| **2. Essays (`essays/index.astro`, `posts.ts`)** | 1. 顶部解释性副标题与计数冗余。<br>2. 左侧月份栏过宽、横向分割线密集失去空气感。<br>3. 缺失正式站 `telysta.com/blog` 的 Tag 筛选、Series 筛选、年份快速跳转与返回顶部。 | 1. 删除解释性副标题与「23 篇」计数，收窄搜索框。<br>2. 删除左侧宽时间栏与密集横线，按**年份分组 + 时间倒序**，依靠留白与字重组织「标题 → 摘要 → 日期 · 分类 · #Tag · 系列」。<br>3. 完整恢复搜索、分类筛选、**Tag 筛选**、**Series 筛选与入口**、**年份跳转**及返回顶部。 | 逐项点击测试关键词搜索、分类、Tag、Series 过滤、年份锚点与返回顶部。 |
| **3. Series (`series/index.astro`, `series/[id].astro`)** | 1. 未独立进左侧主导航。<br>2. 总览页单系列占满整行、堆叠「卷 01 · 4 篇」小字，且在总览页把下属文章全部展开。 | 1. 升为左侧独立一级导航（配 `rococo-trellis` 暗纹）。<br>2. 总览页改为紧凑双列卡片列表（`4:5` 封面 + 系列名称 + 简短介绍），删除「卷 01」等堆叠信息与展开的文章子列表。<br>3. 点击进入 `/series/[id]` 详情页后按实际顺序展示所属文章。 | 检查总览页紧凑双列无展开文章，点击进入详情页顺序正确。 |
| **4. Gallery (`gallery.astro`, `gallery.ts`)** | 1. 存在冗余说明文字，细分类过多。<br>2. 不同高度图片并排参差失衡。 | 1. 删除说明副标题；一级分类仅保留**全部 / 插画 (`Illustrations`) / 图片 (`Images`)**。<br>2. 采用**等高整齐响应式网格**，框高一致、`object-fit: contain` 保留原始比例不裁切。<br>3. 点击进入纯净深色 PhotoSwipe Lightbox（高清原比例大图、左右切换、键盘方向键、`Escape` 关闭、背景点击关闭、原件下载）。 | 实测插画/图片两类切换、同行框高一致、Lightbox 键盘/背景关闭及原图下载链接 HTTP 200。 |
| **5. Library (`library/index.astro`, `library/read.astro`)** | 1. 混入每日三书、Reader Shell 预览链接、统计废话、本地阅读状态（未读/在读/已读）、UUID、`Close (Esc)` 字样。<br>2. 中图法分类不可折叠长期占满左栏。<br>3. 详情抽屉纯色无纹样，且缺失真实下载功能。 | 1. 删除每日三书、统计说明、Reader Shell 预览入口、本地阅读状态、UUID 及 `Close (Esc)` 文案（改为简洁关闭按钮并保留 `Escape` 响应）。<br>2. **中图法分类改为可折叠/展开面板 (`<details>`)**，配合紧凑搜索与格式筛选。<br>3. 点击图书打开带 `rococo-acanthus` 专属暗纹的简洁详情面板（封面、书名、作者、必要出版信息、**在线阅读按钮**、**真实下载按钮 `?download=1`**）。 | 验证中图分类折叠/展开、详情无 UUID/无阅读状态、下载链接返回真实 `HTTP 200 attachment`、阅读入口与 `Escape` 正常。 |
| **6. Resources (`resources/index.astro`, `resources/quintessence/*`)** | 1. 首页直接平铺《元素法典》单品，高饱和插画裸贴无细框过渡。<br>2. 存在宽幅空洞搜索栏、「就绪」后台状态词、统计堆叠与全部 Tag/参数过度拆解。 | 1. **Resources 首页 (`/resources`)** 回归可扩展资源目录：仅展示真实资源条目《元素法典》（绝不造假卡片），封面配 `1px` 细框与留白过渡，简洁呈现封面、名称与分类，删除搜索栏、「就绪」与统计数字。<br>2. 点击进入独立详情页 **`/resources/quintessence`** 展示简介与四卷入口。<br>3. 点击卷册进入 **`/resources/quintessence/[volume]`** 安静阅读四卷原文与插图（保留可折叠卷目导航，移除后台式 Tag/参数面板与跨卷搜索）。 | 实测 `/resources` → `/resources/quintessence` → `/resources/quintessence/1..2-5` 全链路阅读与折叠目录，确认零「就绪」与后台噪音。 |
