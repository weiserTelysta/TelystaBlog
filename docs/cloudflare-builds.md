# Cloudflare 生产构建

2026-11-15：账户后台与书库网关已独立部署到Workers；核实主域名CNAME现已指向 `telystablog.pages.dev`，Pages自定义域状态active。公开静态站由 Cloudflare Pages 提供。项目保持Astro静态输出，不把文章运行时、文件和认证迁往同一个进程。

Cloudflare Pages项目 `telystablog` 已连接 `weiserTelysta/TelystaBlog`，配置保存在 `infra/cloudflare/pages-project.json`：Node22，`npm run check`，产物 `dist/`，不把R2或SMTP密钥交给静态构建。2026-11-15核实首个部署 `547ed210-302b-49d9-aeb9-01ffddac5079` 已成功，构建提交为 `0559042fe03317fdfa17d036ededa9b39f69db15`。常规推送至 `main` 由 Cloudflare Pages 重新构建及发布。仓库的 GitHub Actions 工作流独立进行验证。`telystablog.pages.dev`用于静态核验，账户和网关的允许来源保持主域名 `telysta.com`。

初期API创建Git项目返回401／8000011，控制台一度无法读取分支。用户在控制台完成关联并创建上述项目后，拉取、构建、部署均成功。若连接再次失效，再按[官方GitHub集成说明](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#install-and-authorize-the-app)核对安装与操作者授权，而不是反复创建重复项目。

后台仍独立使用 `workers/console/` 与 `workers/library-gateway/` 的配置、迁移和Secret；主站构建不扫描远端R2，也不把私人书目打入静态产物。Git push、Pages构建、Worker部署和R2文件写入分别报告结果。

## 当前生产与审阅分支

根应用通过一次 Astro 构建生成 `dist/`，包括正式页面、兼容路由、文章、书库和档案。生产分支为 `main`。本地 `npm run lab` 启动独立实验应用，Lab 使用自己的数据和输出目录。早期 `redesign/design-lab` 分支预览属于历史实现，现行边界以 [ADR-001](decisions/001-unified-frontend.md) 为准。

工程审阅分支由 [验证工作流](../.github/workflows/verify-frontend.yml) 检查。审阅提交使用 `[CF-Pages-Skip]`，Cloudflare Pages 跳过相应部署。[Cloudflare GitHub 集成](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message)

发布验收核对 HTML 的 `telysta-commit` 与远端 SHA，同时检查正式首页的 canonical、RSS 和 sitemap。生产回退在 Cloudflare Pages 的 Deployments 中执行，步骤见 [部署指南](deployment.md#发布结果核对)。
