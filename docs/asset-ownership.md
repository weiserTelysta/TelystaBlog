# Telysta 资源与生成文件登记

| 位置 | 所有权和生成方式 | 保留规则 |
| --- | --- | --- |
| `src/assets/fonts`、`public/fonts` | 原字体、LongCang 专用子集及 OFL 许可。`scripts/web-fonts.mjs` 使用站点文本生成 `.astro/*web-fonts` 中的 WOFF2 | 原字体及许可证保持配对；缓存可重建 |
| `public/brand`、`public/patterns` | 根应用的正式品牌和纹样。Design Lab 通过 `scripts/lab-public-assets.mjs` 引用同源文件。Console 独立打包时复制同一品牌侧影、站点图标与 MonteCarlo 字标子集。图形和字标组合由 `shared/browser/brand-lockup.css` 维护 | 保留已发布 URL、原比例与出处 |
| `public/featured`、`public/favicons` | Design Lab 样板媒体与正式站点的 OC 标签图，头像资产配置维护在 `src/config/pages/homeProfiles.ts` | 有外链或浏览器缓存风险，按 URL 保留，删除需单独访问核查 |
| 根 favicon、`public/apple-touch-icon.png` | 由 `scripts/prepare-favicons.ts` 从 `telysta` 头像配置生成。公开站使用它作为默认图标和 Apple 主屏幕图标，Console 独立打包时复制 192px 版本 | 保留约定的文件名与图标尺寸 |
| `src/assets/images` | 站点立绘、档案封面、角色图、纹样小装饰和历史变体。`series` 封面也由 Console 浏览器资产编译复制，索引允许动态命名 | 名称未直接出现在源码时仍需检查目录复制、动态引用及生成源 |
| `src/content/scores`、`src/generated/scores` | 简谱原始输入与 SVG／JSON 派生，使用 `score:render`、`score:check` | 成对维护，保留输入及生成指纹 |
| `src/generated/cdn-assets.json`、`src/generated/cdn-covers.json`、`data/blog-assets` | R2 媒体和派生图的提交登记，见 [CDN 流程](cdn-assets.md) | 目录与来源都需核对。删除远端对象另行审批 |
| `src/editorial/data/media-dimensions.json` | 书封与档案图版尺寸索引，用于固定媒体占位 | 对照源图生成，不把显示尺寸改成实际图幅数据 |
| `src/content/ebooks/catalog`、`data/library` | 公开目录、受保护占位、修订和历史导入报告；完整私有目录与原文件在授权存储 | 不将受保护书目的完整数据纳入 Git |
| `dist`、`.tmp`、`.astro`、各 Worker `.assets` | 构建和测试派生 | 由各自工具重建，记录复验命令，避免提交 |

`public/brand/telysta-wordmark.woff2` 由 `src/assets/fonts/MonteCarlo-Regular.ttf` 使用 `subset-font` 提取 `Telysta` 字样生成。Console 资源包含 `public/fonts/OFL-MonteCarlo.txt`。

Gallery 图片字段见 [媒体条目](resource-content-guide.md)。档案版本、原件和许可见 [文献档案](resource-archives.md)。

`node scripts/inventory-assets.mjs` 输出 Git 跟踪目录的字节大小和 SHA-256。92 项登记文件在本轮未发现字节完全相同的副本。这个检查不判断画面相似程度或外部链接。R2、私有书库、本地缓存与历史生产地址按上表独立管理。
