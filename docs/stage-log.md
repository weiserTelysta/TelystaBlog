# Stage Log

## 2026-12-18：紧急隐藏首页人物剪影与公开页面品牌入口

- **紧急展示处理**：新增 [`src/config/siteVisibility.ts`](../src/config/siteVisibility.ts) 统一开关，当前 `homepageSilhouettes: false`、`brandEntry: false`。首页六幕不再渲染六份人物剪影及同源小鸟、轮廓光、人物内光与精灵表；公开页面（`/prologue/`、`/resources/` 等所有 `EditorialLayout` 页面）隐藏桌面侧栏品牌入口与移动抽屉品牌链接，移动端左上角改为无品牌的两线导航按钮，`<noscript>` 同样保留可用导航。保留首页 `Telysta` 花体字签名、正文角色立绘、favicon、Console 与全部源素材。
- **实现与验证**：`index.astro` → `renderVespers` → `bundle.mjs`/`stage.js`/`scenery.js` 注入开关并保护人物缺失时的动画路径；关闭时首页单文件约 366 KB → 214 KB，HTML 不含 `silhouettes.webp` 或 `data:image/webp` 蒙版。`src/vespers/check.mjs` 覆盖隐藏态并同时保留恢复后的完整人物断言；`src/vespers/measure.mjs` 改为等待 `.shot`；生产浏览器测试与兼容用例已同步。详见 [紧急修复记录](emergency-2026-12-18-home-silhouettes-and-brand.md)。
- **发布**：PR [#20](https://github.com/weiserTelysta/TelystaBlog/pull/20) 合并为 `94a92d4`，`Verify main` 成功；Cloudflare Pages 生产部署 `2d96dcf1-ce7e-4941-8435-d7c09cd1816e` 已生效，`telysta.com` 的 `telysta-commit`、六幕隐藏态、品牌入口隐藏与桌面/移动导航均经 Chromium 与 WebKit 线上复核通过。

## 2026-12-17：六幕舞台升格为正式首页 `/`、序章迁至 `/prologue/`

- **首页升格与去除「夜廊」标识**：将自包含六幕交互舞台（`src/vespers/`）正式切换为站点首页 `/`（`src/pages/index.astro`），彻底移除页面标题、描述、无脚本目录及侧栏/抽屉文案中的「夜廊」字样，标题统一为 `Telysta`，移除 `noindex` 并由 `index.astro` 注入 canonical、Open Graph、Twitter、JSON-LD、sitemap 与 RSS 元数据（保持零外部子资源请求）；左上 `Telysta` 签名点击平滑返回首幕，首幕人物剪影直达 `/prologue/`。
- **序章迁移与旧径重定向**：新增 `src/pages/prologue.astro` 承接原 `Home.astro` 序章页，删除 `src/pages/vespers.astro` 并在 `public/_redirects` 为 `/vespers`、`/vespers/` 添加 301 重定向至 `/`。同步将 `shared/contracts/siteDisplay.ts` 的 `prologue` 链接指向 `/prologue/` 并放行 `validDestination`；收口 `EditorialLayout.astro` 与 `editorial-shell.css` 中桌面侧栏及移动抽屉品牌标为单一 `/` 入口（移动端所有栏目统一通过左上头像开启抽屉）。
- **Worker、Sitemap 与性能预算对齐**：更新 `workers/console/src/syncStatus.ts` 与 `workers/publisher/src/publication.ts` 的展示指纹校验路径至 `/prologue/`；`scripts/sitemap.mjs`、`scripts/verify-public-output.mjs`、`public/llms.txt` 纳入 `/prologue/`；`scripts/measure-site.mjs` 与 `docs/engineering/performance-budgets.json` 增测 `/prologue/` 并为 `/` 单文件自包含首页建立专用预算（HTML <= 540 KB，JS/CSS/图片/字体均严格为 0，CLS <= 0.01）。

## 2026-12-16：双轨退役、全站地基加固、三路 Review 修复与文档对齐

- **彻底斩断双轨并存与零循环依赖收口**：
  - 将遗留的 `/blog/` 与 `/blog/category/[category]/` 统一收口至 `Essays.astro`（补齐 `defaultCategory` URL 同步、重置/前进后退历史一致、SSR 年份锚点/空状态隐藏与自定义分类描述）；将 `/ebooks/*` 书架迁入 `EditorialLayout`（移除 `site-tokens.css` 全局 `:root` 变量覆盖与重复留白、修正双站名 `<title>` 及 320px 分页单行排布）；为 `/ebooks/read/` 建立轻量 `ReaderLayout.astro`（补齐链接样式、暗夜 `color-scheme: dark` 与首帧主题防闪屏）。
  - 彻底删除旧暗色星空壳（`Layout.astro`、`StarfieldBackground`、`shared/browser/starfield/`）、`src/components/blog/`（含 React `CategoryAccordion.tsx`）、整个 `design-lab/` 目录、`lab-palettes.css`/`article.css`/`Series.astro`/`scripts/lab-public-assets.mjs`、不可达 `publicFrontend = false` / `lab:update` 死分支，卸载 `@astrojs/react`/`react`/`react-dom`/`motion`（-54 npm 包），移除 ~3.3 MB 无引用死资产，将本地后台箔面样式迁至 `scripts/admin/ui/foil.css`；在 `editorial-shell.css` 恢复 `html.is-page-scroll-locked` 与 `.has-modal-open .page-scroll-indicator` 规则。
  - 消除 `workers/console/src/authTokens.ts` 与 `avatars.ts` 之间唯一一处循环依赖（`avatarUrlFor` 下沉至 `permissions.ts`），全仓库组件与模块图达到 **0 cycles**。
- **会话续期、友链防刷与 Console 模块拆分**：
  - 站内讨论接入 15 分钟短令牌过期自动静默续期，并在三路 Review 后补齐四项关键加固：受保护书目 `POST /api/comments` 先校验 `signedIn(user)` 返回 `401 SESSION_REQUIRED`（避免返回 404 绕过续期清空草稿）；移除 `ensureSiteSession()` 旁的 `.catch(() => null)` 防止瞬时 503/429 误登出抹除草稿；写操作续期后核对 `refreshed.user.id === expectedUserId`；`/api/auth/refresh` 遇到明确 `401` 时主动 `clearSessionCookies()` 阻断死 Cookie 30 秒轮询风暴。
  - 友链申请新增防浏览器/密码管理器自动填充蜜罐（`contact_fax_ext` + `autocomplete="one-time-code"` + `data-1p-ignore`/`data-lpignore`/`data-bwignore`）及 D1 原子 50 条/天全站上限（幂等重试放行、蜜罐与参数错误不消耗配额）。
  - 将 772 行 `workers/console/client/auth.js` 拆分为 `auth-copy.js`、`profile.js` 与 `auth.js`，其余 8 个客户端模块直接依赖 `auth-copy.js`，`operations.js` 文件上传改走 `c.api` 自动续期。
- **夜廊 `/vespers/` 视觉、交互与 Safari 稳定性全面升级**：
  - 统一六幕人物为象牙白剪影（移除 `src/vespers/telysta.webp`），保持人物作为唯一入口并将首幕序章（`prologue`）链接指向主站首页 `/`；配色收敛为「赤丹 / 冬庭 / 烛金」三套；悬停/聚焦人物时沿真实 Alpha 轮廓泛起双层星光外晕并与脚下星阵纯 `opacity` 光环联动提亮；新增由 `pages` 动态驱动的可扩展星尘进度轨（桌面右侧竖轨 + 悬停罗马数字/中文提示牌，移动端底部安全区水平星尘轨，超过 8 幕自动紧凑排布）。
  - 彻底修复第一幕尖拱正中因侧墙矩形留缝与拱顶竖线形成的竖向光斑及硬边斜线阴影，改为沿尖拱 `#curve` 闭合的逐层哥特穹顶阴影环，令光线自圣坛自然柔和衰减。
  - 将第四幕《The Library》定型为轻量化星空露台：清理冗余四建筑切换器与 4× 书墙地面重绘倒影，修复原版无透视浮空圆拱、空中起线吊灯与截断壁柱，重建严格一点透视的通高壁柱、连续檐口、栏杆落地灯柱与开阔夜空玫瑰星轮；并将右侧 `THE LIBRARY` 章节标识由竖线改为水平右对齐眉题，消除与右侧星尘进度轨的双竖线视觉冲突。
  - 移除动画 SVG 组上的 CSS `filter` 与面板 `backdrop-filter`，消除 macOS Safari Retina 切幕崩溃与卡顿；优化滚轮手势状态机，吸收触控板连续惯性防止一次跳多页并消除惯性尾段响应迟滞；内联站点图标 `favicon-32x32.png`、`<meta name="description">` 与完整 `<noscript>` 目录，单文件产物由 644 KB 缩减至约 480 KB。
  - 补全 `src/vespers/check.mjs` 的星尘轨防遮挡、macOS 滚轮惯性单页锁、WebKit 快速切幕悬停压测与 12 幕扩展断言，并同步更新 `src/vespers/README.md`；顺手修复 `tests/browser/seo-about.spec.ts` 在空书单配置下的 `Set<string>` 类型推断问题。
- **测试体系与文档全面对齐**：
  - 清理 9 组绑定旧壳的失效浏览器用例，将 6 组有效用例（简谱、匿名点赞、无 JS 分享元数据、永久链接重定向、robots/sitemap/404、文章稳定性）并入 `playwright.compat.config.ts`，修复 `article-toc.spec.ts` 与 `library-access-reader.spec.ts` 过时断言，并新增 `/blog/category/[category]/`、友链蜜罐/限额、评论自动续期（含瞬时故障保草稿）与 `profile.js` 改密浏览器测试。
  - 清理 5 个已合并本地分支与 `.tmp/` 1.2 GB 历史临时文件，同步更新 `README.md`、`docs/architecture.md`、`docs/asset-ownership.md`、`docs/cloudflare-builds.md`、`docs/deployment.md`、`docs/local-admin.md`、`docs/maintenance.md`、`docs/resource-archives.md`、`docs/current-status.md` 与 `docs/engineering/*`（含自动重建的 `component-register.md`）。

## 2026-12-08：二次细节精修（首页字重、Resources 精简、Essays/Series 合并、侧栏图标与 Console 空间布局）

- **首页导语字重一致性与建站日期核对**：定位并修复 `Home.astro` 导语第 8–9 段因 `.is-closing` 降为 `--ink-secondary` 造成视觉字重偏轻的 Bug，统一全部 9 段为 `var(--ink)`、`font-weight: 400` 与 `font-synthesis: none`；核对 Git 全库最早提交为 `80b0ed7b`（`2026-05-25 13:32:16 +0800`），确认 `firstStarDate: '2026-05-25'` 已与首次提交日期一致并注明于 `siteContent.ts`。
- **移动端头像导航恢复与桌面侧栏图标重绘**：还原移动端（`<= 900px`）点击左上角 `<BrandIdentity />` 打开导航抽屉的设计，彻底去除多余的 `Menu` 按钮；桌面侧栏底部改用参考 Lucide `chevron-right` 的极简细线单折角 `>` / `<`（`viewBox="0 0 24 24"`, `stroke-width="1.45"`）。
- **Resources 资源站多列网格精简**：撤下跨栏特写与单行宽条，统一为资源站式多列网格（桌面 3 列 / 平板 2 列 / 手机 1 列，单条亦只占一列），每条卡片仅显示「图片 + 标题 + 介绍 + 日期」四项核心信息，超过 3 项自动启用筛选与分页（12 项/页）。
- **Essays 单行顶栏与 Library 同款下拉筛选**：将 `手记 / 系列` 切换器并入顶栏主行（取代冗余的「全部 · N 篇」单独一行），复用 `Library` 同款默认收起的丝绸暗纹分类下拉面板（支持点击外部与 Escape 收合、反选复位与重置按钮），并与搜索/计数同排对齐。
- **阅读页细节与《元素法典》历史论述聚焦**：移除文章页头（`ArticleHeader.astro`）元信息底部分割横线；将桌面端（`>= 1240px`）右侧「章节」目录整体下移至 `clamp(168px, 21vh, 224px)`（与正文首段自然齐平，展开更从容）；删除《元素法典》索引页中关于 Anything V3 / Yuno779 的旁证段落及对应链接，改由「跨语种传播与技术文化记录」与「历史意义与保存价值」聚焦文献在提示词阶段实践、民间社群协作与数字史料保存上的核心价值。
- **清除旧版受邀书目公开入口**：移除 `/library/` 底部的「受邀藏书入口」，并将 `/ebooks/read/` 与 `ProtectedBookView.astro` 中的「返回受邀书目」统一为指向 `/library/` 的「返回书室」。
- **Console 空间布局重构**：将 `workers/console/public/style.css` 及 `auth.js`/`operations.js`/`workspace.js` 的平铺左贴布局重构为 `1040px` 居中阅读轴与暖纸半透明面板体系——修复 `.records > li` 缺失 `display: flex` 导致的垂直平铺，账户设置改为「账户资料 / 登录安全」桌面双栏、站点设置与数据备份改为双栏卡片网格、内容表格改用细线无斑马纹排版并右对齐表头操作列、系列编辑与文档编辑区统一面板层级与间距；保持 390px 与 200% 缩放零溢出及导航抽屉开合零偏移。
- **验证（全绿）**：`npm run check:all`（349 文件 + 27 Design Lab 文件 0 错误 0 警告、177/177 单元测试、1,581 页构建、`verify:output` 通过）；`workers/console`（typecheck + 43/43 测试）；`workers/library-gateway`（11/11 测试）；`npm run test:production`（Chromium + WebKit 82/82 全通过）；`npm run test:compat`（全通过）；`tests/browser/console-quality.spec.ts`（7/7 通过）；`design-lab/verify/verify-resources-scenario-b.mjs`（Chromium + WebKit 通过）；`scripts/measure-site.mjs --verify-budgets`（12/12 通过）；`npm run docs:check -- --strict-archive` 通过。

## 2026-12-08：基于线上基线的全站视觉、导航、阅读器、筛选与档案精修（R1–R12）

- **分支统一（R1）**：将 `redesign/design-lab` 12 月 2 日本地实验原型归档保存至 `8aed080`，切换并快进 `main` 至线上实际部署基线 `origin/main`（`a5d1368`），后续全部优化直接落地于统一 `main` 分支，保留全部既有永久链接、洛可可连续丝绸提花背景与 Astro 零新增框架架构。
- **书室分页、在线阅读器与 SEO / Cloudflare 治理（P0 · R5 / R6 / R10）**：
  - 将 `LIBRARY_PAGE_SIZE` 调整为 `20`（整除 5 / 4 / 2 / 1 列，消除桌面端末行缺位），书室底部 `.lib-pager` 升级为居中数字页码与页码直达表单，加固阅读器链接防 `/library/read` 404 死分支，并统一 `/resources/` 与 `/library/` 尾斜杠。
  - 全面修复 `/ebooks/read/` 在线阅读器：接入暖纸（默认）/ 暖米 / 暗夜三主题（`vt.reader.theme` 实时同步 iframe）、后台全局页码（`book.locations.generate(1024)`）、激活可见跳页表单与越界 `aria-live` 提示、URL `?loc=&page=` 双向同步、`Promise.allSettled` 与字体 MIME 白名单、XHTML/SVG 命名空间兼容、`401/403` 登录与受邀入口恢复链接、`aria-disabled` 边界保焦、`Home`/`End`/`Space` 快捷键与横向滑动手势，以及 `375px` 窄屏零溢出换行工具栏。
  - 移除《元素法典》卷页侧栏冗余的「文内编者注」折叠索引，保留原文编者注与 Word 原件批注；为 63 张法典图版注入原生 `width`/`height`；首页底部每日书籍改为 `loading="lazy"`，`/resources/` 首屏封面支持 `eager`；移除无用 `fonts.css`、底纹 `<link rel="preload">` 与全站误载的 `article.css`。
  - 补全 `public/_headers`（`/_astro/*` 长效 immutable 缓存，严禁写入 `X-Robots-Tag: noindex`）、`public/llms.txt`、`data/seo/crawler-policy.json` 非正文 JSON 与受邀目录排除、`structuredData.ts` 新版集合页 `CollectionPage` 识别，并在 [Cloudflare 生产构建](cloudflare-builds.md#静态缓存头ai-抓取策略与-cloudflare-控制台核对清单) 写明控制台三项人工配合清单。
- **全站视觉、侧栏、阅读流、面包屑、建站夜数、筛选系统与《元素法典》索引（P1–P2 · R2 / R3 / R4 / R7 / R8 / R9 / R11）**：
  - 全量清除 `--hierarchy-wash` 半透明矩形底块，悬停与引用改为强调色、字重或极细边线；统一 `.section-label` 排版（`13.5px`、`font-weight: 400`、`font-synthesis: none`）；重构 `Resources` 为自适应密度构图（单条目跨栏编辑特写 / 2–3 条双栏 / 4+ 三栏）。
  - 桌面侧栏收起/展开开关迁至底部并补全 `[` 快捷键，顶部 `BrandLogo` 回归首页链接，收起态恢复 `Ab`/`Rs`/`Co` 可达性；移动端顶栏分离左侧首页 Logo 与右侧 `Menu` 抽屉按钮；统一全站 `TOP ◇` 返回顶部按钮并消除 `damask-silk.css` 全部 `!important`。
  - 文章阅读页接入 `<EditorialBreadcrumb />`、中文日期去重、Shiki 亮/暗双主题与暖纸代码块、亮色语义变量、H2/H3 字号收敛、`>= 1240px` 右侧目录（与 H1 齐平、高至 `520px` 并带边缘渐隐遮罩）及 200% 缩放防溢出；首页 `<FirstStarColophon />` 按北京时间（`+08:00`）含首日（`+1`）动态计算夜数；`Essays` / `Gallery` / `Series` 按方案 B 共享 `sectionFilter.ts`（`pushState`/`popstate`、反选复位、重置按钮、移动端零 CLS 折叠抽屉）并修复 `Gallery` 缩放残留卡片 Bug。
  - 依据可核验史料精修《元素法典》索引页（`src/config/content/archives.ts`）的「背景与保存说明」与「参考来源」，明确区分官方确认泄露的专有软件与源代码、限定负向提示词贡献边界与 Anything V3 社群旁证，并清理 8 个孤立未引用的 `src/assets/images/series/*.webp` 文件与 `cool`/`nocturne` 调色板隔离（移至 `lab-palettes.css`）。
- **验证（本地全绿）**：`npm run check:all`（349 文件 `astro check && tsc --noEmit` 0 错误 0 警告、177/177 单元测试、1,581 页生产构建、`verify:output` 1,613 HTML + 1,421 sitemap URL、`lab:check` 27 文件 0 错误）；`npm run test:production`（Chromium + WebKit 共 80/80 全部通过）；`npm run test:compat` 全部兼容浏览器场景（含 `reader-navigation`、`library-access-reader`、`cloud-comments`、`article-series`、`console`、`library-shelf` 等）全部通过；`design-lab/verify/verify-resources-scenario-b.mjs`（Chromium + WebKit 全部通过）；`node scripts/measure-site.mjs dist .tmp/measure-report.json --verify-budgets`（12 次冷启动测量全部满足 CLS 与资源预算）；`workers/library-gateway`（11/11 通过）；`npm run docs:check -- --strict-archive`（651 处相对链接与锚点全部有效）。

## 2026-12-01：前端空气感阅读重构、花卉精修与轻盈提速

- **阶段 1（视觉止痛）**：按 `132×56` 统一比例重绘 `src/assets/images/decorations/archive-forget-me-not.svg`，降低明度与不透明度融入夜空，展开直接 `data-petal` 并在 `HomeArchive.scss` / `HomeFlowerTrail.astro` 补齐 hover 旋转舒展与碎瓣流势；重构 `/resources/` 索引页为隐藏可见大标题、无边框左侧淡线典籍陈列，移除历史遗留的「浏览画廊作品」链接；统一文章页点赞与评论图标为 15px 极细单色线性风格并与日期同行紧凑排布，SSR 预渲染 `ReactionButton` 骨架消除首屏 CLS；隐藏资源页原生滚动条；修复中屏（`<= 1359px`）文章页 `BackToTop` 与目录触发器重叠。
- **阶段 2（空气感阅读）**：取消阅读页 `#141b23` 灰青切色与顶栏宽幅跳变，全站统一 `#070a10` 深夜底；将 `--reading-measure` 调整为 `680px` 并统一至文章、博客列表、About、系列与文献阅读页；将 `ArchiveReader.astro` 重构为居中单栏 + 左侧默认收起的 `« / »` 可折叠卷目抽屉（整合分卷、章节、原件批注与编者注），将 DOCX 卷首机械封面段落收敛为低调扉页题记。
- **阶段 3（轻盈提速）**：`astro.config.mjs` 启用悬停 `prefetch`（`/console/` 登录入口禁用预取，避免增加 Console Worker 请求）；`CategoryAccordion` 改 `client:idle` 消除 `/blog/` 首屏 React 水合阻塞；移除文章列表重复位移动画与星空 2.2s 全屏 `filter` 淡入；将 `photoswipe/style.css` 与 `katex/dist/katex.min.css` 改为按需载入；优化书室首屏前 8 本封面 `eager` 加载与搜索栏无脚本兜底消除 CLS；优化 `starfieldRuntime.ts` 与 `clickEffects.ts` 去除逐帧 `shadowBlur` 并对 `subtle` 变体降频至 24fps；统一首页二维码弹窗与分类风琴接入 `lockPageScroll` / `has-modal-open` 暂停背景星空。
- **Cloudflare 边界与回归修复**：未修改任何 R2 对象键、Worker 路由或 API 契约，保留 `tokens.css` 与 `starfieldRuntime.ts` 对 `workers/console` 的完全兼容。验证过程中同步修复 4 处细节：将动态 CSS `import` 从 `resourceLightbox.ts` / `articleImageViewer.ts` 移至运行时调用方以保持纯 TS 单元测试兼容；修正 macOS APFS 大小写不敏感与 `/var` 符号链接导致的后台路径安全检查误判（`scripts/admin/store.ts`、`tests/helpers/admin-fixture.ts`）；文章页桌面端点赞状态提示改右对齐锚定消除 768px 下 200% 字号横向溢出；画廊看图器禁用 PhotoSwipe 默认 `trapFocus` 延迟抢焦并改由作用域 `focusin` 守卫接管；《元素法典》抽屉内源件批注改用 `button[aria-expanded]` 避免与外层 `details` 嵌套冲突；恢复 `MarkdownPage` 40px/30.4px 标题类。
- **完整验证（本地）**：安装 Node.js `v22.23.5`（`~/.local/node`）、根目录与双 Worker 依赖及 Playwright Chromium。`npm run check` 通过（`astro check && tsc --noEmit` 0 错误 0 警告、164/164 单元测试、1,194 份内容零错误、简谱检查通过、1,578 页生产构建 4.4s）；`workers/console`（typecheck + build + 43/43 测试）与 `workers/library-gateway`（typecheck + 11/11 测试）全部通过；17 组 Playwright Chromium 浏览器回归（`home-navigation`、`home-contacts`、`navigation`、`page-experience`、`article-toc`、`article-images`、`article-series`、`category-series-scores`、`archive-reading`、`resources`、`gallery-ebooks`、`library-shelf`、`cloud-comments`、`quote-selection`、`loading-stability`、`native-scroll`、`reader-navigation`）全部通过。改动均保存在本地提交，暂未推送远端。

## 2026-11-14：全库复核与8份新书入库

- Windows原生枚举及SHA-256复核705份、19,125,462,595字节；原697份内容全部保留，68份本地路径变化没有触发重复上传。旧公开632份R2对象和大小一致，624份原封面对象齐全。
- 仅复制8份根目录新书到临时分类批次，按明确名单上传34,447,797字节原文件和7张原封面；新增文件及封面均通过rclone MD5比较。原名《饱食穷民》的AZW3实际为《日本世相》四册，按合集建一条书目。无封面的《南斯拉夫兴亡》保留文字占位。未移动原件、未删除对象、未重发65份原排除项。
- 书室合并为640条、168个细类，总览639条；作者证据增至128条，新增分类依据和持久对象key保存在 `data/library/ingest-2026-11-14.json`。640份完整公开审计清单采用新前缀 `catalog/2026-11-14-reconciled/`，705份个人完整盘点留本地。连同此前已准备的书单、搜索、分页及布局改动完成发布检查，文章编辑继续保留在工作区。

## 2026-11-14：书单筛选与入库Skill

- 按作者追加反馈移除书架可见标题区，保留语义H1；桌面四列、列表封面100px、详情240px（手机分别104／200px），书名和作者固定两行并提供完整悬停标题，格式位置对齐。详情去除Library眉题、重复生成简介与语言代码，书名标题上限29.6px；修正《玛拉兹英灵录》第二卷外层引号与作者／Jass译者混合，第120条证据保存。首页栏目入口字重450，其余页面排版不变。
- 分类默认收起；全部藏书631份，大类下有中图法细类Booklists，632份公开书目中1份仅在对应书单展示。总览及大类搜索不泄露仅书单条目，父书单封面也不预览该条目。新增按需请求同站书目元数据的书名／作者与格式组合筛选、URL恢复、数字页码和跳转；原生分类、书单与页码无脚本可用，不预加载书籍。
- 新建 `.agents/skills/telysta-library-ingest/`，覆盖本地原件、书目、R2书籍／封面／审计清单、Git与部署边界、增量批次、中图法22大类和现有164细类、成人题材／隐私／待核对内容处理。Skill验证通过。再次使用Windows原生核查此前撤下的65份漫画原文件全部在原目录，未移动、未删除；本轮没有恢复不能处理的公开分发，也没有上传或入库作者截图中的新书。
- 验证：150项单元测试、9项Python工具测试、14项真实书架／筛选／菜单键盘／字号／动效／无脚本浏览器场景和6项独立布局测试通过。完整构建与视觉复核见本轮日志 `.tmp/ui-2026-11-14/`；作者现有文章改动继续保留。

## 2026-11-14：书目作者核对与页面体验统一

- 首页和站内页面改用作者指定中文名称与介绍。页面主标题从About最大58.4px、Gallery／Ebooks44.8px、系列51.2px等独立数值，统一为原文章最大40px、1.2行高；手机390px均为30.4px。首页身份Hero和正文排版角色保留。共享Layout补齐220ms原位透明度入场，不增加导航等待，减少动态直接显示。
- Windows原生枚举与697行CSV、全文件SHA-256交叉核对，修正WSL枚举遗漏的初步结果。原作者空缺372条，EPUB补274条，另外98条逐项核对并保存出处／文件内证据；再校正21条原有署名误填，共119条核验记录。佚名、编选、译者和2份部分核验的多作者合集明确区分。新CSV保留原文档，本地和R2对象路径分别记录。
- 电子书使用作者指定的独立bucket与 `library-files.telysta.com`。原库混有65份成人向及未核对漫画，已撤回自动上传的这部分公开副本和衍生封面，原文件保留本地；公开632份，并使用相同选择规则约束后续准备与上传。书籍632份、封面624份的原生MD5比对零差异。新增离线同步、EPUB元数据提取、可复现书目生成及9项Python测试；没有将离线工具加入网站构建，也未部署下载限流或在线阅读器。
- 验证：完整检查通过（147项单元测试、类型检查和生产构建）。浏览器标题／文案／原位入场／减少动态、键盘、无脚本与目录回归通过；新书室、文案、字号、入场和SEO共11项浏览器测试通过；另有6项独立书架布局测试通过。既有画廊的3项真实CDN图片场景在环境代理下通过，1项等待远端图片20秒超时；其余目录、滚动与导航回归通过。作者正在编辑的文章移动、正文与新文章保留在工作区；新文仅由现有工具补固定UUID以解除构建阻碍。

## 2026-11-13：Gallery 与 Ebooks 实现

- 正式画廊移至 `/gallery/`，首页改为 Gallery 并新增 Ebooks 入口；保持 28 条公开视觉资源、现有 PhotoSwipe、图片与下载管线。旧 `/resources/` 使用轻量静态跳转，开启脚本时保留查询和片段，无脚本回退画廊总览；旧页排除于 sitemap。
- 新建独立书目集合与默认隐藏的草稿模板。Ebooks 为四列无边框左右图文条目，窄屏按三／二／一列调整；书名／封面进入固定 ID 详情，格式链接指向 R2 EPUB／PDF。列表与详情不预取书籍正文。新增共享元数据校验、重复 ID／格式检查及 R2 URL 约束，原字体与原有文章编辑保留。
- 实际书籍尚未添加，正式页面显示空书架。采用临时测试书目，在独立构建目录验证长书名、多作者、断点、键盘、详情、下载链接与草稿隔离；测试源文件自动清理，正式产物不含测试书。
- 验证：完整检查通过，144 项单元测试、97 份内容零错误／警告、3 份简谱、43 页正式构建。55 项相关浏览器场景通过，包含 6 项独立书目测试与 49 项画廊、导航、搜索、滚动、SEO、字体回归；核对桌面／手机预览。日志及测试布局截图位于 `.tmp/ebooks-2026-11-13/`。R2 上传响应头和书目示例见 [维护指南](ebooks.md)。

## 2026-11-13：字体与标题发布收尾

- 完成 11 月 9 日字体子集与正文 H1 优先的实现收尾。完整检查通过：141 项单元测试、96 份内容、3 份简谱与 41 页构建，类型检查零错误／警告。12 项浏览器场景通过；额外验证开发页面自动更新字体并恢复缓存，三份完整源字体哈希不变。手机／桌面截图保留原有版式与字体角色。
- 根据 26 条公开插画、2 条公开图像和 48 条插画草稿，整理 [Gallery／Ebooks 分区建议](archive/2026-11/gallery-ebooks-proposal-2026-11-13.md)，涵盖旧网址、筛选兼容与独立书目数据；页面改造尚未实施。

## 2026-11-09：正文 H1 优先与构建时字体子集

- 按作者确认恢复正文 H1 → frontmatter → 文件名的显示优先级，覆盖列表、文章页、系列、搜索、SEO 与后台预览。确认拜占庭文章本地 H1 更新此前未提交，发布该行更新；其余正文编辑保留。
- 将字体优化接入 Astro 构建与开发流程：文楷收集首页组件和配置，Cinzel／MonteCarlo 收集全站文本源码，识别 Unicode／HTML 数字实体并保留 ASCII。使用 HarfBuzz/WASM 生成 WOFF2，生成物仅在 `.astro/web-fonts` 缓存；字集、源字体或锁文件变化会失效，无需手动生成或 Python。三份完整原字体不变，OFL 随站发布。
- 新增真实字体 cmap 验证：第一次子集不含“龘”，添加文案后下一次构建自动包含该字，网址更新，源字体字节保持不变；相同输入复用缓存。浏览器检查生产只请求 WOFF2，不请求原 TTF。

## 2026-11-08：标题优先级与导航请求排查

- 定位《拜占庭的赠礼》显示短标题的原因：列表辅助函数、Markdown 插件与后台预览优先使用正文 H1，覆盖作者显式填写的 `title`。统一为 frontmatter 优先，缺省时保留 H1／文件名自动补全，文章页直接使用归一化标题；递增内容渲染版本使缓存失效。
- 修正 Blog、首页 Resource Index 和分类 All Records 的尾斜杠，消除生产端一次 301。检查普通静态导航、脚本依赖、首屏绘制和图片请求；实测与未复现的严重延迟边界见 [完整排查](title-navigation-audit-2026-11-08.md)。
- 首次上线后继续复现：首页 14 MB 文楷仍在下载时，Resources HTML 首字节等约 8.1 秒、内容约 13.1 秒出现；只屏蔽该字体请求的对照约 0.36 秒出现，未发现主线程长任务。字体最终处理与标题优先级更正见上方 11 月 9 日记录。
- 同步写作、后台、配置、架构和文档索引；作者未提交的文章正文编辑保持原样。既有字体、阅读版式和目录原位淡入行为保留。
- 验证：类型检查零错误／警告，139 项单元测试、96 份内容检查、3 份简谱及 41 页构建通过。9 项相关浏览器场景通过，覆盖无脚本导航、390／1440px 标题与系列、搜索、分享／JSON-LD、旧链接及首页布局；新增系列标题断言最初误选整个链接，限定标题元素后两种宽度均通过。核对手机／桌面截图，82 个本轮文档本地链接有效。日志位于 `.tmp/navigation-2026-11-08/`。

## 2026-11-03：目录原位淡入与点击位置调整

- 按作者反馈去掉选中块状底色、悬停底色与选中竖线，选中项仅改变文字颜色和适度字重；保留原有层级引导线、`aria-current` 与键盘焦点框。
- 作者确认目录“只在原位淡入，不要横向移动”：移除桌面与窄屏面板的横向 transform，点击原按钮后以共享 220ms 变量淡入／淡出。桌面面板始终位于正文右侧留白，动画过程不跨越正文。
- 修正上一版“可见即不移动”的点击规则：点击靠近目录上／下边缘的条目时，使用原生平滑滚动移入舒适区，让后续内容露出；舒适区内点击保持稳定。滚动范围以列表首尾为限，保留长距离导航锁定与手动打断。
- 验证：完整检查通过（类型零错误／警告、139 项单元测试、96 份内容校验、3 份简谱与 41 页构建）；10 项目录浏览器场景通过。新增原位过渡中间帧、桌面不与正文重叠、无块状选中样式、底部点击后露出后续条目及舒适区内不重复移动的断言。底部案例采用真实坐标点击，避免测试工具预先将条目居中；核对桌面与手机截图。日志和截图位于 `.tmp/toc-refinement/`，作者正在编辑的正文保持原样。

## 2026-11-03：文章目录点击与侧栏动画

- 复现《拜占庭的赠礼》长文点击“伊斯兰崛起”后，正文仍在滚动而目录提前高亮“拜占庭移民”：原实现以固定 760ms 结束选择锁，高亮变化又绕过用户操作保护并强制瞬移目录。
- 分离打开定位、阅读跟随与点击显示三种行为；已可见的点击项保持位置，阅读跟随平滑滚动，鼠标查看／键盘聚焦／手动滚动期间不抢占目录。选中状态在正文实际停止滚动后恢复跟随，连续点击以最后一次为准，正文滚轮、触摸和滚动键可打断。
- 选中项增加月光蓝细竖线和低透明底色，通过共享 140／220ms 动效变量淡入、淡出；不移动文字或改变目录层级、正文宽度。保留键盘焦点框、`aria-current` 与原生链接的修饰键行为。
- 原生 `details` 收起时会提前隐藏内容，导致已有 transform／opacity 动画不可见；补齐 `::details-content` 的 content-visibility 离散过渡。旧浏览器保留原生开关回退，减少动态下全部即时切换。
- 验证：`npm run check` 通过（类型检查零错误／警告、139 项单元测试、96 份内容校验、3 份简谱及 41 页构建）。10 项新目录浏览器测试通过，覆盖开关中间帧、连续点击、长距离定位、手动接管、手机键盘／触屏、减少动态及无脚本回退；另验证系列导航、加载稳定性和原生滚动，共覆盖 28 项场景。
- 扩展回归首轮滚动条拖动失败，trace 显示 `client:idle` island 尚有 `ssr` 标记，指针事件早于交互初始化；补齐测试的 hydration 等待后，6 项原生滚动测试重跑全部通过，未改动滚动条组件。390／1440／1920px 截图保留既有风格，320–1920px 及目录断点检查无横向溢出、无页面脚本错误。日志与截图保存在忽略目录 `.tmp/toc-motion/`。
- 作者正在编辑的笔记引文格式保持原样，不纳入本次交互改动。
- 线上复核补充：目录跳转途中，其他控件已经处理的 Home／End 导航也应接管正文；中断逻辑现在尊重 `defaultPrevented`，只解除目录选中锁，不取消其他控件刚发起的滚动。该交叉操作纳入连续导航回归。

## 2026-11-03：WEISER 短编号与拜占庭文明史系列

- 20 篇文章保存固定 12 位短 UUID，正式网址统一为 `/blog/WEISER<uuid>/`；标题、目录与分类不再影响文章网址。新建命令与后台自动编号，手建文章用 `post:identify` 补号；重复运行不改已有编号，构建不写源稿。
- 当前文件名与已登记旧路径共生成 25 个文章静态跳转，包含 Commerce 目录迁移前的两篇笔记及 Lamy／Serava 旧路径。搜索、WikiLink、系列、分享信息与 sitemap 使用正式短链接。Giscus specific 映射保留既有 pathname 对应键。
- 七个栏目统一为 Weiser 所属，保留原有插画、颜色、版式、键盘与减少动态行为。保留 19 篇既有文章全文；《拜占庭的赠礼》保留新写原稿，补齐元数据并把 H1 调整到正文首位，通过既有内容校验，加入新系列 `byzantine-civilization` 第 1 篇。
- 同步写作、维护、架构、功能、后台、部署与文档索引；九月 WikiLink 记录注明已被本轮路由方案替代。245 个文档本地链接有效，完整规则见 [永久链接说明](post-permalinks-2026-11-03.md)。
- 验证：Astro／TypeScript 零错误／警告／提示，139 项单元测试通过，96 份内容零错误／警告，3 份简谱检查及 41 页生产构建通过。相关公开页面覆盖 48 项场景；加载稳定性测试改为直接使用正式网址后，4 项单独回归通过。11 项后台浏览器测试通过，含新建文章编号固定性。提供中文字体后另复核 7 项桌面／手机场景，截图确认原有视觉保留。
- GitHub Pages 工作流沿用 Node 22 与 `npm run check`。最初仅做本地提交，线上仍为旧版；用户授权推送后，提交 `4cb68c5` 的 [Actions 运行](https://github.com/weiserTelysta/TelystaBlog/actions/runs/41567770273) 中 build、deploy 均成功。已确认线上博客列表、拜占庭文章及 canonical、新系列、搜索索引和《低价螺旋》旧地址跳转正常。

## 2026-10-14：入口语气与分类标题两行

- 个人资料入口改为 Marginalia / A Little More，描述为“一些关于我的额外信息，留在这里。”；Markdown 页题为“一些额外的信息”，保留已确认的两段个人信息。
- 分类卡片展开标题统一为所属名／分类名两行，沿用英文、字体与动效；描述样式只作用于简介本身，避免影响标题分行。
- 修复减少动态效果下选中卡片仍运行入场动画、短暂隐去的问题；选中状态即时显示。
- 验证：134 项单元测试、36 页生产构建、17 项相关浏览器测试通过。320／390／768／1440／1920px 的七个分类标题均为两行、文字不溢出；核对手机与桌面 Alice 标题和首页入口截图，键盘、焦点及减少动态路径正常。
- 日志：.tmp/marginalia-two-lines-2026-10-14-check.log、build-final.log（同前缀）、browser-final.log（同前缀）；截图位于 .tmp/，不提交。

## 2026-10-14：分类英文与个人简介

- 分类入口与展开标题统一使用同一英文题签，展开介绍读取 descriptionEn；删除“再次点击进入”文案与废弃配置，保留原有预选／进入行为。
- 首页个人资料入口改为 Profile / Biography，/about/ Markdown 仅保留作者提供的宁波籍贯、深圳大学管理学学士与兴趣，首页原有文学性介绍保持原样。
- 修复作者新文章的构建阻碍：Lamy 移至 collection 并修正分类 ID，旧 letters 地址跳转；生日随笔补 .md 与 frontmatter 结束线，分类为 letters，正文与公开标记保留。
- 验证：93 份内容检查零错误／警告；类型检查零错误／警告、134 项单元测试、36 页生产构建通过。20 项相关浏览器测试通过，含桌面／手机截图、英文卡片、键盘进入、Profile 文案和导航两列断点；后台帮助脚本语法检查通过。
- 本地日志：.tmp/profile-category-2026-10-14-check-final.log、.tmp/profile-category-2026-10-14-browser-final.log。


- 提交前合并远端 10 月 5 日后台工作台与 10 月 11 日维护修复，保留双方更新，并按最新锁文件重新完成上述验证。

## 2026-10-11：项目架构、内容与交互排查

- 阅读当前规范并检查静态站点、本地后台、内容与资源发布链路，保留现有架构、视觉、文章 URL 与评论映射；完整问题和后续建议见 [排查报告](archive/2026-10/project-audit-2026-10-11.md)。
- 统一真实日期解析及 UTC 显示／归档，Markdown 标题和图片改用语法树；补齐系列归属、额外画廊收录、封面和小写扩展名检查。
- 修复资源看图器 Tab 焦点、搜索原生关闭事件竞争与滚动锁、后台大写扩展名图片响应，以及并发新建文章可能覆盖文件的问题。
- 更新 KaTeX、Sharp 和相关传递依赖，数学插件共用根 KaTeX；`npm audit` 从 8 项降为 0。更新当前操作文档，保留历史记录。
- 验证：`npm run check` 通过，134 项单元测试、92 份内容零错误／警告、3 份简谱和 35 页构建成功，Astro／TypeScript 零错误／警告／提示。10 项后台浏览器测试通过。公开页面 71 项整轮有 1 项 CDN 图片超时，其他 70 项通过；该项保持原断言单独重跑通过。
- 生产 38 个 HTML（含 3 个跳转页）的 689 个本地文件与锚点引用有效；49 份文档的 232 个本地链接有效。首页、博客、资源在 390／1440px 无横向溢出或页面运行时异常，核对搜索／看图器焦点和减少动态。未提交、推送或部署，原有文章编辑保留。

## 2026-10-05：后台工作台与写作辅助

- 保留深蓝黑与低饱和配色，整理表单、文章编辑布局与保存状态；增加功能搜索、手机展开菜单、跟随滚动的保存操作及 Ctrl／⌘ S、Ctrl／⌘ K 快捷键。
- 文章列表增加分类、草稿状态筛选与排序；保存差异显示逐行新增／移除和行号，完整源码可展开。
- 写作助手复用内容校验，定位源码问题，提供正文首段摘要、正文标题同步、按分类限制的系列选择与下一序号建议；工具栏可插入 Markdown 和已有图片。预览／保存自动应用未发生源码竞争的表单修改，保留冲突保护、注释、未知 YAML 和 CRLF。
- 浏览器回归发现旧检查脚本忽略代码时丢失字符偏移，修正后问题行号能准确定位。建议与检查不保存文件；助手未接入生成式 AI。
- 界面参考 [Carbon 筛选与列表](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) 和 [W3C 表单反馈](https://www.w3.org/WAI/tutorials/forms/notifications/)，沿用项目风格。日常操作统一更新 [后台说明](local-admin.md)。
- 验证：`npm run check` 通过（120 项单元测试、92 份内容零错误／警告、35 页生产构建）；10 项后台浏览器回归通过。真实内容在 320／390／720／1440px 与减少动态设置下核对，未出现横向溢出或浏览器异常；45 份文档的 217 个相对文件链接全部有效。

## 2026-10-04：Mirelle 地址迁移与文档入口

- 按作者追加要求，现行文章文件、目录、系列／资源／身份 ID 与 favicon 全量改为 Mirelle；旧两篇文章和旧系列地址仅跳转至新地址，搜索与 sitemap 使用新地址。
- README 直接提供 admin 启动与本地地址，操作指南按任务直达；后台操作以 local-admin.md 为准，计划与历史不再作为必经入口。

## 2026-10-04：Mirelle 更名

- 现行展示名从 Serava 改为 Mirelle，中文名仅写入角色设计理念；保留既有委托正文和页面地址。
- 同步桌面素材与 R2 新图片地址，保留旧对象兼容；范围和核验见 [更名记录](mirelle-rename-2026-10-04.md)。

## 2026-10-03：导航两列与系列中文阅读

- 保留作者恢复的首页文案；Navigation 固定桌面两列，额外入口换行，窄屏单列。
- 系列总览、详情和目录的主标题及简介使用中文；英文保留为题签与分类小标题。同步页面元信息与测试，详见 [修正记录](archive/2026-10/home-series-language-2026-10-03.md)。

## 2026-10-02：Telysta 设计资料采用细剑版

- 设计理念文章的官方服装设定图与立绘改用既有 R2 细剑版 WebP，同步 alt、图注与更新日期，保留 Hoja 署名链接。

## 2026-10-02：About、搜索基础与星空恢复修复

- 修正暂停绘制却未暂停动画时间的问题；恢复首帧保持星点位置，手机视口高度变化不再随机重建星空。
- 新增 Markdown About 与首页同级入口，补齐 robots、sitemap、JSON-LD 和无 JS 首页阅读回退；保持原有视觉风格。
- 核对 sitemap、canonical、静态结构化数据与真实文章信息；验证及维护方式见 [专题记录](archive/2026-10/seo-about-2026-10-02.md)。

## 2026-10-02：原生滚动、Notes 目录与文档整理

- 移除全站 Lenis 滚轮缓动，保留浏览器原生定点导航与嵌套滚动锁；进度条取消逐帧 React 状态更新，拖动直接定位。
- 星空缓存渐变、30fps 绘制上限、移动设备像素比限制、滚动暂停和 resize 合并；减少动态设置支持即时切换。
- 四篇 Notes 原稿仅迁移为小写 notes，URL 不变。11 份已完成记录移入九月档案，修复引用并更新当前规范。
- 诊断、测量与最终验证见 [执行记录](scroll-performance-2026-10-02.md)。

## 2026-09-29：博客画师署名链接

- 在既有“由 xx 绘制”图注中，为已确认的画师名字附上作者提供的主页；没有对应署名或明确主页时保留原文，不额外添加画师名单。
- 保留图片地址、文章 URL 与委托内容；写作规范补充署名链接写法。

## 2026-09-29：Serava 更名与文章补全

- 分类、首页身份、资源与素材统一更名为 Serava，R2 新地址保留旧链接兼容；コクノコ委托仅更新图片地址。
- 修正新设计理念文章的拼写和 frontmatter，新增 Serava 系列；补齐 Telysta 插画日志的元数据、说明与七张图片。详见 [更名记录](archive/2026-09/serava-rename-2026-09-29.md)。
- 修正身份更名后的 favicon 引用，完整类型／内容／构建检查、111 项单元测试与 37 项相关浏览器回归通过。

## 2026-09-29：R2 清理与资源更新

- 清点全桶后精确删除 27 个远端 PSD（约 5.69 GiB），两个本地缺失的旧文件先下载备份。本地 PSD 保留，上传与清单改为仅接受图片。
- 新增 Sylvaena 礼魂插画、Telysta 细剑版服饰、新服饰设计三个资源条目，共八张原图及对应 WebP；旧服饰本地归档后同步修正资源清单键，保留远端历史图片。
- 过滤嵌套 UI 素材，清理资源内 PSD 格式和下载声明；封面上传增加 checksum 比较，避免仅时间戳不同导致 immutable 报错。完整核验见 [执行记录](archive/2026-09/r2-resource-update-2026-09-29.md)。
- 同步归档后的两处文章图片地址，修复加载前高度预留；类型、111 项单元测试、生产构建及 13 项相关浏览器测试通过。

## 2026-09-24：博客正文图片放大

- 为正文图片接入按需 PhotoSwipe，看图器支持鼠标、键盘与手机缩放，保留正文视觉和作者已有链接。关闭恢复阅读位置与焦点，减少动态效果时立即切换。
- 浏览器回归发现并修复 Tab 越过末尾控件的问题；补齐打开动画期间关闭、页面切换清理与模块加载失败回退。实现、范围和验证见 [开发记录](archive/2026-09/article-image-viewer-2026-09-24.md)。
- 110 项单元测试、52 项公开页面浏览器回归、87 份内容校验和 31 页生产构建通过。提交同时保留作者自行润色的新委托日文正文，包括「死のやさしさと生の希望」与发型交由画师发挥的补充。

## 2026-09-24：Sylvaena 新委托与花卉参考图

- 新建 `2026-9-24-コクノコ委托.md`，以日文简要说明人物背景、外貌与性格、白色东方罂粟及仪式服饰锚点，邀请画师自由设计新服饰，并表达增额意愿。填写中英文元数据，经作者审阅确认设为 `draft: false` 公开；未向画师发送。
- 将 `oriental-poppy.png` 转为 `sylvaena-white-oriental-poppy-reference-2026-09-24.webp`，上传 R2 `blog_imgs/`。保持 1080×1440，质量 95，体积由 2,201,878 降为 215,530 字节；仅上传 WebP，新旧委托均引用 CDN 地址。
- CDN 下载 SHA-256 与本地一致：`fdc7ddef1faf047c7535f5ce80d7dc3fc2ba88e7bcc424b4d2d7431b41fb1d0b`。原 PNG 从内容目录移入本地忽略目录 `.tmp/sylvaena-commission-2026-09-24/oriental-poppy-source.png` 备份，不作为站点资源发布。
- Skeb 个人页无法通过本轮网页工具读取，委托依据作者提供的画集印象与现有人物设定撰写，未添加画师作品或接稿状态等未经核实的信息。
- 按作者补充，新委托明确她在战时负责收殓遗体、以火净化并送别死者，和平时期照料孤儿与寡妇；设计锚点同步改为送别与净化之火。
- 后续调整去掉新服饰的实用、朴素风格要求；性格锚点改为「人を包み込むような温かさ」，保留包容温暖的气质，服饰设计交由画师自由发挥。
- 公开后验证：87 个内容文档零错误／警告，生产构建 31 页成功，新旧委托构建产物均使用新 WebP 地址，源码不再引用原 PNG。经作者确认公开文章并提交与推送。
- 首次发布 `d522400` 的 [云端构建与部署](https://github.com/weiserTelysta/TelystaBlog/actions/runs/35909246414) 成功，线上新委托返回 HTTP 200，收殓职责与 WebP 地址均已核对。

## 2026-09-22：WikiLink 部署验收

- 代码 `37a423d` 已推送，GitHub Actions [构建与 Pages 部署](https://github.com/weiserTelysta/TelystaBlog/actions/runs/35606760273) 均成功。
- 线上核对 Rhaelysa → Telysta 链接由别名自动生成，两篇文章均返回 HTTP 200；canonical 与 pathname 评论配置保持原有行为。本地完整检查为 110 项单元测试、44 项公开页面和 6 项后台浏览器测试通过，详见 [验证记录](wikilinks-2026-09-21.md)。

## 2026-09-21：可选 aliases 与 WikiLink

- 按最终确认采用 `aliases` → 当前文章地址的自动解析；撤回手填历史路径与短地址方案，不新增路由或修改评论关联。
- 接入 Micromark WikiLink tokenizer，支持目标名／显示文字；内容检查和后台保存检查重复、缺失及草稿目标。后台预览保留隔离、禁用跳转。
- 目标改名／移动会使引用文章缓存失效；在隔离副本中验证保留缓存的构建和运行中的 dev 自动更新，无需修改引用正文。完整边界和检查结果见 [开发记录](wikilinks-2026-09-21.md)。

## 2026-09-21：角色虹彩、资源与发布收尾

- Series 分组仅显示英文分类名；分类卡片减少曝光面积，反射以角色配色为核心，后台同步预览。
- Telysta 中亚风格插画收录资源页，上传独立封面和高清 WebP，三种 CDN 文件逐一核对哈希；补齐三篇文章的空缺英文元数据与摘要。
- 核对全部公开页面和后台回归，修正硬编码图片数量与弹窗关闭等待的测试假设；完整结果见 [发布记录](archive/2026-09/category-resource-release-2026-09-21.md)。
- 完成 [单 Markdown 多语言研判](archive/2026-09/multilingual-markdown-assessment-2026-09-21.md)，未实现多语言功能。
- 修复原图尺寸补全与清单变更后的文章缓存失效，定点更新 devalue；103 项单元测试、41 项公开页面场景、6 项后台场景通过，依赖审计零漏洞。`2fddbd6` 推送后 Linux 构建和 Pages 部署成功，线上资源、系列、文章、歌谱与样式核验通过；详见发布记录中的 Actions 链接。

## 2026-09-21：分类光泽、Series 与观察日志歌谱

- 调研卡牌案例的分层反射，前后台共享八种预设，去掉同心圆和重复样式；新增响应式 WebP，区分构建优化、Cloudflare 缓存与 R2 分发。
- Series 索引统一英文所属题签与系列资料，改为留白分组；目录保留键盘焦点和手机布局。补齐用户新文章引用的 `rhaelysa-notes` 配置。
- 日志 02 加入《慈光歌》主旋律版，03 加入《耶稣基督是生命源》；修复简谱调号解析和歌词分组回退。保留作者现有改动及日志 02 重命名。
- 完整构建、测试、图片体积、谱面范围与部署状态见 [本轮验收记录](archive/2026-09/category-series-scores-2026-09-20.md)。

## 2026-09-15：提交前审查

- 修复新增分类后文章列表仍读取旧分类集合的问题，补充修复前失败、修复后通过的回归断言；文章列表、保存检查和元数据表单统一读取当前配置。
- 完整公开页面 33 项、后台 6 项浏览器回归通过；依赖审计零漏洞。完整类型／单元／内容／生产构建检查与环境限制见 [验收记录](archive/2026-09/admin-ux-plan-2026-09-15.md#提交前审查2026-09-15)。
- 更新部署指南中本地新增图片的归属，明确后台不随 Pages 发布为在线服务；按现有 `main` 工作流发布并核对对应提交的 Actions 结果。以下各节保留当时尚未推送的阶段状态。
- 首次推送 `fdb8dbc` 的云端测试发现 Linux 新建路径遗漏大小写冲突，部署被测试阻止；补齐不存在文件的同级名称检查，并新增可在 Windows 上执行的 Linux 分支回归。根因与失败运行链接见 [云端检查记录](archive/2026-09/admin-ux-plan-2026-09-15.md#首次云端检查发现的跨平台问题)。
- 修复提交 `765db6d` 的 [云端构建与部署](https://github.com/weiserTelysta/TelystaBlog/actions/runs/34975006396) 均成功。部署后 7 个主要页面与英文题签核对通过，15 个脚本／样式与本地产物逐字节一致；本地最终完整检查为 99 项单元测试通过。详见 [部署验收](archive/2026-09/admin-ux-plan-2026-09-15.md#云端部署验收)。

## 2026-09-15：本地管理 UI 与新增流程

- 对照实际反馈补齐头像、分类角色和系列新增；新分类与系列立即可用于文章，无需重启后台。设计调研与实际范围见 [本轮计划](archive/2026-09/admin-ux-plan-2026-09-15.md)。
- 采用可搜索摘要列表与单项编辑；共享前后台社交 SVG、光泽 ID 和纹理，补上前台未消费 foil 预设的问题，保留花体角色名、英文题签和中文介绍。
- 上传头像生成 WebP 与 32/48px favicon，角色图保持比例，二维码输出无损 WebP。新图片保存在 `public/media`，源码与 R2 原资产继续可用；未实现 R2 自动上传。
- 独立的新增适配器保留现有 TS 表达式和注释，预检所有文件版本，普通失败时检查后恢复本次写入；未开放分类／系列删除、强制回退或云端登录。
- 完整检查在官方 WASI 后端通过：154 个检查文件、98 项单元测试、82 个内容文档、26 页；后台六项浏览器场景通过。普通原生检查仍受当前 Windows Application Control 限制，具体环境与后续验证见本轮计划。未提交、推送或宣称线上部署完成。

## 2026-09-15：本地写作表单与草稿预览

- 对照第一版完成情况，优先补齐文章元数据表单与未保存正文预览，计划和调研见 [写作阶段记录](archive/2026-09/admin-writing-2026-09-15.md)。
- 以 YAML 节点范围修改实际变更字段，保留正文、未知字段、无关注释和 CRLF；表单先应用到源码，保存继续检查文件版本与分类／系列一致性。
- 预览采用无权限 sandbox iframe 与 CSP，支持常见 Markdown 和原生公式；HTML 以代码展示，链接不跳转，不运行评论或脚本。未增加云端入口、发布按钮或 R2 写入。
- 全项目检查通过（95 项单元测试、82 个文档、26 页），4 个后台浏览器场景通过；10 篇真实文章的只读表单／预览验证通过。验收与限制见该阶段记录，仍未提交／推送。

## 2026-09-14：文档核对与本地后台第一版

- 对照配置、组件、内容脚本和部署工作流建立 [功能地图](archive/2026-11/feature-map.md)，补齐 Hero、会话头像、favicon、隐藏标签页祝福的区别。
- 修正资源按钮位置、PSD 可见性、草稿默认值与过时清理状态；七份旧阶段记录移入 `archive/2026-09`，保留历史证据并修复链接。
- 后台改为本地优先，素材选择复用 R2 登记，历史第一版只读；见 [计划](archive/2026-09/admin-plan-2026-09-13.md) 与 [文档整理记录](archive/2026-09/documentation-audit-2026-09-14.md)。
- 代码级检查 Keystatic 本地写入后，采用固定 TS 声明的受限适配器；试装 CMS 依赖已移除。新增 `npm run admin`、14 个功能入口、原始 Markdown 编辑与草稿创建、版本冲突校验、素材选择／受限上传和只读 Git 历史；使用与限制见 [后台说明](local-admin.md)。
- 使用现有 semver 范围执行非强制依赖修复，锁定 Astro 7.3.2、Markdown 处理器 7.3.1、Sharp 0.35.4 等版本，未添加 CMS 运行依赖。分享图浏览器测试改为读取站点配置。
- 本轮完整检查通过：91 项单元测试、82 个内容文档和 26 个静态页面；32 项公开页面与 2 项后台浏览器回归通过。真实本地服务的配置预演、素材读取和项目检查也通过，具体边界见计划验收记录。尚未提交／推送。

## 2026-09-13：系列章节导航

- 保留文章底部系列名称与篇数，增加无边框的三等分「上一章 / 目录 / 下一章」；缺少目标或无系列时保留禁用入口。
- 基于公开文章的系列顺序生成原生链接，支持键盘和无 JavaScript；140ms 轻微提亮与 2px 箭头位移，减少动态效果模式下即时切换。
- 调研、状态规则和验证详见 [系列章节导航开发记录](archive/2026-09/series-navigation-2026-09-13.md)。

## 2026-09-06：作者配置入口

- 搜索、系列索引、看图下载与复制提示从组件归入现有页面配置；分类与系列取消重复 ID 名单。
- 新增额外资源收录配置、有效性检查与作者编辑指南。保持样式、文案和交互不变，详见 [配置整理](archive/2026-09/config-entrypoints-2026-09-06.md)。

## 2026-09-06：链接分享元信息

- 公共 Layout 静态输出分享标题、简介、图片和规范 URL；文章复用 cover 与日期，没有封面则回退固定 Weiser 头像。
- 不修改随机头像/favicon、页面外观或文章路由，详见 [分享记录](archive/2026-09/link-sharing-2026-09-06.md)。

## 2026-09-05：标签页、搜索与组图操作

- 新增本地角色 favicon、九种语言隐藏标签页祝福和按需静态全文搜索。
- 组图箭头按新要求移到图片左右中部，下载/关闭位置不变；加入滚轮手势阈值和放大/下载框隔离。
- 保留排版、Category / Series 对齐、高清图与下载政策，详见 [本轮记录](archive/2026-09/tab-search-gallery-2026-09-05.md)。

## 2026-09-05：资源画廊与系列整理

- 推送后的追加修复：稀疏筛选不再拉伸页首；文章 CDN 图片预留尺寸，评论预留初始高度，文章滚轮取消二次插值。随后完成 22 张独立 cover 生成、R2 上传与校验，列表图片总量下降 88.8%，高清图/原图不变，详见 [加载稳定性记录](archive/2026-09/loading-stability-2026-09-05.md)。

- 资源页以插画为主，按后续明确要求另收录两款 Minecraft 皮肤；Character、头像、茶花文章配图和草稿不进入画廊。
- 旧的固定多列、横图跨格和客户端测量隐藏方案，改为原比例等高行式画廊。旧“图片与详情分栏”结构由单一全屏看图器替代。
- 仅保留图片、标题、切换、关闭和下载入口；不展示 PSD 下载或作者跳转。标题根据输入方式适时淡出，下载框完整列出同组图片。
- Blog 中 Category / Series 左右分布；系列总索引按 category 分组，过滤空系列，移除历史空配置。
- 本节为当前实现；下文 7 月的等待测量、Motion 布局和旧详情层记录仅供历史回溯，不作为当前规范。
- 详细计划、研究参考和测试范围见 [资源画廊重构记录](archive/2026-09/resource-gallery-2026-09-05.md)。
- 最新修正：Category / Series 共用对齐样式；图片内集中操作、真实键盘与开场输入队列、阴影/文字显隐、星空暂停；补齐波斯少女、摩尼教、花毛茛与 Minecraft。
- 文档新增统一索引和架构说明，四份旧规划移入 `docs/archive`；旧详情组件及多余浏览器数据字段移除。临时目录删除/归档遇到策略与 OneDrive 权限限制，未完成磁盘清理。

## 2026-07-02

This stage focused on making the resource page feel like a quiet visual index while keeping source assets and downloads maintainable.

### Completed Direction

- The resource page moved from a fixed grid toward a responsive masonry layout that respects each image's aspect ratio.
- Resource display images can now be generated as `.cover.webp` and `.preview.webp` while original images remain available for download.
- Resource cards gained Motion-powered enter, exit, and layout transitions.
- The detail overlay gained multi-image navigation, wheel-based switching, image preloading, pending states, and compact download selection.
- Download files merge gallery originals with local and external actions without turning file formats into resource categories. PSD source files are now filtered from the public download model.
- Back-to-top behavior was adjusted to avoid fighting the resource page's wider visual surface.

### Principles Learned

- It is better to wait briefly and appear in the correct masonry layout than to render immediately in the wrong layout and jump into place.
- Layout animation and hover animation should not fight over the same transform. Put layout motion on an outer wrapper and keep hover polish on inner visual elements.
- Local wheel interactions must stop global scroll side effects when they intentionally control image navigation.
- Resource downloads should stay clear and useful, but the page should not borrow marketplace visual language.
- Generated WebP files are performance artifacts. Original files and Markdown frontmatter remain the content source of truth.

### Current Follow-Up Candidates

1. Group the working tree into clear commit boundaries.
2. Visually test the resource page on desktop and mobile after the current batch of real resources.
3. Add a lightweight resource/content validation script if resource entries keep growing.
4. Keep the new interaction polish rules available as a Codex skill for future UI work.

## 2026-07-01

This stage focused on turning the site from a set of working pages into a more maintainable personal blog system.

### Completed Direction

- The site identity and navigation were simplified around Telysta's Melancholy.
- The ICP footer was removed from the layout.
- Home page content, random profile identity, and random greetings were moved toward configurable data.
- Blog banner usage was reduced so the blog index relies more on the existing starfield atmosphere.
- The article page gained a more capable right-side reading aid with TOC, custom progress rail, and back-to-top interaction.
- Article TOC behavior was refined so it should treat the Markdown article body as the main reading range.
- The resource page moved toward a quieter index model with content-driven resource entries, typed filters, detail overlay, gallery-ready data, compact actions, and fallback image behavior.
- Resource maintenance documentation was added for Markdown frontmatter, gallery entries, credits, and actions.
- Shared configuration and helper boundaries were improved across site, blog, article, home, resources, typography, and interactions.

### Principles Learned

- A page can be technically functional and still visually wrong if its structure uses the wrong language. Resource pages should not inherit storefront or gallery-platform weight.
- Sticky and custom scroll interactions are high-risk. They should be stable first, beautiful second, and never cause layout shift.
- The TOC is a reading helper, not a complete document navigator. It should not compete with the article body or with series navigation.
- Local scroll areas should be isolated from global smooth scrolling.
- More configuration is useful only when it keeps the operator interface clear. Configuration files should remain data-focused; derived behavior belongs in `src/lib`.
- Large visual assets should be treated as source material. Covers and previews are performance tools, not separate resource identities.

### Current Follow-Up Candidates

1. Finish validating article TOC click, highlight, and rail behavior on long posts.
2. Add more real resource entries to test gallery, credits, and action rendering.
3. Review the resource detail overlay after real multi-image resources exist.
4. Add a lightweight validation script for category ids, series ids, resource types, and missing visual config.
5. Keep commit boundaries small before starting the next large feature stage.
