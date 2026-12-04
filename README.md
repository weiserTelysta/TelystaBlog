# Telysta

[访问网站](https://telysta.com) · Weiser 的个人主页、博客、画廊与电子书架。使用 Astro、React、SCSS、Markdown和书目JSON；Cloudflare Pages构建主站，GitHub Pages保留回退来源，图片与电子书由R2及鉴权Worker分发。

## 启动网站与本地后台

首次使用需要 Node.js 22.23.4 或更新版本，在仓库根目录运行 `npm ci` 安装依赖。

| 要做什么 | 命令 | 打开地址 |
| --- | --- | --- |
| 修改文章、头像、问候语、分类、系列与联系方式 | `npm run admin` | http://127.0.0.1:4323/ |
| 预览及编辑正式网站 | `npm run dev` | http://localhost:4321/（以终端输出为准） |
| 独立运行 Design Lab | `npm run lab` | http://127.0.0.1:4329/（以终端输出为准） |
| 查看正式构建 | `npm run check`，再 `npm run preview` | 以终端输出为准 |

后台和网站预览使用两个终端分别启动，按 Ctrl+C 停止。本地后台地址必须使用 **127.0.0.1**，不要改为 localhost；保存只写本地文件，不会自动 push 或上传 R2。另有独立的[线上账户与管理系统](docs/console.md)，从新版侧栏的 Console 进入。云端草稿不会自动覆盖 Git 发布源码。

**[本地后台完整使用说明](docs/local-admin.md)**：新增文章／身份／系列、图片上传、保存冲突、端口设置和功能限制。

## 按任务查找

| 任务 | 直接入口 |
| --- | --- |
| 用后台编辑网站 | [后台使用说明](docs/local-admin.md) |
| 线上账户、角色、Session与备份 | [线上管理](docs/console.md) |
| 统一字体、页面与交互风格 | [设计规范](DESIGN.md) · [设计守护 Skill](.agents/skills/telysta-design-guardian/SKILL.md) |
| Resources 文献档案与交接 | [资源维护](docs/resource-archives.md) |
| Cloudflare原生构建与搜索收录 | [Cloudflare构建](docs/cloudflare-builds.md) · [搜索发现](docs/search-discovery.md) |
| 手写 Markdown、草稿、日期、系列、图片 | [文章写作](docs/article-authoring.md) |
| 用 `[[Mirelle]]` 等别名关联文章 | [WikiLink](docs/wikilinks-2026-09-21.md) |
| 修改站点文案、Hero、头像、导航与角色卡片 | [配置文件地图](src/config/README.md) |
| 文章短编号、改名与旧网址 | [永久链接说明](docs/post-permalinks-2026-11-03.md) |
| 编辑见我（About） | [About 文案](src/editorial/data/siteContent.ts) |
| 新增 Gallery 作品 | [画廊维护](docs/resources.md) · [字段说明](docs/resource-content-guide.md) |
| 添加电子书、R2 文件与封面 | [书室指南](docs/ebooks.md) · [书库盘点与作者补全](docs/library.md) |
| 让 Agent 处理新书 | [telysta-library-ingest Skill](.agents/skills/telysta-library-ingest/SKILL.md) |
| 转 WebP、上传原图和封面到 R2 | [CDN 操作流程](docs/cdn-assets.md) |
| 测试、排错和代码维护 | [维护指南](docs/maintenance.md) |
| 查看架构评估与问题修复 | [2026-10-11 项目排查](docs/archive/2026-10/project-audit-2026-10-11.md) |
| 提交、推送和核对线上发布 | [部署指南](docs/deployment.md) |
| 查询现有功能与边界 | [工程架构](docs/architecture.md) |
| 查看近期变更、待办与历史 | [当前状态](docs/current-status.md) · [阶段日志](docs/stage-log.md) · [文档索引](docs/README.md) |

## 常用操作

```sh
npm run post:new       # 按提示创建草稿
npm run content:check  # 检查内容和跨文件引用
npm run check          # 类型、单元测试、内容和生产构建
npm run test:browser   # 页面交互／移动布局回归
npm run test:compat    # 现行兼容路径与 Worker 联合浏览器回归，先准备 Worker fixture
npm run test:console   # Console 登录、账户与工作台的 Chromium / WebKit 回归
npm run test:admin     # 本地后台回归
npm run docs:check     # Markdown 相对路径与标题锚点检查
```

公开前检查 draft、图片地址和预览效果。代码推送至 main 后，GitHub Actions 检查通过才会部署；[查看部署结果](https://github.com/weiserTelysta/TelystaBlog/actions/workflows/deploy.yml)。R2 素材须提前上传，Git push 不会代替素材发布。

## 文件放在哪里

| 路径 | 用途 |
| --- | --- |
| src/config/ | 站点、首页、分类、系列、角色与资源配置 |
| src/content/weiser-posts/ | 博客 Markdown |
| src/editorial/data/siteContent.ts | 首页与 About 文案 |
| src/content/resources/ | 资源条目，原图不放这里 |
| src/content/ebooks/catalog/ | 按中图大类分JSON，细类Booklist分组；封面与书籍文件保存在R2 |
| src/content/scores/ | 简谱源文件；改后运行 `npm run score:render -- <id>` |
| src/generated/ | 提交到 Git 的 CDN 清单和生成乐谱 |
| src/assets/、public/ | 本地图标、字体、文章图片和后台上传图片 |
| scripts/admin/ | 本地后台；不随静态站点发布 |
| shared/ | 跨运行环境数据契约和浏览器基础能力 |
| workers/ | Console 和书库网关各自的源码、依赖与测试 |
| design-lab/ | 独立实验入口、离线样稿与资源，输出到单独目录 |
| docs/ | 当前操作指南与开发记录；archive/ 保存历史 |

不要直接编辑 dist/；.tmp/ 是不提交的缓存、日志和临时文件。资源原图与 WebP 由 R2 提供；PSD／AI 源文件保留本地，后续不上传这两种格式。

正式栏目和文章采用暖纸与暗纹。书库兼容页面、档案卷页和独立 Console 保持各自的阅读或操作版式。涉及布局、字体或动效时遵循项目内 [Telysta Design Guardian](.agents/skills/telysta-design-guardian/SKILL.md)，普通 Markdown 编辑不需要重新设计界面。
