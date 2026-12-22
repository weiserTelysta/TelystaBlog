# Telysta 维护指南

本文件是日常维护的主要入口。所有文本文件使用 UTF-8；不要直接修改 `dist/`，它会在构建时重新生成。

## 项目边界

- `src/config`：可编辑站点文案、栏目、系列、资源类型、视觉映射和交互参数。
- `src/content`：Markdown 文章和资源条目。
- `src/lib`：查找、验证、计数、排序、URL 和运行时逻辑。
- `src/components`：页面渲染与局部交互状态。
- `src/styles`：文章、档案、书室、评论、点赞与阅读器样式；核心暖纸变量与壳层样式在 `src/editorial/styles/` 与 `shared/browser/editorial-tokens.css`。
- `scripts`：确定性的维护命令。

不要把长期文案写进复杂组件，也不要把数据整理逻辑放进配置文件。

## 常见维护入口

日常改文案先看 [作者配置入口](../src/config/README.md)，无需查找组件内部。

也可运行 `npm run admin` 使用本地浏览器编辑；网站预览另运行 `npm run dev`。保存只改当前工作区，冲突时保留输入并重新读取后合并，详细流程见 [本地后台](local-admin.md)。

- `src/config/site.ts`、`src/components/site/ShareMetadata.astro`：默认分享图及静态 Open Graph/Twitter 信息；文章封面与日期由文章路由传入。详见 [链接分享记录](archive/2026-09/link-sharing-2026-09-06.md)。
- `astro.config.mjs`：Astro 7 站点配置，以及通过 `@astrojs/markdown-remark` unified processor 接入的 Remark/Rehype 插件。
- `src/content.config.ts`：文章和资源的 Content Collections Schema。
- `src/config/content/blogCategories.ts`：稳定的文章栏目 ID 与显示信息。
- `src/config/content/blogSeries.ts`：稳定的文章系列 ID、所属 category 与显示信息；总索引仅显示有公开文章的系列。
- `scripts/create-post.ts`、`scripts/lib/post-scaffold.ts`、`scripts/templates/post.md`：新文章命令、校验和唯一模板。
- `scripts/validate-content.ts`、`scripts/lib/content-validation.ts`：跨文档内容检查。
- `scripts/prepare-cdn-assets.mjs`、`scripts/generate-cdn-manifest.mjs`：外部素材的增量 WebP 与公开清单。
- `src/editorial/data/loaders/gallery.ts`：从资源条目和 CDN 清单读取画廊封面、组图与下载信息。
- `src/lib/resources/resourceDisplayPolicy.ts`：展示已发布插画与两款明确收录的 Minecraft 皮肤，排除 Character、头像和文章配图。
- `src/editorial/features/lightbox/gallery.ts`：正式 Gallery 的全屏查看器、组图导航与逐张下载。旧看图器见 [历史画廊记录](archive/2026-09/resource-gallery-2026-09-05.md)。
- `src/editorial/screens/Essays.astro`、`src/lib/blogSearch.ts`：手记与系列索引、站内筛选与检索辅助；`src/pages/blog/search-index.json.ts` 在构建时生成已发布文章索引，不要手改生成文件。
- 正式栏目使用 `src/editorial/layouts/EditorialLayout.astro` 声明的品牌图标。历史头像与问候配置仍由作者工具读取，见[源码清理清单](engineering/source-tree-cleanup.md)。
- 首页路由将正式内容交给 `src/editorial/screens/Home.astro`，共享布局负责侧栏、移动导航、背景和回到顶部。
- `src/lib/ebooks/libraryAccess.ts` 在书架、受保护详情和阅读器内复核权限。收到跨标签页账户事件时重新检查，按最新的会话响应更新目录。
- `scripts/prepare-favicons.ts`：新增头像方案后运行 `npm run assets:favicons -- --cdn`（或 `--source <本地 avatars 目录>`），检查并提交 `public/favicons/` 的小尺寸 PNG。普通构建不会重新下载生成。详见 [标签页、搜索与组图记录](archive/2026-09/tab-search-gallery-2026-09-05.md)。
- 构建、CI 与发布入口见[部署指南](deployment.md)。

## 日常命令

```sh
npm run dev
npm run post:new
npm run post:identify
npm run content:check
npm run score:check
npm test
npm run typecheck
npm run check
```

提交前以 `npm run check` 为准。它会完成 Astro/TypeScript 检查、单元测试、内容检查和生产构建。

`npm run dev` 会打印运行目录、Git 分支和提交。VS Code 的 **Telysta development server** 调试入口执行同一个命令。若本地浏览器出现旧版本，先核对终端显示的 Worktree 与端口，再打开该终端给出的预览地址。

简谱源文件位于 `src/content/scores`，生成的 SVG 和校验信息位于 `src/generated/scores`。首次维护简谱运行 `npm run score:setup`（跨平台安装到 `.tmp`，macOS／Linux 便携 LilyPond 在 Apple Silicon 上需要 Rosetta 2），之后用 `npm run score:render -- <id>` 增量生成。普通开发和部署只校验源文件哈希，不会重复排版未变化的乐谱。

## 新文章

使用 `npm run post:new` 创建草稿，不再复制内容集合内的模板。命令会读取 `src/config/content/blogCategories.ts` 和 `src/config/content/blogSeries.ts`，避免栏目与系列 ID 重复维护。

脚本创建的文章默认位于 `src/content/weiser-posts/<category>/<slug>.md`，其中 `letters`、`portraits` 分类分别使用 `letter`、`portrait` 目录；新文章自动保存短 UUID，保持 `draft: true`，直到准备公开。直接新建日期文件名的 Markdown 后，先运行 `npm run post:identify` 固定编号，再由加载器补全其他元数据；省略 `draft` 时默认公开。复制稿件需要使用新编号，改名保留原编号。完整说明见 [article-authoring.md](article-authoring.md)。

## 文章图片

文章专属原图建议使用同名目录：

```txt
src/content/weiser-posts/portrait/example.md
src/content/weiser-posts/portrait/example/portrait-01.png
```

文章引用 `./example/portrait-01.png`。Astro 会生成网页显示版本，原图仍作为内容源保存。不要手工创建文章 `.preview.webp`。

共享图片放在 `src/assets/images`。只有固定公共 URL、无需处理的静态文件或直接下载附件才放进 `public`。

文章 `cover` 使用 `/images/posts/...` 公共路径，Schema 和内容检查均限制此前缀并检查本地文件；其他图片放入正文。

## 资源图片与原图下载

资源条目位于 `src/content/resources`。原图与显示 WebP 保存在作者掌控的外部素材目录，并由 Cloudflare R2 提供；Markdown 统一使用 `asset:` 清单引用。网站构建不生成资源 WebP。

R2 素材的增量 WebP、清单和上传流程见 [cdn-assets.md](cdn-assets.md)。Character 与头像使用已经准备好的专用 WebP 命名；大型插画可由 `assets:prepare` 增量生成。

- `.cover.webp`：最大 1200×1600，质量 94，透明度质量 100。
- `.preview.webp`：最大 3200×3200，质量 96，透明度质量 100。
- `.avatar.webp`：384×384，质量 95，透明度质量 100。
- 图片不会被放大。
- 原图不会被覆盖。

`assets:prepare` 只有在目标缺失、清单缺失、原图变化、目标 WebP 被修改、生成参数变化或生成器版本变化时才调用 Sharp 重压缩。增量记录位于 `.tmp/cdn-image-manifest.json`，缓存只是加速层，不是数据源。

详细字段见 [resource-content-guide.md](resource-content-guide.md)。

## 内容一致性检查

`npm run content:check` 检查：

- 重复资源 ID。
- 分类 ID、系列 ID、系列所属分类、系列顺序与重复顺序，以及文章 `draft` / `tags` 字段类型。
- 发布时间和更新时间是否为真实日期、更新是否早于发布；纯日期及归档统一使用 UTC。
- 公开文章占位摘要。
- Markdown 普通／引用式图片路径、含转义字符的文件名和 CDN 清单键；代码块与代码示例不作为图片引用。
- 缺失的文章封面路径和正文重复／错位一级标题；空可选封面在元数据补全阶段按未填写处理。
- 资源主图、封面、预览和图库是否使用可解析的 `asset:` 引用。
- Windows 与 Linux 路径大小写差异；文章必须使用小写 `.md` 扩展名，图片路径必须指向文件。
- `featuredImages` 的重复、真实资源匹配、资源类型和公开范围。
- 容易被 KaTeX 误识别的中文金额 `$...$`。

许可证内容仍需作者人工确认，脚本不会替作者判断授权范围。

## 文章评论

所有公开文章通过 `src/pages/blog/[...slug].astro` 统一渲染，页面顺序是正文、系列入口、评论。站内讨论由账户 Worker 和 D1 提供。Giscus 保留在文章的「历史讨论」区，按 `src/components/article/ArticleComments.astro` 中的映射找回旧记录。[站内讨论维护](console.md#站内账户与评论2026-11-22)

当前使用 `specific` 映射和 `preferred_color_scheme` 主题。迁移文章通过 commentId 保留原 pathname 对应的讨论键；新文章默认使用固定的 `WEISER<uuid>`。文件或标题改名时保留 uuid、commentId 和 redirectFrom，构建统一生成内部链接、canonical、sitemap 与静态旧地址跳转。评论仓库必须保持公开、启用 Discussions，并安装 Giscus GitHub App。格式与边界见 [永久链接说明](post-permalinks-2026-11-03.md)。

父页面只能使用 `.giscus` 和 `.giscus-frame` 调整 iframe 的宽度、间距与外部边界，不能用本站 CSS 穿透跨域 iframe。若以后需要让评论内部完全采用 Telysta 配色，可以在本站公开托管一份 Giscus 自定义主题 CSS，并把 `data-theme` 改成该文件的绝对 HTTPS URL；若再加入站内 Light/Dark 切换，则通过 Giscus `postMessage` 的 `setConfig.theme` 同步，不需要更换评论组件或数据层。

系列入口与 `/series/<id>/` 页面继续使用深蓝黑画布、月光蓝状态色、留白分组和低幅度交互，不使用正文下划线、厚卡片或持续动画。系列 ID 是数据与 URL 的稳定标识，显示标题可以是中文；文章 frontmatter 只能填写 ID。

## 视觉维护

网站视觉规范以根目录 [DESIGN.md](../DESIGN.md) 为准，日常修改遵守：

- 阅读优先，保持暖纸、暖墨、克制留白与共享变量。
- ACG 只作为身份信号。
- 不把资源页改成商城或重型图库。
- 保留键盘焦点、原生语义和 reduced-motion。

当前职责与清理规则见 [架构说明](architecture.md)，早期设计背景见 [历史记录](archive/project-knowledge.md)。

## 提交前检查

```sh
npm run check
npm run test:browser
git diff --check
git status
```

同时确认：

- 新文章的 `draft` 状态符合预期。
- 新系列字段成对填写且顺序唯一。
- 资源下载仍指向原图或明确的外部下载地址。
- 新增文本为 UTF-8。
- 没有提交 `dist/`、`.tmp/` 或资源原图。

`test:browser` 先构建，再由 Playwright 启动和关闭 Astro preview。默认地址是 `127.0.0.1:4322`。端口占用时，通过 `TELYSTA_BROWSER_TEST_PORT` 指定一个空闲端口，预览、页面导航和账户测试夹具会使用同一地址。Windows 默认使用 Edge，其余平台可用 `npx playwright install chromium` 安装 Chromium，也可通过 `TELYSTA_TEST_BROWSER` 指定已安装的浏览器。

## 依赖更新

定期执行 `npm audit`，更新后运行 `npm run check`，涉及前端交互或后台再运行对应浏览器测试；不使用 `--force` 跳过兼容性评估。当前 `package.json` 的 `overrides.katex` 引用根依赖，统一数学渲染插件与页面 CSS 所用版本，避免插件带回旧版 KaTeX。移除 override 前确认上游依赖已支持安全版本，并检查公式渲染。2026-10-11 的审计与更新记录见 [排查报告](archive/2026-10/project-audit-2026-10-11.md)。

Astro 7.4.7 将构建环境的最低 Node 版本提高到 22.23.4。主站和两个 Worker 分别维护锁文件，复核时分别运行依赖审计和测试。[Astro 发布记录](https://github.com/withastro/astro/releases/tag/astro%407.4.7)

## Windows 本机原生模块加载失败

若错误为 Windows Application Control 阻止 Satteri 原生模块（ERR_DLOPEN_FAILED），不要当作 Markdown 缺字段。此工作区曾在被忽略的 .tmp/admin-wasi 中安装匹配版本的官方 WASI 后端，不改生产依赖或系统策略。只有该目录确实存在时，才在单独的 PowerShell 终端执行：

```powershell
$env:NODE_PATH = (Resolve-Path '.tmp/admin-wasi/node_modules').Path
$env:NAPI_RS_FORCE_WASI = 'true'
npm run check
```

同一终端可运行 npm run dev；普通 npm run admin 不依赖该原生模块。其他电脑先按普通安装流程执行，不应依赖这份本地临时目录。WASI 的实验性提示是已知环境提示，不能据此修改线上 CI 配置。
