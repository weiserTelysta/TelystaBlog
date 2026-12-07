# 文档导航

日常操作从下面进入现行指南。更新于 2026-12-08。[回到项目首页](../README.md)

| 状态 | 权威入口 |
| --- | --- |
| Current | [运行架构](architecture.md)、[设计规范](../DESIGN.md)、下方开发与维护指南 |
| Reference | [ADR](decisions/001-unified-frontend.md)、[资源所有权](asset-ownership.md)、[可复查的工程证据](engineering/README.md) |
| Historical | [旧平台规划](archive/2026-11/platform-roadmap-2026-11-16.md)、[书库与讨论发布记录](archive/2026-11/library-and-discussions-2026-11-22.md)、[旧暗色视觉规范](archive/2026-12/design-before-console-modernization.md)和[阶段日志](stage-log.md) |
| Obsolete | 已失效的旧组件指引已替换。旧文档有实施或验收记录时归入 Historical，本批没有删除历史证据。 |

## 常用入口

| 要做什么 | 操作与指南 |
| --- | --- |
| 打开管理后台 | `npm run admin` → http://127.0.0.1:4323/；[完整使用说明](local-admin.md) |
| 打开网站预览 | 另开终端 `npm run dev`；[环境与排错](maintenance.md) |
| 写文章与插入图片 | [文章写作](article-authoring.md) |
| 文章编号、改名与旧网址 | [WEISER 永久链接](post-permalinks-2026-11-03.md) |
| 引用另一篇文章 | [WikiLink](wikilinks-2026-09-21.md) |
| 修改首页、问候语和配置 | [配置文件地图](../src/config/README.md) |
| 编辑 About | [About 文案](../src/editorial/data/siteContent.ts) |
| 收藏与维护网络文献 | [Resources 档案与换机交接](resource-archives.md) |
| 新增画廊作品 | [Gallery 维护](resources.md) · [完整字段](resource-content-guide.md) |
| 添加电子书与 R2 文件 | [书室维护](ebooks.md) · [原始书库、作者补全与校验](library.md) |
| Agent 为新书入库 | [入库 Skill](../.agents/skills/telysta-library-ingest/SKILL.md)：R2、Git、中图法、Booklists与敏感资料处理 |
| 上传 R2、转 WebP、更新封面 | [CDN 操作流程](cdn-assets.md) |
| 字体子集与完整原字体 | [字体维护](title-navigation-audit-2026-11-08.md#字体维护) |
| 页面精修、统一字号与交互 | [设计规范](../DESIGN.md) · [风格 Skill](../.agents/skills/telysta-design-guardian/SKILL.md)；Impeccable 与界面审查遵循现有风格 |
| 检查与部署 | [维护指南](maintenance.md) · [部署指南](deployment.md) |
| 在 Gemini、Antigravity 或 Codex 间接手项目 | [跨代理任务交接 Skill](../.agents/skills/agent-handoff/SKILL.md) |
| 线上账户、Session、角色与备份 | [线上管理](console.md) |
| Cloudflare构建与搜索收录 | [原生构建](cloudflare-builds.md) · [搜索发现](search-discovery.md) |
| 基础设施、缓存及访问统计 | [2026-11-30 审计](infrastructure-audit-2026-11-30.md) · [持续观测](infrastructure-observability.md) |
| 查功能和工程结构 | [运行架构](architecture.md) · [ADR-001](decisions/001-unified-frontend.md) · [历史迁移和验收](archive/2026-12/unified-frontend/unified-frontend-refactor.md) · [工程治理与回归门禁](engineering/README.md) |
| 查全仓库重构记录与证据 | [组件质量与 Console](engineering/component-quality.md) · [仓库治理](engineering/repository-quality.md) · [源码清理](engineering/source-tree-cleanup.md) |

## 当前状态与待办

- [当前状态](current-status.md)：近期完成与尚未实现的能力。
- [Gallery／Ebooks 改造说明](archive/2026-11/gallery-ebooks-proposal-2026-11-13.md)：分区、四列图文书目、R2 方案与迁移记录。
- [2026-11-08 标题与跳转排查](title-navigation-audit-2026-11-08.md)：标题优先级修复、导航重定向与线上加载分阶段测量。
- [2026-10-11 项目排查](archive/2026-10/project-audit-2026-10-11.md)：架构评估、已修复问题、验证范围与后续建议。
- 后台现有功能、保存和图片处理统一以 [本地后台](local-admin.md) 为准；[后台阶段计划](archive/2026-09/admin-ux-plan-2026-09-15.md) 保留执行过程与剩余计划，不作为启动指南。
- [云端后台研判](archive/2026-09/local-admin-assessment-2026-09-13.md)：历史方案；现行认证、上传与发布边界以[线上管理](console.md)为准。
- [多语言 Markdown 研判](archive/2026-09/multilingual-markdown-assessment-2026-09-21.md)：方案研究，尚未实施正文语言切换。

## 变更记录

现行规范与阶段记录各有入口。[Design Lab 实验、方案与验收档案](archive/2026-12/design-lab/README.md) 保留全部原有阶段资料。

- [阶段日志](stage-log.md)：按日期检索全部变更。
- [Mirelle 全量迁移](mirelle-rename-2026-10-04.md)：名称、网址、ID 与 R2。
- [导航两列与系列中文标题](archive/2026-10/home-series-language-2026-10-03.md)。
- [SEO、Markdown About 与星空恢复](archive/2026-10/seo-about-2026-10-02.md)。
- [原生滚动与目录整理](scroll-performance-2026-10-02.md)。
- [九月档案](archive/2026-09/README.md)：旧阶段方案和验收，保留历史，不当作当前规范。

维护文档时优先更新对应操作指南；计划、排错过程与数字记录留在阶段日志，不再为同一操作创建多个入口。

运行 `npm run docs:check -- --strict-archive` 检查相对链接及 Markdown 标题锚点。公开文章和站点链接由内容与静态产物检查覆盖。
