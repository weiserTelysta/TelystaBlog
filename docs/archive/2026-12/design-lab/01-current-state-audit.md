# 01 · 现有代码库与品牌资产全量审计

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> 审计日期：2026-12-01  
> 审计性质：只读现状盘点（不改动任何生产页面、Workers、D1、R2 与业务 API）  
> 技术栈基线：Astro `7.4.7` · React `19.2.6` · Sass `1.100.0` · PhotoSwipe `5.4.4` · `epubjs 0.3.93` · `motion 12.42.2` · Playwright `1.63.0` · Node `>=22.23.4`

---

## 1. 全站路由与内容规模

当前主站 `src/pages/` 共 **24 个路由文件**，构建生成 **1,578 个静态页**（其中 **1,419 个可发现 URL** 进入 `sitemap.xml`），另含 **32 个静态 HTML 重定向**（31 个旧文章地址 + `/series/serava-notes/` → `/series/mirelle-notes/`）。

| 领域 | 现有路由 | 规模与数据来源 | 动态交互与后端依赖 |
| :--- | :--- | :--- | :--- |
| **首页** | `/` | 静态配置 `site.ts` / `home.ts` / `homeProfiles.ts` / `homeGreetings.ts` | 随机角色问候、北京时间建站夜数、QQ/微信二维码弹窗、星空 Canvas |
| **Blog（文章）** | `/blog/`、`/blog/category/[category]/`、`/blog/WEISER<12位uuid>/`、`/blog/search-index.json` | **23 篇公开文章**（0 草稿）、**7 个角色分类** | 按需全文搜索、H2–H4 目录、代码块复制、PhotoSwipe 正文看图、KaTeX（按需）、3 份矢量简谱、D1 点赞、划词引用评论、CloudComments、历史 Giscus 折叠 |
| **Series（专题）** | `/series/`、`/series/[series]/` | **9 个活跃系列**（均有已发布文章），配 9 张本地 `176×220`（4:5）封面 | 文章底部三等分「上一章 / 目录 / 下一章」原生链接导航 |
| **Gallery（画廊）** | `/gallery/` | **28 组公开作品**（76 份资源 Markdown 中含 48 份草稿），26 插画 + 2 像素皮肤，25 组含多图 | 等高行式布局（非真正纵向瀑布流）、PhotoSwipe 全屏看图、D1 点赞、多格式原图下载弹窗（R2 `assets.telysta.com`） |
| **Library（图书室）** | `/ebooks/`、`/ebooks/page/[page]/`、`/ebooks/clc/[category]/`、`/ebooks/booklists/[booklist]/`、`/ebooks/[id]/`、`/ebooks/read/`、`/ebooks/search-index.json` | **1,095 本藏书**（**1,027 公开** + **68 受保护占位**），21 个中图大类、322 个细类 Booklist；完整格式核对见下方 **第 2.4 节** | 书名/作者/格式即时筛选、`library-gateway` 鉴权与匿名每日配额；`/ebooks/read/` 已具备 `ReaderView` 外壳（EPUB 走 `epubjs`，MOBI/AZW3 走 Foliate `mobi.js` 沙箱，PDF 跳转浏览器新标签页） |
| **Resources（文献）** | `/resources/`、`/resources/quintessence/`、`/resources/quintessence/{1,1-5,2,2-5}/` | **1 份典籍《元素法典》4 卷**（3,196 块、213 标题、214 张 R2 插图、92 条原件批注、148 条编者注），构建时按 SHA-256 校验读取固定发布 JSON | 左侧可折叠卷目抽屉、DOCX 原件下载、D1 集合级点赞；暂缺页内/跨卷搜索与提示词快捷复制块 |
| **About & 工具** | `/about/`、`/404/`、`/robots.txt`、`/rss.xml`、`/sitemap.xml` | 个人简介 Markdown + `lily-and-ribbon.webp` | SEO JSON-LD、1,369 条精准书室 `robots.txt` Allow 规则 |
| **外部 / Worker 路由** | `/console*`、`/telysta-console*`、`library-files.telysta.com`、`annals.telysta.com` | 两个独立 Cloudflare Workers + 独立世界观子域名 | `Annals` 当前仅为外链，本仓库无本地 Annals 数据；无 `/forum/`、`/dossier/`、`/worldview/` 路由 |

---

## 2. 品牌与 OC 视觉资产盘点

### 2.1 核心品牌侧影（左侧栏顶部 Logo 候选）
- [telysta-first-star-selected.webp](file:///Users/weiser/Code/TelystaBlog/src/assets/images/decorations/telysta-first-star-selected.webp)（`720×259`，59KB，透明通道）：酒红细线侧影 + 编发缎带 + 金色肩章与巴洛克卷草，右侧长发扬起形成天然的文字落位曲线。
- 同族备选：`telysta-first-star-colophon.webp`（`720×255`）、`telysta-first-star-crown.webp`（`720×260`）以及纯矢量源 [telysta-first-star.svg](file:///Users/weiser/Code/TelystaBlog/src/assets/images/decorations/telysta-first-star.svg)（17.5KB）。
- **设计判断**：透明底酒红线条在浅色/微暖纸底上清晰度与精致度显著高于深黑背景；矢量版可用于极小尺寸或侧栏折叠态徽记。

### 2.2 五位 OC 与七张竖图资产完整对应表（首页舞台素材）
`src/assets/images/accordion/` 下共 **7 张立绘，全部自带透明 Alpha 通道且严格统一 `1:2`（`0.50`）比例**，原映射关系定义在 [categoryVisuals.ts](file:///Users/weiser/Code/TelystaBlog/src/config/visuals/categoryVisuals.ts)：

| 文件名 | 角色 | 原用途（旧分类） | 重构拟定用途 | 图片尺寸（比例） | 文件体积 | 真实色彩与材质 DNA |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `accordion_telysta.webp` | **Telysta**（特莉丝塔） | `collection`（学习笔记） | **首页默认主视觉（席位 01）** | `1030 × 2060` (`1:2`) | `253,478 B` (**247.5 KiB**) | 绯红长发、黑透蕾丝、酒红丝绒披风、镂空金线肩章 |
| `accordion_rhaelysa_01.webp` | **Rhaelysa**（礼裙剪刀版） | `letters`（随笔与思考） | **首页切换席位 02 主图** | `981 × 1962` (`1:2`) | `190,816 B` (**186.3 KiB**) | 深酒红双卷发、绯红维多利亚裙、素白蕾丝、金剪刀珠链 |
| `accordion_rhaelysa_02.webp` | **Rhaelysa**（第二造型） | `portraits`（人物札记） | 备选切换变体 / 专题人物配图 | `1272 × 2542` (`1:2`) | `502,604 B` (**490.8 KiB**) | 同角色另一造型（体积较大，需响应式压缩后使用） |
| `accordion_alice.webp` | **Alice** | `reading`（书籍与媒介） | **首页切换席位 03** | `1500 × 3000` (`1:2`) | `269,938 B` (**263.6 KiB**) | 香槟金发、灰矢车菊蓝裙、象牙金刺绣与裙摆天文符文 |
| `accordion_mirelle.webp` | **Mirelle** | `life`（日常时刻） | **首页切换席位 04** | `1093 × 2184` (`1:2`) | `244,760 B` (**239.0 KiB**) | 亚麻银灰发、圣堂象牙白礼袍、古铜银圆章、玻璃圣瓶 |
| `accordion_weiser.webp` | **Weiser**（常服版） | `manuscript`（代码与项目） | **首页切换席位 05 主图** | `1099 × 2198` (`1:2`) | `212,704 B` (**207.7 KiB**) | 琥珀金瞳、精灵耳、炭黑剪裁礼服、银盘扣与十字胸针 |
| `accordion_weiser_artnouveau.webp` | **Weiser**（新艺术版） | `notes`（田野札记） | 备选变体（**体积超标预警**） | `1440 × 2879` (`1:2`) | `1,309,066 B` (**1,278.4 KiB**) | **1.25 MiB**，生产阶段严禁直出原图，必须经 Astro Image 生成 480w/800w 压缩版本并懒加载 |

### 2.3 Telysta 角色身份与世界观核对（`annals.telysta.com` + 站内设定文）
核对《龙冠枯荣》官网（`annals.telysta.com`）与站内设定文 [2026-9-5-Telysta的创作理念.md](file:///Users/weiser/Code/TelystaBlog/src/content/weiser-posts/portrait/Telysta/2026-9-5-Telysta的创作理念.md)：
- **全名与身份**：**特莉丝塔·塞勒林（Telysta Saeleryn）** —— 古老王国的**储君（王女 / 辅政 / 塞勒林大公爵）**，兼具**学者**与**税官**身份，外冷内热、理智而悲悯，酷爱古籍与万邦文化。
- **核心意象**：红龙金瞳、编织长发、**家族纹章（生命之花、红龙、剑）**、**象征花卉（重瓣赤丹红茶花，与用户上传的浮雕压印花图高度呼应）**、因诅咒畏寒偏爱温厚织物与柔和安宁之光。
- **命名契合度**：`Vademecum Telysta`（拉丁语 *vade mecum* = “随身手册 / 随我同行的便携典籍”，规范属格亦可作 `Vademecum Telystae`）天然统摄「王女 × 学者 × 档案编目者」的灵魂，显著优于旧名 `Weiser's Melancholy`。

### 2.4 Library（图书室）1,095 本藏书完整格式核对与 AZW3 / MOBI / DRM 实查
1. **1,095 本总藏书完整对账（消除 68 本差额）**：

| 分类范围 | 册数 | 格式分布（代码与审计文档实核） | 说明 |
| :--- | :---: | :--- | :--- |
| **公开藏书**（Git `src/content/ebooks/catalog/*.json`） | **1,027** | **EPUB 529 · PDF 448 · AZW3 26 · MOBI 24** | 均单格式（`multi_format = 0`），合计精确等于 `1,027` |
| **受保护藏书 · `J` 艺术/漫画类** | **65** | **EPUB 65**（已交叉核实） | 据 [docs/library.md](file:///Users/weiser/Code/TelystaBlog/docs/library.md#L40-L42)：原库 697 册（EPUB 447）减公开 632 册（EPUB 382）= **65 册全为 EPUB** |
| **受保护藏书 · `D`（1）与 `K`（2）类** | **3** | **离线私有目录未在当前 Mac 工作区** | 公开 Git 中为 `privateStub: true`（`files: []`），完整格式存于 `.library-private/catalog/` 与线上 `library-gateway`，生产迁移前需对照私有目录补全，**本审计不猜测** |
| **全库总计** | **1,095** | **EPUB `>=594` · PDF `>=448` · AZW3 `>=26` · MOBI `>=24` + 3 册待核私有存根** | `1,027 + 65 + 3 = 1,095` 完整闭合 |

2. **AZW3 / MOBI 实际阅读支持与 DRM 限制（实查 [readerKindle.ts](file:///Users/weiser/Code/TelystaBlog/src/lib/ebooks/readerKindle.ts) 与 [src/vendor/foliate/mobi.js](file:///Users/weiser/Code/TelystaBlog/src/vendor/foliate/mobi.js)）**：
   - **已验证支持**：基于固定版本的 Foliate `mobi.js`（commit `78914aef`），支持 **MOBI6** 与 **KF8（AZW3）** 及双格式 Combo 文件自动切换，支持 PalmDOC / HUFF-CDIC 解压与 `DecompressionStream('deflate')`，输出经 DOMPurify 清理后渲染于 `<iframe sandbox="allow-same-origin">`（宽屏双栏、窄屏单栏），且已有真实样书的 Playwright 自动化回归（`tests/browser/reader-navigation.spec.ts:105`）。
   - **明确 DRM 与格式限制**：
     1. **不支持任何 DRM 加密文件**：`mobi.js` 仅解析 `PALMDOC_HEADER.encryption` 字段（`offset 12`），**不包含任何 DRM 解密逻辑**（`src/vendor/foliate/README.md` 明确禁止脚本执行与 DRM 绕过）。遇到带加密保护（`encryption !== 0`）的 MOBI/AZW3 时会解析失败——统一阅读器升级时应主动检测 `encryption !== 0` 并给出明确的“受 DRM 保护，请下载后在授权设备打开”提示；
     2. **不支持老式 `TEXtREAd`、Amazon KFX 与固定版式 Kindle 漫画**；
     3. **Safari / WebKit 专项注意**：`DecompressionStream('deflate')` 要求 Safari 16.4+，且 `iframe` 内 CSS `column-count` + `scrollLeft` 分页在 WebKit 中存在子像素舍入差异，必须在 Phase 2/3 纳入 WebKit 自动化与 macOS Safari 实测。

### 2.5 字体与既有装饰资产
- **字体**：`Cinzel-VariableFont_wght.ttf`、`MonteCarlo-Regular.ttf`（艺术花体）、`LXGWWenKaiLite-Regular.ttf`、`LongCang-FirstStar.woff2`。项目已有构建时自动子集化插件 [scripts/web-fonts.mjs](file:///Users/weiser/Code/TelystaBlog/scripts/web-fonts.mjs)（`subset-font` → `.astro/web-fonts/*.woff2`，绝不向浏览器发送完整 TTF）。
- **既有装饰**：5 枚旧暗色花朵 SVG（`discussion-*.svg`、`archive-forget-me-not.svg`）+ `lily-and-ribbon.webp`（`560×609`，透明底）+ 用户提供的**压印布纹浮雕玫瑰**参考图（极低对比度、以形立骨的织物压印肌理）。

---

## 3. 样式与 Cloudflare 共享耦合风险（重构必须提前解耦）

1. **`workers/console` 强依赖主站样式与星空脚本**（见 [prepare-assets.mjs](file:///Users/weiser/Code/TelystaBlog/workers/console/scripts/prepare-assets.mjs)）：
   - 直接复制 `src/styles/tokens.css`、`src/assets/images/series/`、`Cinzel-VariableFont_wght.ttf`；
   - `workers/console/client/app.js` 直接打包 `src/components/starfield/starfieldRuntime.ts` 与 `StarfieldBackground.css`；
   - `workers/console/public/style.css` 硬编码 `color-scheme: dark` 与深色 `rgba(11,15,23,.88)` 面板。
   - **风险**：如果直接改写主站 `tokens.css` 为浅色纸页或删除 `starfield/*`，会立刻破坏 `/console/` 的构建或对比度。**必须先为 `workers/console` 独立出专属令牌文件再重构主站视觉。**
2. **《元素法典》呈现层发现两处可无损优化点**：
   - 现有 `ArchiveReader.astro:26` 的 `firstHeadingIndex <= 12` 阈值因原件空段而失效（首标题在 `p0033`），导致四卷扉页题记未成功折叠收纳；
   - 原文中的 `正面tag：` / `反面tag：` / `参数：` 块目前以普通 `<p>` 渲染，无需改动固定 SHA-256 JSON 即可在呈现层识别并升级为可一键复制的规范咒语/参数块。
3. **D1 用户资料与社区底座现状**（`workers/console/migrations/0001`–`0009`）：
   - `users` 表已具备数据库级硬约束 `CHECK(role != 'admin' OR email = 'weiser@telysta.com')`；
   - `GET/PATCH /console/api/profile` 已支持所有登录用户自助修改昵称（`displayName`）；
   - **尚未存在 `avatar_key` 字段**（评论头像当前为首字母圆圈）；
   - 现有 `comments`（含频控 10 条/分、划词引用、审核管理）与 `reactions`（匿名防重点赞）均绑定 Git 同步的 `documents` 表，因此未来的「轻话题沙龙」应建独立业务表而非污染 `documents`。

---

## 4. 现有测试资产分类（重构迁移保护网）

全仓库共 **29 组浏览器测试**（`tests/browser/`）+ **1 组书室测试** + **3 组后台测试** + **37 组 TS 单元测试** + **3 组 Python 测试**：
- **核心功能/安全/无障碍/SEO 不可破坏（17 组浏览器 + 35 组单测）**：路由、32 个重定向、永久链接、文章目录、正文图片看图器、云评论 XSS 与登录回跳、划词引用、书室分页筛选、受保护书籍隔离与沙箱脚本清理、原图下载与无 PSD 策略、`robots.txt`/`sitemap.xml`/JSON-LD。
- **混合测试（7 组）**：`article-series`、`resources`、`seo-about`、`web-fonts`、`console` 等，核心逻辑保持，实施阶段按新 DOM 更新局部视觉选择器。
- **旧视觉专属测试（6 组浏览器 + 2 组单测）**：`home-navigation`（旧五朵花）、`page-experience`（旧字号与文案）、`category-series-scores`（旧风琴光栅与花瓣）、`navigation`（旧分类风琴弹窗）、`native-scroll`（星空暂停）、`console-background`（控制台星空）；待视觉方案定型后用新视觉断言替换，**绝不删减无障碍、键盘、200% 缩放与无脚本降级断言**。
