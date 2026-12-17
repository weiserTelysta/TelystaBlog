# 当前状态

统一前端的当前路由与发布契约见 [架构](architecture.md)。下面带日期的条目为当期发布和验收记录。

2026-12-17（后续收口）：完成首页默认配色/左上角直通、书室取消抽屉直达单开页、首屏瘦身、SEO 收录修复与第一批书目元数据清洗（PR #15–#18）：
- **首页与导航**：首页 `/` 左上角 `Telysta` 签名改为直达 `/prologue/`；配色 `localStorage` 键迁为 `telysta.stage.theme`，确保默认进入「烛金（Candlelight）」；首页剪影 WebP 改用 `quality: 80, alphaQuality: 70`（背景零像素泄漏），单文件 HTML 由 490 KB 降至 357 KB（预算收紧至 400 KB）。
- **书室单开页与无 JS / 收录链路**：`/library/` 全面取消右侧抽屉，书架卡片改为原生 `<a href="/ebooks/WEISER.../">` 链接并补齐 `<noscript>` 静态分类与分页入口；`/prologue/` 每日一书直连单开页，旧 `/library/?book=WEISER...` 参数自动重定向；`robots.txt` 从 1,382 行（48 KB）精简为 13 行并移除 `Crawl-delay: 5`；`scripts/measure-site.mjs` 新增文章页与书籍单开页 CWV 测量。
- **书目元数据门禁与清洗**：新增 `src/lib/ebooks/metadataAudit.ts` 与 `npm run library:audit` 并接入 `npm run content:check`，清洗 126 册高污染书目（P0 硬污染 85 → 0），并统一 `formatEbookAuthors` / `formatEbookAuthorClause` 消除 `等 等` 与 `编等著` 重复拼接。

2026-12-17：六幕交互舞台正式启用为站点首页 `/`（去除「夜廊」称谓），原序章页迁至 `/prologue/`（`fix/comments-refresh-and-link-honeypot`）：
- **首页与序章路由切换**：`src/pages/index.astro` 直接输出自包含单文件六幕舞台（含 canonical、Open Graph、JSON-LD、sitemap/RSS 元数据与无脚本目录，零外部子资源请求，标题统一为 `Telysta`）；原 `Home.astro` 迁至 `src/pages/prologue.astro`（`/prologue/`），首页第一幕人物剪影直达 `/prologue/`；删除 `src/pages/vespers.astro` 并在 `public/_redirects` 为 `/vespers` 与 `/vespers/` 配置 301 重定向至 `/`。
- **导航、Worker 与度量同步**：`SITE_SECTIONS` 中 `prologue` 链接指向 `/prologue/`，`EditorialLayout.astro` 桌面侧栏与移动抽屉品牌标统一返回 `/`（并移除旧版 `.sidebar__vespers` / `.mobile-vespers` 冗余入口）；`workers/console/src/syncStatus.ts` 与 `workers/publisher/src/publication.ts` 的首页展示指纹校验同步指向 `/prologue/`；`scripts/sitemap.mjs`、`scripts/verify-public-output.mjs`、`scripts/measure-site.mjs` 与 `docs/engineering/performance-budgets.json` 同步覆盖 `/`（零子资源自包含预算）与 `/prologue/`。

2026-12-16：完成双轨彻底退役、仓库瘦身、安全/会话防错加固与测试文档收口（`fix/comments-refresh-and-link-honeypot`）：
- **架构单轨化**：`/blog/`、`/blog/category/[category]/` 复用 `Essays.astro`（补齐分类 URL/重置/前进后退同步与自定义分类描述）；`/ebooks/*` 书架迁入 `EditorialLayout` 并解除 `site-tokens.css` 全局变量污染与双站名标题；`/ebooks/read/` 改用轻量 `ReaderLayout.astro`（补齐链接样式、暗夜 `color-scheme` 与首帧主题防闪屏）；删除旧暗色星空轨、`design-lab/`、React/`motion` 依赖（-54 包）及无引用死资源，全仓零循环依赖（0 cycles）。
- **讨论、友链与账户稳健性加固**：讨论区支持 15 分钟短令牌过期自动静默续期（含受保护书目 `POST` 先鉴权返 `401 SESSION_REQUIRED`、移除 `.catch(() => null)` 避免瞬时故障清空草稿、写重试核对账户 ID、死 refresh Cookie 返回 `401` 时自动清理防 30s 限流风暴）；友链申请新增防浏览器自动填充蜜罐（`contact_fax_ext` + 禁填属性）与 D1 原子 50 条/天全站配额；拆分 `workers/console/client/auth.js` 为 `auth-copy.js` / `profile.js` / `auth.js`，并将 `operations.js` 文件上传接入 `c.api` 自动续期。
- **测试与文档对齐**：清理 9 组绑定旧壳的失效浏览器用例，将 6 组有效用例（简谱、匿名点赞、无 JS 分享信息、永久链接跳转、robots/sitemap/404、文章稳定性）接入 `playwright.compat.config.ts`，补齐分类页/友链/评论续期/账户改密回归测试，并同步更新 `README.md` 与 `docs/` 现行治理文档。

2026-12-01：完成前端空气感与性能三阶段精修并通过完整构建、Worker 检查与 Playwright Chromium 回归（本地分阶段提交，尚未推送远端）：
- **阶段 1（视觉止痛）**：重绘 `RESOURCES` 勿忘我 SVG（统一 `132×56` 比例、低饱和融夜透明度、展开直接 `data-petal` 补齐 hover 旋转舒展与碎瓣流势）；重构 `/resources/` 索引页，移除 52px 巨型可见标题、生硬方框卡片与遗留「浏览画廊作品」链接，改为无边框左侧淡线典籍陈列；统一文章页点赞与评论图标为 15px 极细单色线性风格并与日期合并至紧凑元信息行（桌面端点赞状态提示右对齐锚定防 200% 字号溢出），SSR 预渲染 `ReactionButton` 骨架消除首屏 CLS；隐藏资源页原生滚动条；修复中屏（`<= 1359px`）文章页 `BackToTop` 与目录触发器重叠。
- **阶段 2（空气感阅读）**：全站统一 `#070a10` 深夜底（取消阅读页 `#141b23` 灰青切色与顶栏宽幅跳变）；将文章、博客列表、About、系列与文献正文版心统一收敛至 `680px`（`MarkdownPage` 保留 `text-page-title` 40px/30.4px 标题层级）；重构《元素法典》文献阅读页为单栏居中 + 仿 `note.com` 左侧默认收起的 `« / »` 可折叠卷目抽屉（整合分卷、章节、原件批注与编者注，彻底隐藏原生滚动条），并将正文开头重复的 DOCX 封面元信息收纳进低调扉页题记。
- **阶段 3（轻盈提速）**：启用 Astro 悬停 `prefetch`（对 `/console/` 登录入口禁用预取以保护 Worker 配额）；`/blog/` 的 `CategoryAccordion` 改为 `client:idle` 消除首屏 React 水合阻塞；移除文章列表重复位移动画与星空 2.2s 全屏 `filter` 淡入；将 `photoswipe/style.css`、`ResourceLightbox.scss` 与 `katex/dist/katex.min.css` 改为按需载入（仅含公式文章载入 KaTeX），同时修正看图器 `trapFocus: false` + 作用域 `focusin` 守卫防止 PhotoSwipe 动画结束回调抢回下载按钮焦点；优化书室首屏前 8 本封面 `eager` 载入与搜索条无脚本兜底消除 CLS；优化星空 Canvas 以双层柔光圆替代逐帧 `shadowBlur` 并对 `subtle` 页降频至 24fps；统一首页二维码弹窗与分类风琴接入 `lockPageScroll` / `has-modal-open` 暂停背景星空。
- **本地验证**：已在本机安装 Node.js `v22.23.5`（`~/.local/node`）、根目录与双 Worker 依赖及 Playwright Chromium；`npm run check`（`astro check && tsc --noEmit` 0 错误 0 警告、164/164 单元测试、1,194 份内容校验、简谱检查、1,578 页生产构建）、`workers/console`（43/43 测试）与 `workers/library-gateway`（11/11 测试）全部通过；17 组 Playwright Chromium 浏览器回归（覆盖首页、导航、目录、文章图片、系列导航、资源画廊、文献阅读、书室、云评论、划线引用、加载稳定性与原生滚动等 100+ 用例）全部通过。

2026-11-27：文章发布从控制台快照进入 Git 校验和 Pages 构建，公开页面提供版本和原文指纹，站主可在控制台核对。隔离仓库通过推送、回滚和无效快照拒绝；生产 D1 导出恢复、书库公开 PDF 预览与下载、受保护书籍的匿名拒绝响应已核验。剩余验收见[功能复核](archive/2026-11/platform-roadmap-2026-11-16.md#2026-11-27-功能复核)。

2026-11-30：Resources 上线首份文献档案《元素法典》四卷（1、1.5、2、2.5），公开中文转录、原插图与原件下载；独立仓库 `weiserTelysta/the-code-of-quintessence` 已公开并以 `v2022.11.20-r1` 固定版本供构建校验读取。同日备份并迁移生产 D1（`0008` 点赞、`0009` 划线评论），部署 Console Worker `df0303a1`，推送 `d58707a` 后 Cloudflare Pages 生产构建成功，线上资源页、214 张媒体、原件下载与点赞／评论接口均已核对。详见[档案交接](resource-archives.md#2026-11-30-上线记录)。

2026-11-23：第二批 95 本、站内讨论和匿名下载配额已发布。生产站与网关的公开目录均为 **1,027** 条。已从发布提交补齐 3 篇文章的讨论记录，补录前恢复 D1 备份核对，保留所有现有文档及其版本。详情见[发布核验](archive/2026-11/library-and-discussions-2026-11-22.md#2026-11-23-发布核验)。

2026-11-22追加批次：本地整理后共**1,095**条（公开1,027、受保护68），21个有内容大类、322个Booklist；第二批95份原文件与90张封面R2逐项校验一致，4份绝对重复移入可恢复隔离目录。站内登录与 D1 评论接线、双语管理和匿名 IP 每日 10 文件额度已通过本地验证，代码待发布。详见[本轮记录](archive/2026-11/library-and-discussions-2026-11-22.md)。此前第一批提交08860e5的Pages构建已成功。

2026-11-22更新：本轮书目715→**1,000**，公开932、受保护68，21个基本大类、294个Booklist。新增285份原文件与283份初始封面通过R2 MD5对账，568项零差异；285份原文件本地完整SHA-256复核一致，另两张封面替换为书内题名页。183份绝对重复副本移出Books，保留私人恢复清单；Windows复查992份剩余文件无重复，旧715条及其链接保留。分类登记和24项CIP差异处理见[书库指南](library.md)；内容构建检查类号／名称与依据，Skill同步更新。网关Version `5c17ded5-c493-4da3-b40d-ef903993b514`，D1书目632→1,000并保留云端编辑；H711类名修订保留旧版本。Cloudflare Pages 已成功发布提交 `08860e5`。

2026-11-16 晚更新：归档作者新加的一批书籍。根目录 33 个文件中 **17 个为完全重复**（含已入库作品的重下版本）已删除，另 5 个批次内重复删除；10 本新书按中图法入 F131 日本经济、F830 金融、F279 各国企业经济、C913 社会生活与社会问题、I512 俄罗斯文学、O415 非线性物理学。书目 705 → **715**，受保护仍 67，匿名可读 648；网关目录 `ea08e32e…`，Version `e7d79b58`。另修正一处历史误标：`WEISER4760f00d86b6` 原题为「日本世相系列（全4册）」，其文件实际是《饱食穷民》，标题与作者已按内容更正（文件 key 未变）。

2026-11-16更新：按 705 个 ID 的明确名单重建网关目录并部署 `telysta-console`（`fe6f1aa2`）与 `telysta-library-gateway`（`b10ae1fc`）。线上书目 705 条、受保护 67 条、匿名可读 638 条；65 册漫画的匿名请求由部署前的 404 变为 401；作者后续加入的 8 本新书已由草稿转为公开并纳入名单。站点已于 18:00 重建完成：`search-index.json` 638 册，漫画详情页显示「受保护书籍」占位，不再回落到首页；65 册漫画补了 320×480 封面，署名仍为「佚名」。见[部署记录](archive/2026-11/platform-roadmap-2026-11-16.md#部署结果2026-11-16)。

2026-11-15更新：账户Worker已支持邮箱验证码、四种角色、D1 Session及管理员强制退出；线上保存为云端草稿，发布仍走Git。书目改为中图大类JSON与细类Booklist，受保护完整资料不进入公开Git。此次发布名单为632条（匿名630、受保护2），另8条新书在本地迁移为草稿，未纳入此次发布；下方其他批次数量是历史记录。主域现指向Cloudflare Pages `telystablog`，当时保留了 GitHub Pages 作为回退来源。入口与边界见[线上管理](console.md)、[书室维护](ebooks.md)、[Cloudflare构建](cloudflare-builds.md)与[搜索发现](search-discovery.md)。

核对日期：2026-11-14。滚动性能与文档整理见 [本轮记录](scroll-performance-2026-10-02.md)。2026-09-29 的 R2 清理与三组资源更新见 [执行记录](archive/2026-09/r2-resource-update-2026-09-29.md)。正文图片点击放大的范围与验证见 [验收记录](archive/2026-09/article-image-viewer-2026-09-24.md)。此前 WikiLink 与角色虹彩／资源更新分别见 [WikiLink 记录](wikilinks-2026-09-21.md) 和 [发布记录](archive/2026-09/category-resource-release-2026-09-21.md)。完整配置与行为见 [功能核对](archive/2026-11/feature-map.md)，后台范围见 [当前实施计划](archive/2026-09/admin-ux-plan-2026-09-15.md)。

## 已完成

- 2026-11-15：主站与账户 Worker 共用颜色、字体和字号变量；登录表单统一留白、控件与焦点，头部英文导航返回主页。专属管理入口保持原位邮箱验证，角色授予仅固定超级管理员可操作。书室分页的前后页与数字紧邻居中、支持直接点击；阅览器占满视口并保留目录焦点与 EPUB 沙箱。云端内容新增只读历史与载入编辑，确认保存后产生新草稿版本。设计依据和后续 Agent 的精修约束记录在根目录 [DESIGN.md](../DESIGN.md)，已安装 Impeccable 与 Web Design Guidelines，使用普通审查流程。

- 2026-11-14：按入库Skill重新复核705份本地书籍的完整SHA-256，原697份全部在，68份仅移动或改名。补入根目录8份新书（含《日本世相》四册合集），上传8份文件和7张原封面，MD5比较零差异；原632份远端文件存在且大小一致。当前640份公开书目、639份总览、168个细类，633份有封面，7份文字占位。完整公开审计清单独立存于 `catalog/2026-11-14-reconciled/`；65份原排除项留本地。分类依据及维护方式见[书库指南](library.md)。

- 2026-11-14：依作者反馈，书架改为四／三／二／一列、大封面、两行固定书名与作者、格式基线对齐，完整标题可悬停查看；去掉书架大标题区及详情重复介绍，详情封面放大、书名缩小并规范外层引号。首页栏目入口字重降为450。分类默认收起，大类下展示中图细类Booklists；仅书单条目不进入全部藏书、大类列表或它们的搜索，进入对应细类书单才展示。新增延迟加载的书名／作者搜索、格式组合、数字页码与跳页，保留无脚本分类和分页。全部藏书当前631份，公开详情632份。新增[入库Skill](../.agents/skills/telysta-library-ingest/SKILL.md)，包含R2与Git边界、增量准备、中图法和敏感资料处理；作者新添加的根目录书籍未入库、未上传。

- 2026-11-14：首页四个入口改为“见我 / Marginalia”“画廊 / Gallery”“书室 / Library”“世界观 / Annals”，采用作者指定介绍；站内栏目大标题同步中文。所有共享 Layout 页面补齐220ms原位淡入，无脚本可用，减少动态立即显示。About、列表、系列和书室主标题统一使用原文章40px上限与1.2行高，首页身份Hero保留独立角色。
- 2026-11-14：Windows原生盘点核对697份电子书、17.78GiB，保留原文件与中图法目录。补齐原CSV的372条作者空缺：274条来自EPUB，98条逐项查阅网页及题名／版权页；另校正21条原有误填，共119条保存核验证据，含1条佚名、2条尚未逐册核齐的合集。新增可复用书目生成、作者证据、SHA-256和完整性校验工具，操作见[书室资料指南](library.md)。已接入 `library-files.telysta.com`：公开632份书目，19个基本大类、24项分页；626份有原封面／PDF首页缩略图，6份文字占位。632份书籍与624份不同封面文件的远端MD5校验零差异。原库中65份成人向及未核对漫画留在本地，撤回其自动上传公开副本与封面，不进入站点或公开清单。

- 2026-11-13：Resources 改为 `/gallery/`，保留 28 条公开视觉资源及旧地址／筛选兼容。新增 `/ebooks/`、稳定 ID 的书籍详情、四列无边框左右图文书目与响应式收列，支持 R2 EPUB／PDF 链接。真实书目于11月14日接入，草稿模板不会公开。操作见 [Ebooks](ebooks.md)，迁移见 [改造说明](archive/2026-11/gallery-ebooks-proposal-2026-11-13.md)。字体子集和 H1 优先亦已完成验证／发布。

- 2026-11-09：按作者确认统一正文 H1 优先，列表、文章页、系列、搜索、SEO 与后台预览一致；恢复正确规则并发布本地正文标题更新。Blog／Resources 入口及分类总览链接补齐尾斜杠。复现首页 14 MB 中文字体未完成时，跳转 Resources 约 13 秒才显示；屏蔽该请求的对照约 0.36 秒。三款字体改为构建时按文案生成 WOFF2 子集，完整原字体保留，新字随构建自动补入。测量条件及维护方式见 [标题与跳转排查](title-navigation-audit-2026-11-08.md)。

- 2026-11-03：修复文章目录点击时瞬移、长距离跳转高亮串位及收起动画不可见；按作者偏好，选中状态仅变化文字颜色／字重，点击按钮后原位淡入淡出。桌面目录保留在正文右侧留白；点击边缘条目时平滑移入舒适区，为后续内容留出空间。自动跟随尊重目录手动操作，支持打断、连续切换、键盘及减少动态。维护边界见 [架构说明](architecture.md)。

- 2026-11-03：20 篇文章保存固定 12 位短 UUID，正式网址统一为 `/blog/WEISER<uuid>/`；旧文件名地址静态跳转，Giscus 保留原讨论键。全部分类归属统一为 Weiser；《拜占庭的赠礼》保留作者正文并补齐发布信息，加入新系列“拜占庭文明史”。写作与迁移规则见 [永久链接说明](post-permalinks-2026-11-03.md)。

- 分类卡片展开内容统一英文所属标题与英文介绍，删除重复进入提示；首页入口现为见我 / Marginalia，展开的英文分类标题统一分成所属名与分类名两行。个人简介仅保留作者籍贯、学历和兴趣，继续由 Markdown 维护。

- 2026-10-11 完成架构、内容链路、后台、交互、依赖及文档排查。统一真实日期与 UTC 归档，补齐 Markdown 图片和额外资源收录校验，修复弹窗焦点／滚动锁、后台大写图片扩展名与并发新建文章覆盖问题；依赖审计归零。范围、验证和后续建议见 [排查报告](archive/2026-10/project-audit-2026-10-11.md)。

- 2026-10-05 本地后台整理深色工作台、可搜索导航与手机菜单，新增文章筛选、行级差异、快捷保存和写作助手；支持正文摘要、系列序号建议、问题定位与图片插入。使用本地内容规则，操作与边界见 [后台说明](local-admin.md)。

- 首页 Navigation 恢复每行最多两项，窄屏单列；保留作者恢复的主页文案。系列主标题、条目标题与简介恢复中文，英文只作题签与分类小标题。见 [修正记录](archive/2026-10/home-series-language-2026-10-03.md)。

- About 使用 `src/pages/about.md` 维护，入口与首页 Resource Index 同级；新增 robots、自动 sitemap 和站点／作者／文章 JSON-LD。星空改用暂停感知的动画时间，恢复时不再跳动，详见 [执行记录](archive/2026-10/seo-about-2026-10-02.md)。
- 全站恢复原生滚轮／触摸滚动；星空缓存渐变、限制绘制频率并在滚动时暂停；进度条直接跟随拖动。`Notes` 目录规范为 `notes`，既有文章 URL 与评论映射不变。11 份完成的阶段记录归档。

- 角色现用名为 Mirelle（2026-10-04），分类、首页身份、系列与资源统一英文名；中文名仅写入设计理念文章。文章网址、系列与身份 ID 同步使用 mirelle；旧页面仅跳转。R2 新路径与兼容策略见 [本轮记录](mirelle-rename-2026-10-04.md)。

- 2026-09-29 曾将 Sylvaena 更名为 Serava：分类、首页身份、资源和 R2 地址已同步，コクノコ委托保留原名与旧页面地址；Telysta 插画日志补齐两组作品。见 [更名记录](archive/2026-09/serava-rename-2026-09-29.md)。

- 博客正文普通图片自动支持点击放大、滚轮／触摸缩放，关闭后恢复焦点与阅读位置；按需加载，保留作者图片链接与模块失败回退。见 [图片放大记录](archive/2026-09/article-image-viewer-2026-09-24.md)。

- 可选 aliases 与 WikiLink：`[[Telysta]]` 自动解析当前文章地址，支持自定义显示文字、改名／移动后的缓存失效和开发热更新；原有路由、评论和文章样式保持不变。见 [记录与验证](wikilinks-2026-09-21.md)。
- 2026-09-21 本地更新：分类卡片共用复合反射，角色图新增构建时 480／800 WebP；Series 索引统一英文并采用无横线分组，两篇观察日志加入矢量简谱。后续已收敛为角色配色虹彩，Series 分组仅保留英文分类名；新增 Telysta 中亚服饰资源并补齐空缺英文元数据。当时状态见 [发布记录](archive/2026-09/category-resource-release-2026-09-21.md)。
- 本地后台改为摘要列表与单项编辑，补齐头像／分类角色／系列新增、二维码地址与无损转图、共享社交图标和八种光泽预览；详见 [当前计划与验收](archive/2026-09/admin-ux-plan-2026-09-15.md)。本地处理的新图随 Git 部署，R2 自动上传仍未实现。

- 本地后台新增文章元数据表单、分类／系列一致性校验、YAML 定点更新与隔离草稿正文预览；保留未知字段、无关注释和 CRLF。见 [写作阶段记录](archive/2026-09/admin-writing-2026-09-15.md)。
- 独立本地编辑器 `npm run admin`：14 个配置入口、Markdown 编辑与新建草稿、R2／本地素材选择、受限图片上传、版本冲突保护及只读历史。未提供线上认证和发布；详见 [使用说明](local-admin.md) 与 [阶段计划](archive/2026-09/admin-plan-2026-09-13.md)。
- 文章底部保留系列名称与篇数，增加「上一章 / 目录 / 下一章」三等分导航；首尾或无系列时按规则置灰禁用。见 [开发记录](archive/2026-09/series-navigation-2026-09-13.md)。

- 文章支持按日期文件名、分类目录和正文自动补全元数据；英文留空时回退中文，文章列表分类显示英文 ID。见 [文章写作](article-authoring.md) 与 [构建修复记录](archive/2026-09/article-build-2026-09-13.md)。

- 作者文案入口集中在配置；分类/系列 ID 从资料自动派生，额外资源收录单独配置。当前工作区已恢复 `letters`，移除 `essays`；分类选择后显示英文所属名称，角色卡片保留花体角色名与英文题签。见 [分类记录](archive/2026-09/category-localization-2026-09-13.md)。
- 全站静态 Open Graph/Twitter 分享信息与 canonical；固定默认分享头像，文章封面优先，并附带文章日期。目标聊天平台效果待发布后验证，详见 [分享记录](archive/2026-09/link-sharing-2026-09-06.md)。
- 会话角色 favicon 与首页头像同步；标签页隐藏时随机多语言祝福，返回恢复原标题。
- Blog/栏目页按需本地全文搜索；组图图片两侧箭头与防惯性连跳的滚轮导航，放大和下载弹窗滚动隔离。

- Astro 文章和资源 Content Collections。
- 首页、博客导航、栏目页、文章页与资源页。
- 文章标签、年月时间线，以及默认关闭、无边框、由正文右下缘低对比刻度触发的 H2–H4 文章目录。
- Category / Series 共享对齐入口；系列总索引按 category 分组，自动排除空系列。
- 文章底部“正文与附件 → 系列 → Giscus 评论”，其他页面不加载 Giscus。
- 原比例等高行式画廊、按需全屏看图、图片内聚操作与原图选择下载，不展示 PSD 或作者跳转。
- 稀疏资源筛选不拉伸页首；文章 CDN 图片在构建时补尺寸，评论预留高度，全站滚轮使用原生滚动（定点导航仍平滑）。
- Cloudflare R2/CDN 资源清单，以及原图、Character 和首页头像分发。
- 26 张独立插画 cover 上传 R2 `covers/`，高清图按需加载；2 款像素图复用。原有 22 张封面的历史体积优化数据见阶段记录。封面发布前校验 CDN 字节，清单重建保留封面并验证来源。
- 基于原图哈希、目标哈希和参数的 CDN 图片增量跳过。
- GitHub Actions 中的 Astro 构建缓存。
- `npm run post:new` 中文文章创建命令。
- `npm run content:check` 跨内容检查。
- Node 单元测试、`astro check` 和独立 Edge / Chromium 浏览器回归测试。
- Astro 7 与 unified Markdown 处理器配置。
- 生产主站由 Cloudflare Pages 构建与发布。

## 内容系统

文章位于 `src/content/weiser-posts`，资源位于 `src/content/resources`。

文章栏目定义在 `src/config/content/blogCategories.ts`，系列定义在 `src/config/content/blogSeries.ts`。系列 ID 由 Schema 约束，`series` 和 `seriesOrder` 必须同时填写。

资源类型与状态定义在 `src/config/content/resourceTypes.ts`。资源 ID、路径、日期和文章常见 Markdown 问题由内容脚本补充检查。

## 图片系统

插画原图与 WebP、Character 图片和首页轮换头像通过 Cloudflare R2 提供；PSD 已从远端清理，PSD／AI 不再上传，一个历史 AI 对象保留。仓库提交 `asset:` 清单，网站构建不再生成资源 WebP。2026-09-29 新增三组资源，详见 [执行记录](archive/2026-09/r2-resource-update-2026-09-29.md)。

显示版本参数：

- 普通 display：最长边 3200，质量 95。
- 资源列表 cover：最长边 960，质量 92，内容哈希文件名。
- Character cover：最大 1200×1600，质量 94。
- Character preview：最大 3200×3200，质量 96。
- avatar：384×384，质量 95。

只有作者主动运行素材准备命令时才会扫描原图并计算哈希；`assets:prepare` 对未变化图片跳过压缩。独立 `assets:covers` 会重新生成当前公开列表的候选 cover，相同输出保持相同 URL，上传时跳过已有版本。Astro 仍会完整生成静态站点和部署产物；当前没有页面级增量部署。

文章本地图片由 Astro 优化。文章专属图片采用 Markdown 文件旁的同名目录，共享图片放在 `src/assets/images`。

## 当前维护边界

- 保持当前暖纸、洛可可暗纹、克制安静的长文风格（正式首页 `/` 独立保持六幕交互舞台氛围）。
- 不在普通维护任务中大规模修改 UI。
- 不引入图片搜索命令，也不在 CI 中保存 R2 凭据。
- 资源压缩参数按显示用途分档；升级参数前先做局部清晰度与体积评估。
- 不把资源页改造成商城或重型图库。

## 已知风险

- 资源迁移后，生产产物已由约 598.8 MiB 显著缩小；数值会随本地 UI 与文章图片变化。原图仍完整保存在作者素材目录和 R2 中。
- 运行 `assets:prepare` 时仍需读取原图和目标图计算哈希。
- 复杂交互主要集中在 PhotoSwipe 看图器、EPUB/Kindle 沙箱阅读器、云端讨论与 Console 工作台，后续修改需要单独验证键盘、滚动锁和 reduced-motion。
- 资源许可证内容需要作者人工确认，自动检查不替代授权判断。
- 资源原图尚无强制下载响应头，目前在新标签打开后保存；远端 PSD 已于 2026-09-29 清理，后续上传只接受图片。
- 历史临时目录清理结果不代表当前权限；保留规则见 [架构说明](architecture.md)。额外资源收录已纳入内容交叉校验；全仓配置业务校验与浏览器 CI 持续按 [工程治理](engineering/README.md) 维护。

## 日常验证

```sh
npm run post:new -- --help
npm run content:check
npm test
npm run typecheck
npm run check
npm run test:browser
```

主要文档：

- `docs/article-authoring.md`
- `docs/maintenance.md`
- `docs/resources.md`
- `docs/deployment.md`
