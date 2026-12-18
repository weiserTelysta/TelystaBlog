# 公开站点发现与收录

网站只维护一份公开 `https://telysta.com/sitemap.xml`。构建时收录主要栏目、公开文章永久链接、公开书籍详情和有公开书目的一级分类。细分类书单继续可浏览。有独立导读的书单可以通过 [书单提交名单](../data/seo/sitemap-booklists.json) 加入 sitemap。旧总书架、分类分页、阅读器、后台、受保护书目和原始文件均在主动提交范围之外。

在 Search Console 用当前 sitemap 查看正式页面的覆盖率。优先用网址检查复测正式页面的服务器错误、抓取限制、规范页偏离和「已抓取未收录」。文件子域的历史错误按域名及抓取时间与 Cloudflare 日志比对，独立于主站页面的索引验收。

`/rss.xml`只包含公开文章，沿用永久链接和正文H1优先的标题。它用于读者订阅和博客目录核验，不包含电子书正文、云端草稿或用户资料。

Bing支持IndexNow。公开验证文件与设置在 `data/seo/indexnow.json` 和 `public/<校验key>.txt`，它们是网站所有权校验资料；邮箱Secret完全独立。运行 `npm run seo:submit`先看预演名单，确认网站验证文件已部署，再用 `npm run seo:submit -- --submit`提交。默认选择少量首页／栏目及公开文章，单次上限50条；脚本不在构建时自动推送。成功HTTP状态仅代表接收，不保证收录，依据[官方协议](https://www.indexnow.org/documentation)。结果记录在忽略于Git的 `.tmp/seo/`。

Google已停用匿名sitemap ping，不能把404当提交成功。通过robots发现，或在已验证的Search Console中提交sitemap；见[官方说明](https://developers.google.com/search/blog/2023/06/sitemaps-lastmod-ping)。百度普通收录需要站点所有者的资源平台验证和提交token，缺少授权时不声称已推送。对应令牌应走受保护环境，不写入公开Git。

博客目录提交限于站点的公开名称、作者、URL、简介和RSS。先检查该目录的规则、是否已收录、项目是否接受申请，再提交一次并记录链接。不要发布后台地址、私人邮箱凭据或受保护书目，也不自动添加与站点无关的营销内容。

## 2026-11-15执行结果

主域上的验证文件、RSS和单一sitemap均已上线。IndexNow已提交20个公开URL，返回202（已接收、校验待完成），不代表已经收录；本地回执在 `.tmp/seo/indexnow-last.json`。BlogHub已按其模板提交[申请#277](https://github.com/shidenggui/bloghub/issues/277)，等待维护者处理，没有重复提交。

本轮未连接Google Search Console或百度搜索资源平台账号，未执行这两个平台的账号内提交；不使用已经停用的匿名ping接口冒充成功。若后续提供相应账号授权／本地安全配置，再提交同一个公开sitemap，无需创建第二份站点地图。

## 2026-11-22 执行结果

IndexNow 接收首页 `/`、`/blog/` 和 `/series/`，返回 HTTP 200。线上原有 sitemap 有 1,370 个地址，收紧规则后的本地构建有 44 个。Google Search Console 和百度普通收录仍待站点账号授权。未找到可核实的搜狐站点地图提交渠道。

## 2026-11-27 执行结果

IndexNow 再次接收首页、博客和系列总览，返回 HTTP 200。本次回执记录于 `.tmp/seo/indexnow-last.json`。Google Search Console 和百度仍需站点账号授权。

已为静态构建提供 `404.html`。旧 sitemap 地址和其他不存在的链接返回 404，错误页提供首页入口并声明 `noindex`。[Cloudflare Pages 的 404 行为](https://developers.cloudflare.com/pages/configuration/serving-pages/#not-found-behavior)

## 爬虫规则

2026-11-22 收窄电子书抓取范围，保留书室首页，将详情、书单、分页、分类目录、阅读器和机器索引排除。通用爬虫组声明 `Crawl-delay: 5`，Bing 等支持该指令的爬虫可以读取同一份规则。Google 使用路径规则，其文档不支持该延迟指令。百度可在已验证站点的资源平台设置抓取频次。robots.txt 供爬虫遵守，实际请求控制由站点的鉴权及边缘限流负责。[Bing robots 说明](https://www.bing.com/webmasters/help/?topicid=cb7c31ec) · [Google robots 规范](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec) · [百度抓取频次](https://ziyuan.baidu.com/pressure/index)

线上核验发现Cloudflare自动追加的训练爬虫限制同时禁止了Baiduspider。为满足百度收录要求，robots改由仓库维护：`data/seo/crawler-policy.json` 保留其余既有训练爬虫限制及 `search=yes,ai-train=no,use=reference`，仅将Baiduspider移出禁止名单；后台和阅读器路径仍禁止抓取。

Cloudflare对应zone的 `is_robots_txt_managed` 与 `bot_preference_sync_enabled` 需关闭，否则自动拼接会重新禁止百度。其他Bot Management设置保持原值。先部署并检查仓库生成的robots，再关闭这两个自动拼接开关，最后从主域复查。此维护方式遵循[Cloudflare针对个别爬虫例外的说明](https://blog.cloudflare.com/bot-preference-sync/)，之后新增训练爬虫须审阅JSON名单，不再依赖自动追加。

## 书库原件抓取（2026-11-30）

文件域独立提供 robots.txt 并限制原始文件的抓取，文件响应带 X-Robots-Tag。公开书架和详情中的直接文件链接使用 nofollow，站内书目链接继续按现有索引规则处理。历史外链可能继续留在索引中，定位、处理选择和验证方法见[基础设施审计](infrastructure-audit-2026-11-30.md#p1--搜索流量与-pdf)。

### 公开 HTML 发现范围与内容日期

2026-11-30，站主确认允许公开 HTML 用于传统搜索、AI 搜索和引用，以及 AI 模型训练。主站使用 `search=yes,ai-input=yes,ai-train=yes`，统一按公开路径声明规则。书库路由默认限制，仅以更具体的 `Allow` 开放书室首页、公开详情、拥有公开书目的分类和书单首页。分页、搜索 JSON、阅读器、仅受限书目的占位以及后台继续受限。当前规则不改变两文件域的 `/books/` 约束、`X-Robots-Tag`、原文件链接 `nofollow`、配额和原有访问授权。Annals 在自己的域名下维护独立的 robots.txt 与 sitemap.xml。

站点地图只包含真实生成且允许抓取的页面。文章的 `lastmod` 复用页面自己的修改元数据。公开书目优先用书目 `updatedAt`，其次用其站点发布日 `publishedAt`。首页、分类、书单及缺少可信日期的条目不填构建时间。修改正文或书目内容时维护其 `updatedAt`，电子书版权页的发行年份不用于网站修改日期。抓取准入和收录由站点规则与搜索服务分别决定，历史原文件索引按单独流程处理。 [Google 的 lastmod 说明](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Bing 的 lastmod 说明](https://blogs.bing.com/webmaster/february-2023/The-Importance-of-Setting-the-lastmod-Tag-in-Your-Sitemap)

### 2026-12-08 补充：AI 导览、结构化数据与缓存头

- 新增 `public/llms.txt` 向 AI Agent 导览 `/essays/`、`/series/`、`/resources/quintessence/`、`/rss.xml` 与 `/sitemap.xml`，同时明示二进制书库与原画禁止整库批量采集。
- `data/seo/crawler-policy.json` 增补排除 `/api/library-catalog.json`、`/api/site-bulletin.json`、`/ebooks/search-index.json` 与 `/library/invited/`，避免非正文索引 JSON 被采集。
- `src/lib/structuredData.ts` 补全 `/essays/`、`/library/`、`/resources/` 的 `@type: "CollectionPage"` 输出。
- 配套 Cloudflare 控制台操作清单（关闭 Managed `robots.txt` / AI Crawl Control 拦截、对档案页关闭 Email Obfuscation、为 `library-files.telysta.com/books/*` 配置 WAF Rate Limiting）见 [Cloudflare 生产构建](cloudflare-builds.md#静态缓存头ai-抓取策略与-cloudflare-控制台核对清单)。

### 2026-12-17 更新：精简 `robots.txt`、移除 `Crawl-delay` 与书室单开页贯通

- `robots.txt` 由原先 1,382 行（48 KB）的 `Disallow: /ebooks/` 反向枚举白名单精简为 13 行（<400 B），精确排除 `/ebooks/read/`、`/library/invited/`、`/console`、`/telysta-console` 与非正文 JSON 索引；受保护书目继续依赖页面 `noindex` 与服务端鉴权，不再通过 `robots.txt` 逐条枚举。
- 移除 `Crawl-delay: 5`，避免 Bingbot 遍历 1,103 个 URL 时被每页 5 秒的抓取节流拖慢收录。
- `scripts/sitemap.mjs` 改为直接读取 `dist/ebooks/search-index.json` 推导公开书目路由，与 `robots.txt` 解耦。
- `/library/` 取消抽屉改为原生 `<a href="/ebooks/WEISER.../">` 卡片直达单开页，并补齐 `<noscript>` 静态分类（`/ebooks/clc/A..Z/`）与分页入口，彻底消除千页孤岛。
