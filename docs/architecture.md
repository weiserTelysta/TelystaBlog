# Telysta 运行架构

根 Astro 是唯一正式前端，使用一次编译生成 `dist`。`src/pages` 持有全部正式路由和静态 API。`design-lab` 是独立实验预览，使用独立样稿、书本与档案数据，复用根应用的展示组件和已发布品牌图形，输出到 `.tmp/design-lab-dist`。架构依据 [ADR-001](decisions/001-unified-frontend.md)，实施和回退记录见 [统一前端迁移](archive/2026-12/unified-frontend/unified-frontend-refactor.md)。

```mermaid
flowchart LR
    Content["Git 内容与静态登记"] --> Astro["根 Astro · 唯一正式编译"]
    Astro --> Dist["dist · 正式页面、索引与静态 API"]
    View["展示组件、语义样式与品牌图形"] --> Astro
    View --> Lab["Design Lab · 独立实验预览"]
    Fixtures["Lab 样稿、书目与卷册"] --> Lab
    Contracts["共享数据契约"] --> Astro
    Contracts --> Console["Console Worker · 身份、草稿、讨论"]
    View --> Brand["权威品牌资产与浏览器设计变量"]
    Brand --> Workbench["Console 独立浏览器包"]
    Workbench --> Console
    Browser["浏览器"] --> Dist
    Browser --> Console
    Browser --> Gateway["Library Gateway Worker"]
    Gateway -- "会话 RPC" --> Console
    Console --> D1[("D1")]
    Gateway --> R2[("R2 + 下载额度")]
```

## 路由与职责

| 路由或来源 | 职责 |
| --- | --- |
| `/`、`/about/`、`/essays/`、`/gallery/`、`/series/`、`/library/`、`/resources/` | 根路由调用 `src/editorial/screens` 下的正式视图。外壳、主题和控件位于 `src/editorial`，实验预览复用展示组件，入口传入独立数据 |
| `/blog/WEISER…/` | Astro 内容管线渲染正文、目录、数学、简谱及链接，使用 EditorialLayout。原有旧地址重定向和 Giscus `commentId` 保留 |
| `/blog/`、`/blog/category/…` | 兼容博客索引和分类功能，保留原公开数据和界面 |
| `/library/invited/` | 正式书室的受邀目录，使用既有书库网关会话和受保护书目。页面不进入 sitemap，静态产物只提供登录提示与空壳 |
| `/ebooks/…` 与 `/ebooks/read/` | 公开和受邀书目、旧分类、分页及 EPUB/MOBI/AZW3/PDF 阅读器继续保留。`/library/` 是新版公开检索入口 |
| `/resources/<档案>/`、`/resources/<档案>/<卷>/` | 根路由提供档案索引与卷阅读。卷的外部 JSON 使用固定 revision 与 SHA-256，原件与图版保持已有地址 |
| `/rss.xml`、`/sitemap.xml`、`/robots.txt`、搜索索引和 `/api/*.json` | 根应用从现行路由和内容政策生成，公开书目接口继续只返回公开条目 |
| `/console/`、`/telysta-console/`、书库文件域 | 独立 Workers 路由。静态预览不挂载线上 Worker |

首页 Updates 由 Astro 在构建时读取 `data/site-display.json`。站主在 Console 的「首页消息与导航」排列手动消息，可选择用文章、书室入库、画廊和资源动态补齐到五条。公开的 `/api/site-bulletin.json` 只提供自动候选，首页无需在浏览器再次请求。主导航使用同一个文件，栏目地址由 `shared/contracts/siteDisplay.ts` 固定。导语仍取自 `src/editorial/data/siteContent.ts`。

## 源码分区

- `src/pages` 负责 URL 和正式数据装配。`src/editorial/screens` 和 `src/editorial/layouts` 负责当前产品视图。`src/editorial/data/loaders` 读取正式内容索引，仅生成展示摘要与关系。正文由 Astro Markdown 管线渲染。导航、背景与回顶脚本在 `src/editorial/scripts`，书室与看图器在 `src/editorial/features`。
- `src/components`、`src/layouts`、`src/lib` 和 `src/styles` 继续提供正式文章、兼容博客、基础书籍及档案阅读功能。兼容页面有独立路由，可与栏目共用纯数据而保持各自排版。[源码分类与迁移清单](engineering/source-tree-cleanup.md)记录各条保留路径的真实消费者。
- `src/content` 是文章、Gallery 元数据、书目与简谱的源。`src/config/content` 和 `src/config/library.ts` 保留稳定的登记文件位置，供 Astro、作者工具和 Console 编辑契约使用。`src/generated` 维护交付清单和生成简谱。
- `shared/contracts` 容纳前端、运维工具和 Worker 都需要的纯数据规则。`shared/browser` 保存共用视觉变量、历史星空运行时和模态焦点隔离，只供浏览器构建。Console 打包选用共享暖色变量和公开品牌图形。Worker 服务端不依赖 Astro 视图或浏览器模块。
- `scripts` 管理构建、索引、离线素材、专用本地预览和编辑后台。内容维护脚本不会进入浏览器包。实验路由、控制面板、样稿、书目和归档排版在 `design-lab`。正式和实验字体使用独立输出，Lab 构建无需正式内容数据。生产的展示层只解析根布局。Lab 将共享栏目接入自己的 `LabLayout.astro`，通过具名插槽加入实验控制面板。
- `workers/console` 负责账户、草稿和发布授权。`workers/library-gateway` 独立处理访问控制、下载额度与 R2 传输。`workers/publisher` 通过内部服务绑定执行已授权的文章发布，并核对 Git 和生产部署。Git 是正式文章源码，D1 保存草稿、历史和发布记录。D1 与 R2 二进制继续独立备份和授权。

## 固定契约

| 契约 | 现行说明 |
| --- | --- |
| UUID、历史跳转、Giscus、WikiLink | [文章发布规则](post-permalinks-2026-11-03.md)、[写作](article-authoring.md) |
| Gallery 公开范围、资源地址和下载 | [Gallery](resources.md)、[CDN](cdn-assets.md) |
| 档案固定版本与卷路径 | [文献档案](resource-archives.md) |
| 目录、受保护书籍、访问和阅读器 | [Library](library.md)、[阅读器](ebooks.md) |
| Console 草稿、账号、备份与上传 | [线上管理](console.md)、[本地后台](local-admin.md) |
| 发布与运维 | [部署](deployment.md)、[资源登记](asset-ownership.md) |

工程门禁、剩余缺口和批次回退点见 [工程治理](engineering/README.md)。
