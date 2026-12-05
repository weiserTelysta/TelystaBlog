# Telysta 基础设施与性能审计

本文件记录 2026-11-30 的基础设施核查。当前主站发布和回退以 [Cloudflare 部署指南](deployment.md) 为准。

日期为 2026-11-30，时间默认使用北京时间。统计窗口为 11 月 16 日 15:00 到 11 月 30 日 15:00，采用左闭右开。控制面、项目和线上 HTTP 分开核对。以下统计为 Cloudflare API 返回的聚合估计，用户的滚动仪表板截图用于交叉检查。现有操作指南仍见[部署](deployment.md)、[书库](ebooks.md)、[媒体 CDN](cdn-assets.md)和[持续观测](infrastructure-observability.md)。

## 执行摘要

- 浏览器侧 `requestSource = eyeball` 的两周数据约为 **88,853 次、56.57 GB、31,902 次 4xx（35.90%）、12 次 5xx**。未筛选的查询还返回 4,227 条 `504`，全部来自 `earlyHintsCache`，标记为内部缓存查找，源站响应状态为 0。这解释了原始 API 与截图的 5xx 差异。
- 书库文件域送出了 **54.86 GB（约 97.0%）**。其中 `/books/` 的 200 和 206 合计约 54.64 GB，`/books/*.pdf` 的 200 和 206 约 48.06 GB。文件的 `private, no-store` 是访问隔离和配额设计的一部分。全站缓存率受分母构成主导。
- **已证实外部搜索引擎抓取原始书籍。** 文件域被 Cloudflare 归入已验证「Search Engine Crawler」的请求约 4,059 次、33.04 GB。按 UA 分组的原件成功响应中，仅显示为 Googlebot 的 200 就超过 32 GB，另有 Bingbot 等。搜索 Console 中的原始文件与下载参数记录和这一数据相符。抓取、索引和来源意图是不同判断。
- 书库桶约有 22,034 次成功 `HeadObject`、18,251 次成功 `GetObject`。普通封面此前先查元数据再读对象，成本没有必要。已在授权判断之后合并这一条读取路径。另将原文件链接标记为 `nofollow`，并将折叠区的旧 Giscus 推迟到打开后加载。
- 线上覆盖的账户、书库和主站职责清晰。当前证据支持继续使用 Pages、Workers 和 R2，对象直连关闭及原文件请求配额优先于提高综合缓存数字。

## 已核实架构

| 入口或资源 | 实际职责 |
| --- | --- |
| `telysta.com` | 代理 CNAME 指向 `telystablog.pages.dev`。Pages 项目 `telystablog` 连接 GitHub `main`，Node 22，`npm run check` 生成 `dist/`。审计开始时 Pages canonical SHA 为 `aca34b2`。 |
| Astro | 默认静态构建，没有运行时 SSR adapter，也没有 Pages Functions。Markdown、静态书架、分类和书目、RSS、sitemap、搜索 JSON 在构建期生成，React 作为局部应用载入。Astro 兼容跳转与线上 HTTPS／主机重定向的 HTTP 语义不同。 |
| GitHub Pages | 同仓库工作流单独验证并发布静态结果，是回退来源。独立的 `annals`、`pomodorotimer`、`ham_quiz` 与 `www` 使用 GitHub Pages 代理 CNAME。实测 `www` 根路径 301 到主域。无需调整 DNS。 |
| `telysta.com/console/` 与 `/telysta-console/` | 路由交给独立 `telysta-console` Worker，前台静态文件走其 Assets Binding，账户和评论用 D1。负责验证码、角色、会话、审核和私有上传。 |
| `assets.telysta.com` | 素材桶 `telysta-blog-assets` 的启用 R2 自定义域。该桶的 `r2.dev` 已关闭，展示图、角色头像、哈希化画廊封面通过此域提供。 |
| `library-files.telysta.com` 与 `library-gateway.telysta.com` | 都是 `telysta-library-gateway` Worker 的 Custom Domain。Cloudflare DNS 显示代理 AAAA，实际服务所有者为 Worker。与 R2 自定义域不同。 |
| 书库桶 `telysta-library` | 生产确认无启用的 R2 自定义域且 `r2.dev` 关闭。文件、封面和入库辅助对象在桶内。Worker 通过 R2 Binding 按已生成的清单映射、授权、计量并流式输出。目录原件没有绕过网关的公开入口。 |
| 本地后台、云端编辑与备份 | 本地后台只绑定回环地址，不进入部署产物。D1 草稿经审查才进入 Git。D1 备份涵盖记录和版本，R2 二进制需另存。 |

```mermaid
flowchart TD
    U[浏览器或爬虫] --> E[Cloudflare DNS 代理及边缘]
    E --> P[Cloudflare Pages 静态 HTML 和资源]
    E --> M[素材 R2 自定义域]
    E --> C[账户与评论 Worker]
    E --> L[两书库域共用 Worker]
    E --> G[其他子域的 GitHub Pages]
    C --> D[(D1 会话和内容)]
    L -->|携带站内会话时调用| C
    L -->|允许列表和权限通过| R[(私有书库 R2)]
    L -->|书籍 GET 预留额度| Q[(SQLite Durable Object)]
    R -->|允许后输出 200 或 206| U
    P -->|浏览器加载 RUM beacon| A[Cloudflare Web Analytics]
    Git[Git main] --> P
    Git --> F[本项目的 GitHub Pages 回退构建]
```

文件请求先经过边缘和网关来源校验。会话调用失败时只保留匿名权限。网关对 URL 路径解码一次，查确切键并检查访问范围。书籍请求读取 R2 元信息，依据 Range 和条件头决定状态，再取得对象流并预留传输额度。只有允许的响应才送出正文。额度拒绝会取消尚未送给访客的流，这类请求仍可能产生已发生的 R2 操作。普通封面从同一次 R2 GET 取得元数据和正文。EOF、范围和 MIME 在客户端一侧依照 HTTP 响应处理。

## P0 · HTTP 异常和来源证据

| 状态 | 两周客户端样本 | 结论与处理 |
| --- | ---: | --- |
| 400 | 汇总未返回该分组 | 网关对无效百分号编码可返回 400。不可将样本未返回当作永久零。 |
| 401 | 473 | 主域 `/console/api/comments` 有 314 条历史 401，当前公开文章匿名请求实测 200。书库对未授权封面和文件返回 401。旧异常的时点、文章和会话尚需按 Ray ID 关联。 |
| 403 | 6,011 | 区域 `securitySource=firewallManaged` 约 4,540 条。文件域 4,729 条含 3,334 条托管 WAF 和 1,391 条 unknown。单看 403 不能归因。 |
| 404 | 20,209 | Annals 4,927、Pomodoro 4,397、文件域 3,697、主域 2,719、素材域 1,624、书库别名 697，其余多见带端口的主机名。两独立站点合计近半。 |
| 405 | 362 | 文件域 137。网关仅接受资源 GET／HEAD 与合法预检。按方法聚合观察，不放开方法。 |
| 416 | 1 | 书籍路径，符合无效 Range 的正常响应。对全站 4xx 没有实质贡献。 |
| 429 | 1,379 | 均是文件域 GET，均无边缘安全动作归档。应用额度上线时间与分组吻合，多数组自报 Googlebot。已验证爬虫也适用相同文件额度。 |
| 499 | 3,467 | 3,257 在文件域封面 GET，传输字节为零，约 3,344 使用 HeadlessChrome UA。说明客户端先断开，有关跳转、采集、测试或图片竞态的归因未确认。 |
| 503 / 522 | 8 / 4 | 共 12 条客户端 5xx。保留为运维信号。另有 Early Hints 内部 504 单独统计。 |

**自动化探测存在，服务受侵害没有证据。** 404 的前 2,500 个路径分组中出现 WordPress/PHP、容器配置和隐藏配置文件等与静态站无关的模式。在这部分分组中，主域的 WordPress/PHP 模式约 1,002 条。保留正常的 404。既有文件域探针只提供日志信号。

**正常流量误伤的线索。** `/api/session` 有约 1,472 条 GET 403，其中 1031 条 HeadlessChrome 为 `securitySource=unknown`，另有普通浏览器形态的 UA。网关只接受主站 Origin。合规 Origin 的当前 GET 实测 200，其他来源 403。历史详细 Referer 字段在该计划上被拒，实际 Origin 也未从聚合 API 获得，因此无法区分测试域、浏览器自动化与其他 Origin。不要放宽来源验证。出现真人案例时收集客户端时间、主机、状态及 Ray ID，在短期 Worker Logs 和安全事件中关联。采集步骤见[持续观测](infrastructure-observability.md)。

**静态与对象路径。** 扫描现有构建的 1,605 份 HTML，核对 49,682 个站内 `href/src/poster` 与 11,272 个书库域引用。排除独立 Worker 路由后，只发现 404 模板自己生成的 `/404/` canonical 指向路径与实际 `404.html` 不同，页面已有 `noindex`，不在 sitemap。未发现构建引用缺失的 Astro 静态文件。静态搜索目录与 Worker 公共名单同为 1,027 个 ID。本地名单另有 68 个受限文件，公开 HTML 未引用其独占对象键。相对路径、`srcset`、动态数据与站外有效性仍需按风险定向核验，静态扫描无法证明全网每个对象仍存在。素材桶约 1,606 次 `GetObject 404`，当前证据不支持把它们全部归入站内坏图。

**历史 URL。** 文章 WEISER 的旧路径、旧画廊入口和角色改名保留定向兼容，也不把重复地址加入 sitemap。文件域原先的 `robots.txt` 404 在样本中约 300 条，现已 200。文件下载和预览共享路径，`?download=1` 只决定附件语义。PDF 与 EPUB 的搜索服务历史发现可来自旧页面、静态书架直接链接或外部转链。没有对未知资源做全站重定向。

## P0 · 缓存和授权隔离

客户端边缘样本按状态为 NONE 39,626、DYNAMIC 34,150、REVALIDATED 6,264、MISS 4,582、HIT 3,439、EXPIRED 698、BYPASS 94。严格 HIT 为 3.87%。HIT 和 REVALIDATED 合计为 10.92%，两者带宽约 1.10 GB。以上均用同一 API 固定窗口，截图中的 11.42% 和 2.28% 使用其自己的汇总口径。REVALIDATED 命中正文缓存也可能产生一次条件回源。边缘未缓存、发往源站、Worker 执行、R2 HEAD、R2 GET 分别计数。

| 缓存状态 | 对此审计的含义 |
| --- | --- |
| HIT | 边缘存在可用响应。客户端浏览器的本地缓存命中可能完全没有边缘请求。 |
| MISS | 有资格查缓存，此次缺内容。是否访问真实源站要看请求来源和链路。 |
| DYNAMIC | 当前策略不将该响应纳入边缘缓存。 |
| NONE / UNKNOWN | 没有适用的缓存状态，如 Worker 自行生成响应、边缘错误或某些重定向。不能推导 R2 被调用。 |
| REVALIDATED | 缓存过期，经条件请求确认仍可使用。 |
| EXPIRED / BYPASS | 已过期并重新取得，或因相关响应/请求策略绕过。需要按对象和响应头确认。 |

[Cloudflare 缓存响应状态](https://developers.cloudflare.com/cache/concepts/cache-responses/) · [默认缓存行为](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)

| 对象 | 生产实测 | 后续候选 |
| --- | --- | --- |
| HTML、RSS、sitemap、静态搜索 JSON | 主站常见 `public,max-age=0,must-revalidate`，HTML、RSS、sitemap 为 DYNAMIC。RSS、sitemap、搜索 JSON 有 ETag，HTML 样本没有。 | 保持发布语义。先按内容验证更新时序。RSS／sitemap 在独立小范围评估 5–15 分钟，仅在重复读取占到可测水平时。 |
| `/_astro/` JS、CSS、字体 | JS／CSS 样本为 `max-age=14400,must-revalidate`，存在 ETag。分别观察了 MISS / REVALIDATED。 | 优先对确认为哈希命名的构建资产试 1 年 immutable，检查旧页面跨两次发布时对应哈希仍可访问。不能把固定名字体、favicon 或 HTML 一并套用。 |
| 素材桶原图和展示图 | 抽样头像响应标记 `max-age=14400`、HIT，有 ETag 与 Last-Modified。公开素材是可用缓存的 R2 自定义域资源。 | 在素材域内按不可变键试点。哈希封面可长期，稳定名覆写图保留短 TTL 或使用新文件名。只有确认需要才按具体 URL 清理。 |
| 书库公开封面 | `public,max-age=31536000,immutable`，有 ETag，`Vary: Origin, Cookie`，未见 Cloudflare 边缘命中头。 | 本轮减少 R2 操作，不改变 TTL。边缘试点需要将公开清单判断放在缓存读取前，且明确撤回和 key 版本化。 |
| 原始公开及受限文件 | `private,no-store`，有 ETag、Accept-Ranges，206 有精确 Content-Range 和 Content-Length。未见边缘缓存头。 | 维持配额、会话和 206。短期没有证据支持缓存原文件。 |
| Worker API 和授权文件 | 匿名讨论、目录、会话为 `no-store`，书籍 200/206 是 `private,no-store`。无权访问拒绝返回 `no-store`。 | 不把凭据、角色、用户目录或配额头交给共享缓存。 |
| 两处 robots.txt | 主站样本 `max-age=14400` 与 REVALIDATED。书库域由 Worker 返回 300 秒，声明书籍原件和 API 不供爬取。 | 现行区分保留，更新策略时分别检查两个书库域和主域。 |

Cloudflare 的区域 Cache Rules phase 没有入口规则，旧 Page Rules 列表为空。Smart Tiered Cache API 返回 off，默认 Browser TTL 为 14,400 秒。当前 Early Hints 配置是 off，不能反推历史窗口的配置和内部调用行为。现存托管安全机制仍在，按爬虫名称拦截的自定义规则为禁用，区域 rate-limit phase 无入口规则。默认行为受到平台和响应头影响。Smart Tiered Cache 可降低合资格公开素材各节点的重复回源，不能为当前 `no-store` 书籍和 Worker R2 Binding 自动加速。按 host、colo、cacheStatus 和 R2 操作分别建立基线再申请试点。

[Cache Rules 设置](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/) · [分层缓存](https://developers.cloudflare.com/cache/how-to/tiered-cache/) · [Workers Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/)

**隔离边界。** 受限对象先校验会话与访问权限。在源站层，CORS 允许已登记 Origin，Referer 可能因隐私策略和直接访问为空，不能用于决定是否授权。合法 session Cookie 是 `Secure; HttpOnly; SameSite=Strict`，服务端只持有 token 摘要，Domain 是 `telysta.com`。同站子域也在 Cookie 的信任面内，特别是独立 GitHub Pages 子域。缩小域范围需联动同站网关并经过单独审批。核对到书库 R2 公共入口关闭、静态构建不含受限对象引用。没有进行线上授权账号与未授权账号交替复放，隔离回归在 Miniflare 中完成。没有把凭据、来源 IP、原件名录或完整 query 写入审计快照。浏览器缓存过的历史公开封面无法通过变更书目权限召回，应使用新私有键。区域 Hotlink Protection 为 off，CORS 不是通用防盗链措施。区域 TLS 模式为 Full，最低客户端 TLS 设为 1.0。建议另行核对各代理源站有效证书和旧客户端协议占比，再提交 Full (strict) 和 TLS 1.2 的独立审批。先以单域验证或明确回滚为前提，避免影响 GitHub Pages 子域。

内部对象缓存如需实验，应由网关在访问和配额判断后读取。不缓存会话结果、403、429、个性化头及带 Range 的任意碎片。在真实 Cloudflare 环境用隔离对象及独立测试账号验证冷、热、更新、撤权、跨会话和头部一致。自由计划的文件大小上限按完整对象判断，目录最大 PDF 为 **530,439,084 字节（约 505.9 MiB）**，按官方 512 MB 档位与本次 512 MiB 扫描记录，不用新策略假定边缘会接纳临界对象。现有书架没有跨 POP 缓存隔离实测，也没有需要提前去掉 Range。

## P1 · 搜索流量与 PDF

Google Search Console 显示过文件和下载变体。结合 Cloudflare 已验证搜索爬虫数据，可以确认公开原件曾被实际获取与发现。此前 11 月 15 日一小时的 11.6 GB 另有统一来源与自报 `Claude-SearchBot` UA。两个时间窗口和机器人判断来源不同。地理位置、ASN、PV/Visits 或单个 UA 都无法单独判定攻击。已验证类别为空的约 20.69 GB 文件域流量应记为未分类，不应计入真人。AI Crawlers、AI Assistants、搜索爬虫、文档预览与扫描流量分别核算。对未来低风险策略按路径和预算判断，并保留正常爬虫抓取允许访问的正文和书架。

现行政策继续阻止原件抓取，保留适用的 `X-Robots-Tag: noindex`。本轮将静态及动态的直接下载／PDF 链接统一添加 `nofollow`，书目本身的链接保持原状。Google 读取 `noindex` 要能抓取响应。已有仅 URL 的条目可能仍留在搜索结果。要处理这类历史条目，可在 Search Console 核实少量 URL 或针对 **文件子域的 `/books/` 前缀**申请临时移除。只有确需重新抓取少量原件来读 `noindex` 时才单独评估流量成本，不全量解除抓取限制。robots 和 nofollow 无法强制外部服务遵守，真实控制仍来自授权与字节配额。

[Google 非 HTML 资源的索引规则](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag) · [robots.txt 的边界](https://developers.google.com/search/docs/crawling-indexing/robots/intro) · [Search Console 移除工具](https://support.google.com/webmasters/answer/9689846)

PDF 预览打开文件域原件，生产网页没有引入独立 PDF.js 应用。浏览器自带查看器可以做完整 GET 或按需/并行 Range，浏览器的实现受文件结构及客户端影响。EPUB、MOBI、AZW3 在站内读取完整 Blob 再送给本地阅读器。完整下载在相同路径上用附件名。首次加载、重复读取与跨页导致的传输次数不可由 URL 推定。

- 有效单区间用 206、`Content-Range: bytes a-b/size`、分段的 `Content-Length`。不合法或越界按目前实现使用 416 和 `bytes */size`。条件 `If-Range` 的旧 ETag 会回完整新版本，避免拼接不同版本。ETag 来自 R2。网关没主动设置 Last-Modified。
- 实现当前处理单区间和强 ETag 的常用路径。对多区间、弱标签、`If-None-Match: *`、日期和 HEAD Range 存在规范差异或未覆盖。样本中有效 206 约 980 次，只有 1 次 416。保留为兼容性工作项，有具体客户端或回归用例再处理，避免影响已上线的续传。
- 线性化可以把首屏必要的索引和资源提前，但对全文下载本身没有直接收益。先在非生产 3–10 份高频扫描件验证校验和、数字签名、书签、页码、首屏与远跳时的分段数。线性化版本如投产，应按新键发布并保留旧版本过渡。没有重写存量原件。
- Cloudflare 可缓存 Range 时会检查整个对象尺寸。冷 Range MISS 可能回源抓整份文件。应用固定片段缓存和对文件放开 Cache Everything 都会增加体积、运维和授权风险。现有网关只转发请求所需字节，优先保留。

[HTTP Semantics Range 和条件请求](https://www.rfc-editor.org/rfc/rfc9110.html#name-range-requests) · [HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111.html) · [Cloudflare Range 行为](https://developers.cloudflare.com/cache/reference/range-requests/) · [PDF.js FAQ](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions#range) · [qpdf 线性化](https://qpdf.readthedocs.io/en/stable/linearization.html)

## P1 · 终端性能基线

固定窗口的 Edge Analytics 主域 Origin P50/P95/P99 为 **35/266/466 ms**（仅有源站响应的客户端请求）。素材域为 **283/619/988 ms**，故同一站点的全域「源站耗时」不宜作为单一瓶颈。书库 Worker 聚合 CPU P50/P95/P99 为约 **1.12/17.18/27.97 ms**，请求 wall duration P95 约 170 ms。Console CPU 约 **1.16/3.97/6.49 ms**，wall P95 约 58 ms。长尾候选包括每 isolate 初次清单解析、R2 双读取、跨端鉴权与 Cloudflare 调度，需要已脱敏 trace 证明。聚合 Worker subrequests 和 wall time 都不等于 R2 耗时。

移动视口 390×844、单一环境、无节流冷上下文，生产 Chromium 单次快照。TTFB 和 LCP 给终端顺序参考，不能用于地区排序或压测结论。

| 页面 | TTFB | LCP | CLS | 确认的负担 |
| --- | ---: | ---: | ---: | --- |
| 首页 | 633 ms | 876 ms | 0.039 | 头像经素材域，3 个字体约 98 KB 传输。 |
| 公共文章 | 459 ms | 768 ms | 0 | 折叠的历史讨论仍请求 Giscus 脚本和 CSS。 |
| 书室首页 | 884 ms | 1,960 ms | 0.054 | 1 次会话请求与 11 张封面，封面约 127 KB。 |
| 画廊首页 | 1,344 ms | 2,148 ms | 0.0004 | 12 张素材域图片约 2.54 MB，优先查哪些回退到高清图。 |

生产 Web Analytics beacon 已确认注入并发出 RUM 请求。同窗口主域约 **870 条 page-load 样本、360 visits**，与 Edge Analytics 大不同。浏览器脚本、采样、隐私拦截及口径都会影响对比。以下为 Cloudflare RUM 的 P75，时间已由微秒换算为毫秒。该样本集不能鉴别每一位读者，也不能与单次实验室运行混算。

| 设备 | Web Vitals 事件 | LCP | INP | CLS | RUM TTFB |
| --- | ---: | ---: | ---: | ---: | ---: |
| 移动 | 310 | 1,096 ms | 112 ms | 0.058 | 674 ms |
| 桌面 | 360 | 1,628 ms | 40 ms | 0 | 602 ms |
| 平板 | 320 | 1,616 ms | 96 ms | 0 | 693 ms |

curl 走本环境 HTTP 代理，DNS 和 TCP 字段代表本地/代理段。不能拿近零结果代表访客 DNS 或 RTT。主站样本 TLS 阶段约 0.24–0.48 秒，TTFB 单次约 0.39–0.79 秒。实测 中文／空格 PDF 获取 64 字节返回 206，TTFB 1.405 秒，完成 1.408 秒。它只反映一个轻量请求，无法外推整本下载或网络限速。跨区 DNS/TLS、真实下载吞吐、R2 独立阶段延时仍需至少两个有侧路/直连的采样点与有时间片约束的 tracing。浏览器基线没有交互，INP 由 RUM 单独验证。

[Cloudflare Web Analytics 采集](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/) · [Web Vitals](https://web.dev/articles/vitals) · [Astro 静态构建](https://docs.astro.build/en/guides/on-demand-rendering/)

## P2 · 成本模型

按美国美元、30 天、当前比例直线外推。R2 两个桶的最新样本合计约 33.67 GB（书库 31.75 GB，媒体 1.92 GB）。14 天观测为约 1,505 次 A 类和 42,559 次 B 类操作，含运维上传、HEAD、GET 和部分错误读。每月计费以实际账单及日峰值平均容量为准。保守按全部 Standard、账户免费额度未被其他项目挤占，未在审计中读取账单支付记录。

| 指标 | 当前 1× | 10× 流量 | 100× 流量 |
| --- | ---: | ---: | ---: |
| HTTP 边缘请求 / 30 天 | 19.0 万 | 190 万 | 1,904 万 |
| Edge 传输 | 121 GB | 1.21 TB | 12.1 TB |
| 两 Worker 请求 / 30 天 | 7.15 万 | 71.5 万 | 715 万 |
| 两 Worker 日均请求 | 2,383 | 23,828 | 238,279 |
| R2 A 类操作 / 30 天 | 3,225 | 32,250 | 32.25 万 |
| R2 B 类操作 / 30 天 | 9.12 万 | 91.2 万 | 912 万 |
| R2 存储（书目不变） | 33.67 GB | 33.67 GB | 33.67 GB |
| R2 存储月费估计 | $0.36 | $0.36 | $0.36 |
| R2 操作月费估计 | $0 | $0 | $0，接近 B 类额度 |
| Workers 费用 / 限额 | Free 可覆盖观测请求 | 日均可覆盖，峰值需看全账户 | Free 超每日 10 万，若批准 Paid 从 $5 起并计 CPU/DO |

Standard 免费用量为 10 GB-month、A 类 100 万、B 类 1,000 万，超出单价 0.015 美元/GB-month、4.50 美元/百万 A、0.36 美元/百万 B。R2 对公网出口在现行定价里不收费。Worker R2 Binding 操作仍需按 R2 请求种类计量。DO 的存储/行与活跃时长是独立预算，1 次书籍正文授权通常 1 次 RPC，另有闹钟和事务写。Free DO 每日 10 万请求和 13,000 GB-s，放大后可能成为先达到配额的环节。Worker Paid 计价按实际 CPU 毫秒总量，不能把 P50 或 P95 当均值。审计窗口还观察到书库 DO 2,954 次调用和 1 次错误，D1 读 16,635 行、写 1,504 行。按同一观察期的任务组合放大 100×，D1 约 11.9 万行读/日和 1.07 万行写/日。传输按字节记账上线时间靠近窗口末尾，DO 应用用量应以新版本一整周复核。仅按 100× 的 715 万调用和假设均值 2 ms 或 8 ms，CPU 分别约 1,430 万或 5,720 万 ms，后者的 Worker CPU 超额约 $0.54，尚未计 DO/D1/日志。实际平台 SKU、合并用量和 CPU 预算以账户费用页为准。

若内容和备份也增加，容量是另一个变量。保留一份等量 Standard 副本预估约 $0.87/月总存储。存储扩大十倍至约 336.7 GB，预估 $4.91/月。扩大百倍至约 3,367 GB，预估 $50.36/月，另有恢复验证的读写。GitHub Pages 和 Cloudflare Pages 保持现存静态流水线即可。D1 备份和 R2 二进制不得以同一份导出替代。无需为统计引入数据库或 VPS。日志使用采样和留存窗口。2026-12-01 起 Free Observability 的官方档为 0.5 GB/日、7 天留存。只以 10% 采样、假设每条 1 KiB 和每调用至多一个接入事件估算，1×/10×/100× 分别约 0.24/2.4/24 MB/日，另计应用日志、Console 与 traces 的不同采样及 span 放大。账单前使用实际摄入核对。

[R2 定价](https://developers.cloudflare.com/r2/pricing/) · [Workers、日志与 CPU 定价](https://developers.cloudflare.com/workers/platform/pricing/) · [Durable Objects 定价](https://developers.cloudflare.com/durable-objects/platform/pricing/) · [D1 定价](https://developers.cloudflare.com/d1/platform/pricing/) · [平台限额](https://developers.cloudflare.com/workers/platform/limits/)

## 工程实施与后续方案

| 优先级与改动 | 收益与验证 | 副作用、审批和回滚 |
| --- | --- | --- |
| 本轮 · 封面单次 R2 GET | 普通封面从 HEAD+GET 减为 GET，最多约 11,685 次 HEAD/14 天可节省。此数是测算上限，按下一窗口实际成功 HEAD/GET 校正。Range、HEAD、ETag、多权限通过 Miniflare 回归。 | 只在原授权检查后读取。保持缓存头和缓存键。回退上一 Worker 版本或撤销对应提交。 |
| 本轮 · 原文件链接 `nofollow` | 减少静态书架、详情、受保护动态视图和阅读器中对文件的抓取提示。经构建检查及浏览器验证，链接仍能原样访问。短期流量改善需观察，历史索引不会立即消失。 | 无授权或缓存变更。撤销链接提交即可。 |
| 本轮 · 历史评论按展开加载 | 关闭时移除一次 giscus client 请求及其派生内容。在真实浏览器确认首次展开加载原主题和留白。 | 第一次展开才等待外部服务，回退恢复原启动时机。 |
| 本轮 · 轻量观测 | Node 脚本每日导出按 host/status/cache/bot 分类的数据、R2 实读、Worker CPU、RUM。分开观察边缘流量、来源及用户体验。 | 无服务依赖和部署 Cron。立刻可停，原始导出留私有目录。 |
| 下一阶段 · 哈希静态 TTL 和画廊 cover | 优先定位 2.54 MB 画廊图片中最高的解码与网络开销。哈希资产小范围 TTL 试点目标是减少 revalidate 和素材回源，保持版本更新快照。 | 生产 Cache Rule、Tiered Cache 或对象元数据更改先审批。只用可回滚的准确规则或新版本键，必要时按单 URL 清缓存。 |
| 下一阶段 · 监测搜索与正常客户端 | 连续对比文件域已验证搜索爬虫的日传输、200/206/429 与 401。若仍异常，按文件域、路径和异常模式核对 WAF 事件，不用国家、缺 Referer 或 ASN 做硬封。 | 具体规则需要审批。先验证正常 Chrome/PDF、登录用户和期望可访问爬虫，保留规则 ID、旧值及撤销方法。 |
| 条件触发 · 即时访问与长期缓存 | 仅当 R2 B 接近 10 M/月、频繁冷启动或书库端到端数据明确后再做可控的公开对象缓存、线性化或 Worker 资源预算调整。 | 授权或缓存隔离改变先审批。试点必须通过未授权热缓存、撤权、更新、Range 和多 POP 检查。 |

参考 Calibre-Web 先按权限和书目过滤，再由标准文件分发函数处理 Range，预览和下载有独立入口。Telysta 已采用类似边界，以同一原件 URL 的附件参数区分动作，避免多存一份文件。Kavita 把数字图书阅读、资源路由和文件访问分开，适合借鉴版本化与流式输出。其有状态数据库和服务不适合直接引入当前静态站。Cloudflare 官方指南要求缓存资格和授权隔离分开验证，本次保留现有小型服务组合。

[Calibre-Web 文件入口源码](https://github.com/janeczku/calibre-web/blob/master/cps/web.py) · [Kavita API](https://www.kavitareader.com/docs/api/) · [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) · [Cloudflare Pages Astro 指南](https://developers.cloudflare.com/pages/framework-guides/deploy-an-astro-site/)

## 验证记录与审批边界

站点类型检查和内容检查通过，162 项单元测试通过，Astro 生成 1,573 个页面。网关 11 项 Miniflare 测试通过，包含合法 206、后缀区间、304、416、旧 ETag 遇到对象替换、附件下载、授权后再匿名请求与 429。相关 Chromium 回归 20 项通过，两项本地 Kindle 实物样本检查按原有条件跳过。

在本地网关使用 1,252,069 字节的三页合成 PDF 测试 Chromium 原生阅读器。首开与重新加载均为完整 200，访问第三页的页码片段没有新增请求，附件下载的 SHA-256 与输入一致。原生阅读器的拖动进度条和针对大体积、线性化/非线性化两组真实 PDF 的随机跳转尚未实测。单区间和换版本由独立 HTTP 用例验证，不能用该合成 PDF 推定生产的 Range 比例。生产只使用 HEAD 或几十字节的 Range。原始样本和截图仅在本地忽略目录 `.tmp/infra-audit/`，以本文表格为长期记录。

本轮发布只更新已经批准的代码版本。生产 DNS、WAF、限速规则、Cache Rules、R2 公共访问、授权模型、账单和全站 purge 的变更均需独立批准。本报告所列「候选」不表示线上能力已经启用。

### 发布过程中的发现范围调整

站主确认开放对公开 HTML 的 AI 搜索、引用与训练。检查发现旧的 `/ebooks/WEISER` 前缀实际同时挡住公开书目和受限占位。新规则从已发布公开书目生成允许列表，并在站点地图发布实际生成的公开详情、分类与书单首页。书库分页和阅读器继续限制。文章与有内容日期的书目增加 `lastmod`。此变更没有放开 PDF 或 EPUB 原件，也没有在 Annals 子站及 Cloudflare 全区更改抓取、WAF 或授权设置。维护规则见[搜索发现](search-discovery.md#公开-html-发现范围与内容日期)。

本地构建核验为 1,413 个 sitemap URL，其中公开书目 1,027、分类 21、书单 320。410 个 URL 有可核对的 `lastmod`，含 23 篇文章和 387 个书目。robots Allow 与 sitemap 的书室路径集完全相符，robots 文件约 48 KB。若未来增长接近 Google 的 500 KiB robots 限额，应在约 300 KiB 时规划按公开与受限路径前缀分组，处理现有永久链接和撤权流程，不持续堆叠逐条规则。[Google robots.txt 解析限制](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec)

首轮 Pages 部署 `087f5615-2b6b-42df-85fb-b1aade9f25d6` 与书库 Worker `547648a6-f10d-426e-82da-3b0057a9a749` 已通过生产回查。书库 Worker 的代码回滚目标为上一版本 `83b899b8-3b2b-409d-869a-c348623dad1d`。原生文章同一采样环境中，折叠讨论的 Giscus 请求从两次降为零。单次文章 LCP 从 768 ms 变为 1,248 ms，环境差异较大，所以不以此论证 LCP 改善。后续发现范围调整通过 163 项单元测试和 5 项对应 SEO 浏览器检查。
