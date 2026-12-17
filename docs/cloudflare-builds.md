# Cloudflare 生产构建

2026-11-15：账户后台与书库网关已独立部署到Workers；核实主域名CNAME现已指向 `telystablog.pages.dev`，Pages自定义域状态active。公开静态站由 Cloudflare Pages 提供。项目保持Astro静态输出，不把文章运行时、文件和认证迁往同一个进程。

Cloudflare Pages项目 `telystablog` 已连接 `weiserTelysta/TelystaBlog`，配置保存在 `infra/cloudflare/pages-project.json`：Node22，`npm run check`，产物 `dist/`，不把R2或SMTP密钥交给静态构建。2026-11-15核实首个部署 `547ed210-302b-49d9-aeb9-01ffddac5079` 已成功，构建提交为 `0559042fe03317fdfa17d036ededa9b39f69db15`。常规推送至 `main` 由 Cloudflare Pages 重新构建及发布。仓库的 GitHub Actions 工作流独立进行验证。`telystablog.pages.dev`用于静态核验，账户和网关的允许来源保持主域名 `telysta.com`。

初期API创建Git项目返回401／8000011，控制台一度无法读取分支。用户在控制台完成关联并创建上述项目后，拉取、构建、部署均成功。若连接再次失效，再按[官方GitHub集成说明](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#install-and-authorize-the-app)核对安装与操作者授权，而不是反复创建重复项目。

后台仍独立使用 `workers/console/` 与 `workers/library-gateway/` 的配置、迁移和Secret；主站构建不扫描远端R2，也不把私人书目打入静态产物。Git push、Pages构建、Worker部署和R2文件写入分别报告结果。

## 当前生产与审阅分支

根应用通过一次 Astro 构建生成 `dist/`，包括正式页面、兼容路由、文章、书库和档案。生产分支为 `main`。历史 `design-lab` 原型与旧版深色星空轨均已退役，现行边界以 [ADR-001](decisions/001-unified-frontend.md) 与 [架构说明](architecture.md) 为准。

工程审阅分支由 [验证工作流](../.github/workflows/verify-frontend.yml) 检查。审阅提交使用 `[CF-Pages-Skip]`，Cloudflare Pages 跳过相应部署。[Cloudflare GitHub 集成](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message)

发布验收核对 HTML 的 `telysta-commit` 与远端 SHA，同时检查正式首页的 canonical、RSS 和 sitemap。生产回退在 Cloudflare Pages 的 Deployments 中执行，步骤见 [部署指南](deployment.md#发布结果核对)。

## 静态缓存头、AI 抓取策略与 Cloudflare 控制台核对清单

仓库在静态产物中配套提供以下公开治理文件：

- `public/_headers`：为 `/_astro/*` 配置 `Cache-Control: public, max-age=31536000, immutable`，为 `/patterns/*`、`/brand/*`、`/favicons/*` 配置 30 天缓存。**严禁在 `public/_headers` 中写入 `X-Robots-Tag: noindex`**（Cloudflare Pages `_headers` 无主机名条件，会导致生产主站 `telysta.com` 被整体去索引）；预览域名 `*.telystablog.pages.dev` 去索引继续依赖 Pages 默认头或针对 `http.host contains "pages.dev"` 的 Transform Rule。
- `data/seo/crawler-policy.json` 与 `/robots.txt`：明确声明 `Content-Signal: search=yes,ai-input=yes,ai-train=yes`（不设置 `Crawl-delay` 以避免拖慢 Bing 抓取），同时排除 `/console`、`/telysta-console`、`/api/library-catalog.json`、`/api/site-bulletin.json`、`/ebooks/search-index.json`、`/ebooks/read/` 与 `/library/invited/`；受保护书目页由页面 `noindex` 与服务端鉴权保护。
- `public/llms.txt`：向 AI Agent 导览 `/essays/`、`/series/`、`/resources/quintessence/`、`/rss.xml` 与 `/sitemap.xml`，同时明示二进制书库（`library-files.telysta.com/books/*`）与高分辨率原画禁止整库批量采集。

与仓库静态配置配合，Cloudflare 控制台（Zone: `telysta.com`）需保持以下三项人工配置：

1. **AI Crawl Control / Managed `robots.txt`**：关闭 Zone 级「Manage robots.txt」注入与全局「Block AI Bots」拦截（改为 Allow 或仅统计），避免 Cloudflare 前置写入 `ai-train=no` 与 35+ AI 爬虫 `Disallow: /` 覆盖仓库自身的 `robots.txt`。
2. **Scrape Shield → Email Address Obfuscation**：对 `/resources/quintessence/*` 添加 Configuration Rule 关闭 Email Address Obfuscation（或全站关闭），防止注入 `/cdn-cgi/scripts/.../email-decode.min.js` 误改档案正文中的提示词样本。
3. **WAF Rate Limiting Rule（精准作用于书库二进制下载）**：为 `http.host eq "library-files.telysta.com" and starts_with(http.request.uri.path, "/books/")` 配置突发限流（例如按 `/24` IP 段 10 秒内超过 8 次二进制下载即阻断或延迟），在不影响主站 `telysta.com` 公开内容被搜索与 AI 正常读取的前提下，截断高频刷库流量。
