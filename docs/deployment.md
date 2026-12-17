# 部署指南

主站 `telysta.com` 由 Cloudflare Pages 项目 `telystablog` 发布。项目跟踪本仓库的 `main` 分支，使用 Node 22 执行 `npm run check`，发布 `dist/`。账户后台与书库网关是独立的 Cloudflare Workers，按各自的发布流程更新。[Cloudflare 构建与验收](cloudflare-builds.md)

## 构建流程

Cloudflare Pages 执行生产构建。[GitHub Actions 主分支验证](../.github/workflows/verify-main.yml) 独立检查站点、Console 和书库网关。

CI 构建命令为：

```sh
npm run check
```

该命令依次完成：

1. 正式内容与新前端的 Astro 和 TypeScript 检查。
2. Node 单元测试。
3. 内容一致性检查。
4. Astro 生产构建，合成新版公开入口与原有永久链接。

文章在类型检查与构建时共用自动补全规则，支持直接新建日期文件名的 Markdown；用法和公开/草稿默认值见 [文章写作指南](article-authoring.md)。内容检查不会自动改写源文档，`npm run build` 还会检查已生成简谱是否与源文件一致。

文章使用固定的 `/blog/WEISER<12位短UUID>/`。手建新文章后，提交前运行 `npm run post:identify` 并提交写入源稿的编号；CI 不生成编号。文章旧地址由 Astro 输出静态 HTML meta refresh 跳转页，随静态产物发布；只把最终永久链接加入 sitemap。迁移规则见 [文章永久链接](post-permalinks-2026-11-03.md)。

输出目录为 `dist/`，不得提交到 Git。

## 图片与产物

既有插画资源、Character 和 R2 首页头像不进入 `dist/`，而是从 Cloudflare R2 下载。本地后台新增的头像、角色图和二维码保存在 `public/media/`，随静态站点发布；对应图片地址为 `/media/...`。favicon、字体、风琴页视觉和文章图片也随静态网站发布，文章图片由 Astro 优化。

画廊列表的 AVIF 和 WebP 缩略图由 Astro 构建生成并随 Pages 发布。原始封面和灯箱高清图继续由 R2 提供。CI 使用公开封面生成缩略图，R2 上传和 `src/generated/cdn-assets.json` 更新由作者在推送前完成。Cloudflare Pages 启用了构建缓存。

完整流程见 [cdn-assets.md](cdn-assets.md)。

## 自定义域名

`public/CNAME` 保存 `telysta.com`。Astro 会将它复制到 `dist/CNAME`。

生产域名的绑定以 Cloudflare Pages 项目中的 Custom domains 和 Cloudflare DNS 为准。

## 本地检查

```sh
npm run check
npm run preview
```

推送到 `main` 后触发 Cloudflare Pages 构建（Git SSH 使用 Bitwarden SSH Agent，密钥保留在 Bitwarden 中）。部署失败时，先在 Cloudflare Pages 构建日志中定位最早失败的步骤。

提交涉及原有文章、阅读器或旧界面兼容时，运行 `npm run test:browser`。新版公开界面用 `npm run check` 和 `npm run preview` 打开 `dist/` 核对，并在 Cloudflare 分支预览复测。涉及本地后台时，另运行 `npm run test:admin`。浏览器检查独立于 Pages 构建。

Windows 环境若出现 Satteri 原生模块被 Application Control 阻止的错误，请查看 [已验证的 WASI 兼容方式](maintenance.md#windows-本机原生模块加载失败)。本地兼容方式不修改 CI 环境，也不随 Git 提交临时依赖。

## 发布结果核对

1. 在 Cloudflare 控制台打开 Workers & Pages → `telystablog` → Deployments，核对生产构建状态及其 Git SHA。
2. 访问 `https://telysta.com/` 和本次修改的页面，核对 HTML 中的 `telysta-commit` 及相关静态资源。
3. 如果生产页面仍显示旧版本，核对生产部署对应的 SHA、域名及缓存响应。需要紧急回退时，在 Pages 的 Deployments 中选择上一条已验证的生产部署。[Cloudflare Pages 回退指南](https://developers.cloudflare.com/pages/configuration/rollbacks/)

本地管理入口仍是 `npm run admin` → `http://127.0.0.1:4323/`。`scripts/admin/` 不在 Pages 产物中，没有线上写入接口或 GitHub 登录入口。保存内容只改变本地文件；提交和推送由作者执行。

## 本地生产验收

根 Astro 独立构建 `dist`。`npm run check` 执行类型、内容、单测、构建与静态链接校验。安装浏览器后运行 `npm run test:browser` 对同一产物执行 Chromium 和 WebKit；`npm run test:production` 重用现有产物。

兼容浏览器用例读取本地 Worker 模拟数据。首次依次运行 `npm ci --prefix workers/console`、`npm ci --prefix workers/library-gateway`，再在两目录分别运行 `npm test` 生成 fixture 所需的本地产物。根项目构建完成后执行 `npm run test:compat`。MOBI 和 AZW3 原文件用例只从获授权的本地样本目录读取。

原双构建和旧版 DOM 回归历史快照保留在 `9afb279`。需要做全站产物比对时，可使用 `npm run verify:output -- dist <参考产物路径>` 检查公开路由、元数据、稳定资源和静态接口。历史 `design-lab` 预览目录已随统一前端收口退役。

`verify-frontend.yml` 为 PR 和审阅分支执行根生产构建与双浏览器验收。生产上线以 Cloudflare Pages 发布结果为准。
