# 配置入口

修改文案不需要进入组件。按用途选择文件，保存 UTF-8，保留字符串引号、逗号与必要占位符。

正式栏目和兼容页面的配置入口如下。部分配置可用 `npm run admin` 在本地表单编辑，见[后台使用说明](../../docs/local-admin.md)。

| 想修改什么 | 文件 / 字段 |
| --- | --- |
| 临时隐藏首页人物剪影或公开页面品牌入口 | `siteVisibility.ts` 的 `homepageSilhouettes` / `brandEntry`（应急展示开关，见[紧急修复记录](../../docs/emergency-2026-12-18-home-silhouettes-and-brand.md)） |
| 网站名称、默认简介和分享图 | `site.ts` |
| Prologue 和 About 文案 | [正式页面文案](../editorial/data/siteContent.ts) |
| 正式侧栏和移动导航 | [栏目导航配置](../editorial/data/directions.ts)的 `PRIMARY_NAV` 和 `SECONDARY_NAV` |
| About 社交链接 | `pages/home.ts` 的 `HOME_SOCIAL_LINKS` |
| Blog 标题、搜索提示、系列总索引文案 | `pages/blog.ts`，尤其 `search` / `seriesIndex` |
| 文章日期前缀、目录、系列、复制提示 | `pages/article.ts`；复制状态在 `codeCopy` |
| 正式 Gallery 筛选和查看器文案 | [Gallery 页面](../editorial/screens/Gallery.astro)与[查看器](../editorial/features/lightbox/gallery.ts) |
| 兼容书目、详情和阅读器文案 | `pages/ebooks.ts` |
| 分类、系列名称及归属 | `content/blogCategories.ts` / `content/blogSeries.ts` |
| 非插画 Image 的额外画廊收录 | `content/resourceGallery.ts` 的 `featuredImages` |
| 分类卡片图片与视觉映射 | `visuals/categoryVisuals.ts`（高级维护） |

## 作者工具的历史配置

`pages/home.ts` 的旧首页区块和二维码、`pages/homeGreetings.ts`、`pages/homeProfiles.ts`、`tabGreetings.ts`、`pages/resources.ts` 保留给既有编辑接口、草稿或历史测试。正式 Prologue、Gallery 和标签页已采用上表入口。清理这些编辑项前，需要核查已保存的草稿及作者工具。[源码保留依据](../../docs/engineering/source-tree-cleanup.md)

## 修改提示文案

只修改配置字段的文字；不写 HTML。`{count}`、`{limit}`、`{index}` 是运行时填数的占位符，请保留。按钮的 `ariaLabel` / `label` 同样是给键盘和屏幕阅读器用户看的说明，不能留空。

## 添加系列与分类

只往 `BLOG_SERIES` 或 `BLOG_CATEGORIES` 添加完整对象，ID 列表和 TypeScript 类型自动派生，不再手工修改第二份名单。系列的 `category` 填已有分类 ID。已有分类／系列 ID 涉及归属引用与目录页 URL，改显示标题不等于改 ID。文章永久链接和评论使用独立的固定短编号；改分类不改变文章网址。

博客文章、栏目与系列都将中文和英文资料分开保存：`title` / `description`（以及栏目的 `subtitle`）用于当前中文页面，`titleEn` / `descriptionEn` / `subtitleEn` 保存对应英文。不要在同一个字段里拼接两种语言；新文章脚本也会要求两套标题与摘要。英文资料会参与站内搜索，并为后续独立英文路由保留，但不会在同一个中文 URL 上重复输出第二份 SEO 描述。

文章页、列表、系列、搜索、SEO 与后台预览统一优先使用正文 H1；未写 H1 时使用 frontmatter 的 `title`，再回退到去掉日期的文件名。正文可以用 `# 一级标题` 开头，Markdown 渲染插件会移除它，由文章页头展示统一标题，避免重复。后续章节从 `##` 开始；`npm run content:check` 会拒绝错位或重复的一级标题。

新系列需有公开文章引用才会出现在索引。新分类还需在 `visuals/categoryVisuals.ts` 配置图片与文案映射，类型检查会提醒缺项；不要忽略错误。两份主配置至少保留一项。

## 资源和头像

插画继续通过 `src/content/resources` 添加，不在这里维护全部作品。需要额外显示 Image 类型时，将条目 `image` 的完整 `asset:` 键加入 `featuredImages`。每个键必须唯一对应一个真实、可公开的 Image 资源，`npm run content:check` 会检查重复、缺失和受保护素材。名单不能使草稿、Character、头像、文章配图公开，也不放开 PSD 下载。

本地后台可用「新增头像身份」一次生成 WebP、32/48px favicon 与配置。手工新增或换头像后运行 `npm run assets:favicons -- --cdn` 并检查生成图标，脚本也识别后台创建的 `/media/` 本地头像。`enabled: false` 可停用头像，至少保留一个启用项。公开站的新标签页从启用的头像中抽选一次，标签页内刷新、站内导航和返回时沿用同一头像。默认图标、Apple 主屏幕图标和 Console 图标使用 `telysta` 头像。

## 不属于日常文案入口的内容

- `interactions/`、`pages/article.ts` 的 TOC 行为参数：高级交互调优，需要回归测试。
- `src/styles/`：字体、间距和配色规范，不随文案整理迁移。
- Giscus 仓库/映射、焦点恢复、DOM ID、滚轮防惯性等属于集成或内部实现，暂不包装成普通作者选项。
- 不修改 `src/generated/`、`dist/` 或编译后的 JS 来编辑内容。

## 生效与检查

本地开发通常会更新预览；正式网站仍需构建、提交并部署。修改后运行 `npm run check`，涉及 UI 文案长度或新选项时再运行 `npm run test:browser`。文案配置自身与结构测试不固定条数；测试中的文章样本和截图仍可能需要随内容变化维护。

完整维护规范见 [维护指南](../../docs/maintenance.md)。

文章正式网址为 `/blog/WEISER<12位短UUID>/`，编号保存在 Markdown 的 `uuid` 中。全部分类题签所属名统一为 Weiser，原有角色插画继续作为分类视觉。新建工具自动补号，手建文章用 `npm run post:identify`；完整规则见 [永久链接说明](../../docs/post-permalinks-2026-11-03.md)。
