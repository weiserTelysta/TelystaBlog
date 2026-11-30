# 架构与目录维护

当前功能对应关系见 [功能核对](feature-map.md)。生产域名、运行时边界和文件请求链路见 [2026-11-30 基础设施审计](infrastructure-audit-2026-11-30.md#已核实架构)。

作者入口见 [配置说明](../src/config/README.md)。`config/pages` 按页面归集可编辑文案，`config/content` 保存分类、系列及额外资源收录；分类/系列 ID 从资料数组派生。配置不依赖组件，组件读取配置并负责安全文本渲染；内部 DOM ID、焦点恢复与滚轮算法不作为作者选项。详情见 [配置整理记录](archive/2026-09/config-entrypoints-2026-09-06.md)。

本地管理服务位于 `scripts/admin`，通过固定声明的 AST 适配器编辑现有 TS 字面量，不维护第二套配置文件；Markdown 保留原文保存。该服务独立于 Astro 启动、只绑定回环地址，不产生公开路由，也不进入部署产物。请求校验、版本保存、素材与功能边界见 [后台说明](local-admin.md)。

## 页面与内容边界

| 位置 | 职责 |
| --- | --- |
| `src/pages` | Astro 路由；文章使用固定 WEISER 短编号，旧地址静态跳转 |
| `src/content/weiser-posts` | 文章原稿，含 Markdown 附件引用 |
| `src/content/resources` | 作者明确收录的资源分组，不是 R2 全量列表 |
| `src/content/ebooks` | 独立书目元数据，固定 ID、封面与 R2 文件链接 |
| `src/content/scores` / `src/generated/scores` | 简谱源稿 / 可复现 SVG 与校验记录 |
| `src/generated/cdn-assets.json` | 全站共享 CDN 键、显示图尺寸与原图地址，需提交 |
| `src/config` | 栏目、系列、文案和视觉参数 |
| `src/lib` | 内容归一化、发布策略、数据适配和通用运行时 |
| `src/components` / `src/styles` | 页面交互 / 共享样式与设计变量 |
| `scripts` / `tests` / `tests/browser` | 维护命令 / 单元测试 / 真实浏览器回归 |

文章仅通过 `src/pages/blog/[...slug].astro` 渲染，正文和附件后是系列，再到独立 `ArticleComments`。不复制第二套文章 Layout。系列总索引按 category 分组，空系列不展示。

`uuid` 固定保存在 Markdown，加载器生成 `WEISER<12位编号>` 内容 ID；所有文章入口共用该 ID。`postLinks.mjs` 统一检查编号与历史地址，`astro.config.mjs` 将当前文件名与 `redirectFrom` 生成为静态跳转并排除于 sitemap。Giscus 以 `specific` 映射固定 commentId，旧文保留原 pathname 对应值。源码写入只由新建工具与显式 `post:identify` 执行；构建和校验保持只读。详见 [永久链接方案](post-permalinks-2026-11-03.md)。

文章自动补全、Content Collections Schema 与维护检查共用 `contentDate.ts`；日期必须真实存在，纯日期按 UTC 解释，显示和年月归档也使用 UTC，避免本机与 CI 的时区差异。标题提取与 Markdown 图片／一级标题检查使用 Remark 语法树，避免代码示例和引用式图片被正则误判。自动补全不改写原稿。

标题统一按正文 H1、`frontmatter.title`、去日期文件名的顺序解析。`completePostMetadata` 补缺省值，`toPostListItem` 输出列表、文章页、系列、搜索与 SEO 使用的标题，后台列表和预览使用同一优先级。Markdown 插件移除正文 H1，避免页头重复；不再用渲染插件的标题覆盖归一化结果。修改 Markdown 规则时递增 `postLoader` 渲染版本，让 CI 的内容缓存失效。

站内导航使用普通静态链接，每次跨页面请求一个 HTML 文档，没有客户端路由器或跳转前的数据接口。目录页面入口统一以 `/` 结尾，避免 GitHub Pages 经 Cloudflare 返回额外的 301。资源图片懒加载、React hydration 和第三方评论不属于 HTML 构建过程；排查加载速度时分别记录 TTFB、首次内容绘制、脚本就绪和图片请求完成，不能把 `load` 或网络空闲等同于页面出现。测量与修复边界见 [2026-11-08 排查](title-navigation-audit-2026-11-08.md)。

共享 Layout 的 `.site-shell` 使用 220ms 原位透明度入场，不拦截链接、不等待脚本，也不改变横向位置或滚动容器；减少动态时立即显示，无脚本仍可阅读。文章、About、Blog、Gallery、Library 与系列页的 H1 共用 `--type-page-title-size`／`--type-page-title-line`，以原文章的最大40px、1.2行高为基准；首页身份 Hero 保留独立排版角色。颜色、字体家族、正文 measure 与目录局部动效继续由原组件负责。

当前静态站点、本地编辑服务和离线素材命令的分工继续保留。2026-10-11 的问题、验证和后续拆分建议见 [项目排查](project-audit-2026-10-11.md)。

`scripts/rehype-cdn-images.mjs` 从已有 CDN 清单为文章外部图片补充尺寸，避免加载时推开正文；不下载或生成图片。全站滚轮与触摸滚动交由浏览器处理，不再加载 Lenis。`scrollRuntime.ts` 只管理显式定点导航与可嵌套的页面滚动锁，减少动态时立即定位。星空绘制上限为 30fps，滚动时暂停、停止后恢复；详情见 [滚动优化记录](scroll-performance-2026-10-02.md)。

文章目录的选中状态与局部跟随由 `articleTocRuntime.ts` 管理：打开时立即展示当前章节，阅读跟随使用原生平滑滚动。点击靠近上下边缘的条目时，即使条目已经可见，也将其平滑移入舒适区，为后续条目留出空间；舒适区内的点击项保持位置。选中章节保持到正文停止滚动，正文滚轮／触摸／滚动键可打断导航；查看目录、键盘聚焦或手动滚动期间暂停自动跟随。不要把高亮变化重新当作强制瞬移条件，也不要用固定的导航动画时长推测滚动结束。

`ArticleTocBranch.astro` 只通过文字颜色与适度字重表达选中状态，不使用块状底色或选中竖线，保留键盘焦点框。`ArticleAside.astro` 点击按钮后在原位淡入／淡出，不做横向进出；桌面目录固定在正文右侧留白内。原生 `details` 的 `::details-content` 使用离散过渡，使收起动画绘制完再隐藏；不支持该特性的浏览器仍可原生展开、收起。减少动态时移除侧栏和选中态过渡，正文立即定位。实现依据见 [MDN：content-visibility 过渡](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility#animating_and_transitioning_content-visibility)，回归入口为 `tests/browser/article-toc.spec.ts`。

Category 与 Series 共用 `BlogIndexControl.scss` 的字体、行高、内边距和最小高度。不要再次给某一侧加 `top` 或负 margin 修补基线。

`scripts/web-fonts.mjs` 在 Astro 配置阶段自动生成文楷、Cinzel、MonteCarlo 的 WOFF2 子集，供 `fonts.scss` 引入。文楷收集首页组件与首页配置中的字符，另外两款收集全站文本源码，并补足 ASCII／转义字符；少量源码中的额外字符作为安全余量。开发服务器监听文案变动并更新子集。完整原字体始终保留在 `src/assets/fonts`，生成物仅缓存于 `.astro/web-fonts`，不提交、不写入原字体；字符、源字体或依赖变化会使缓存失效。生成方法、许可证与复现记录见 [字体维护](title-navigation-audit-2026-11-08.md#字体维护)。

## 资源实现

公开画廊入口为 `/gallery/`，底层 collections 和 R2 图片沿用原有结构。`/resources/` 现在为 Resources 文献索引，旧画廊的已知筛选参数与 `#works` 链接仍转到画廊。静态文献目录、与 Blog 共用的阅读样式及内容导入流程见 [Resources 维护](resource-archives.md)。

电子书使用 `ebookSchema.ts` 与JSON自定义Loader。`src/content/ebooks/catalog/<大类>.json` 按中图细类分 `booklists`，固定ID与目录／标题解耦；`imported/` 已完成本地迁移。草稿不发布。受保护完整书目保存在忽略于Git的 `.library-private/`，公开源码只留无标题、作者、封面和下载链接的占位。每页24项，分类、Booklist和分页有静态入口；搜索索引按需加载，登录后的受保护目录从网关获取。

`EbookCard.astro` 使用四／三／二／一列响应布局、固定两行标题与作者及独立格式行。详情和在线阅览分别按需载入数据与EPUB阅读器，公开索引不携带正文。`workers/library-gateway/` 通过R2绑定流式返回获准文件，保护GET／HEAD／Range与封面；未知对象返回404，R2公开域与r2.dev直连关闭。域名保持 `library-files.telysta.com`，现有对象键不随分类修改。

`workers/console/` 独立提供邮箱验证码、D1 Session、四级权限、私人上传、云端草稿和分类型备份；网关通过Service Binding验证会话。首页头像是唯一公开账户入口。D1保存云端编辑工作区，Git仍是静态发布输入；后台保存不会自动发布。原始书籍位于独立R2桶 `telysta-library`，图片位于素材桶，构建不扫描远端桶。新书上传、Git发布与Worker名单更新分开核验，参见[书室维护](ebooks.md)、[线上管理](console.md)与[Cloudflare构建](cloudflare-builds.md)。

`resourceItems.ts` 在构建时读取内容与 CDN 清单，仅向 React island 发送图片、标题、类型及下载数据。Credits、许可证和作者正文仍保存在源稿中，不为了简化 UI 删除原始信息，也不再发送旧详情面板所需的冗余数据。

`ResourceExplorer` 输出可直接访问的图片链接，CSS 根据比例排等高行。点击后按需载入 `resourceLightbox.ts`；下载选择独立在 `resourceDownloadPicker.ts`，图片/下载转换与发布政策保持为纯函数。旧 `ResourceDetailOverlay` 和分裂下载按钮已移除，Git 历史可恢复，不并存两套详情状态。

图片上的标题和操作条使用 PhotoSwipe 尺寸计算，不在每次指针移动时测量 DOM。轻微 hover 只变换图片，不更改布局；闲置定时器复用。看图期间锁定页面滚动、暂停被遮挡的星空，关闭时恢复监听、滚动和焦点。

## 数据保留与清理规则

资源列表 cover 的离线生成由 `scripts/prepare-resource-covers.ts` 负责，复用公开资源筛选规则。`scripts/lib/cdn-covers.mjs` 负责独立索引合并与来源指纹校验；`src/generated/cdn-covers.json` 和主清单提交 Git，图片只上传 R2 `covers/`。`.tmp/cdn-covers` 为可重新生成的准备区，不参与 Astro build，也不作为网站公开目录。

- R2 分发原图与 WebP、Character 图片和头像；不再上传 PSD／AI，远端 PSD 已清理。仅一个历史 AI 对象保留，详见 CDN 维护记录。仓库保存必要图标、字体、风琴视觉及文章图片，不复制整套原图。
- `characters` 资源草稿未在资源页展示，不等于无用；文章、原稿、许可证与其他手写内容不可因零引用直接删除。
- `.agents/skills` 是项目规范。作者有意删除的 `AGENTS.md` 不重建。
- `dist/`、`.astro/`、`node_modules/` 为可重建产物；构建和测试会使用，不需每次提交前清空。
- `.tmp/cdn-image-manifest.json` 是当前增量缓存；`.tmp/jianpu-ly` 与 `.tmp/lilypond-2.24.4` 是本地乐谱工具，不整目录删除 `.tmp`。
- `.tmp/browser-results` 存测试截图和失败 trace，不提交。浏览器 profile 可能含会话数据，不当作普通截图缓存删除。
- 删除前核对绝对路径、文件内容和引用，避免递归操作越界或碰到 OneDrive 链接。能恢复的旧文档放 `docs/archive`，而非直接丢弃。

2026-09-05 的临时产物清理失败属于历史记录，不用于判断当前权限。2026-10-02 新归档 11 份已完成的九月阶段记录，修复文档引用并建立月度索引；当前使用规范留在 docs 根目录。未清理素材、工具缓存或 R2。
