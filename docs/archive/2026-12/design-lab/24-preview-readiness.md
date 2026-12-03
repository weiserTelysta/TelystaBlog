# Design Lab 预览验收与迁移计划

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

2026-12-02。Prologue、Essays、Series、Gallery、Library、Resources 和 About 已形成可操作的前端预览。先在现有 Cloudflare Pages 项目中验收分支版本。正式站迁移以旧站功能和永久链接为验收基线。

## 仓库和构建边界

| 位置 | 职责 |
| --- | --- |
| `src/pages/`、`src/components/`、`src/layouts/` | 正式站路由和界面。GitHub Pages 继续作为回退来源。 |
| `src/content/`、`src/config/`、`src/generated/` | 文章、书目、资源、配置和发布清单的共同来源。只在原位置维护。 |
| `design-lab/` | 新前端路由、界面、试验素材和回归测试。发布预览前使用独立类型检查。 |
| `workers/console/`、`workers/library-gateway/` | 独立账户和书库网关。前端预览复用公开服务。 |
| `.tmp/`、`.astro/`、`dist/`、`node_modules/` | 预览、截图、缓存及构建产物。Git 已忽略。历史截图保留给视觉对照。 |

这台 Mac 上 `code/telystablog` 和 `Code/TelystaBlog` 指向同一份 checkout。 `code/Obsidian` 与网站发布无依赖关系。审计时本地 `main` 有六个已提交但尚未推送的旧站精修提交，应单独核对和发布。

## 预览问题与处理

- 《元素法典》原型原先从被 Git 忽略的本地目录读取转录。现在使用与正式站相同的固定版本和校验规则。
- 文章复用现有编号、别名与元数据。书目复用现有目录解析与字段校验，静态接口只发出公开书目条目。预览域的 EPUB、MOBI 与 AZW3 提供下载及正式书室入口。
- 修复灯箱和媒体数据类型，使用字体子集切掉约 13 MiB 的整份文楷下载。预览移除了无实际目的地的菜单项，并接回现有 Console 和 RSS。
- `npm run lab:check` 检查新前端，`npm run lab -- --build` 默认写入 `.tmp/design-lab-dist/`。Cloudflare 的 `redesign/design-lab` 分支通过同一项目预览，经现有检查后把新前端输出到 Cloudflare 配置使用的 `dist/`。

## 生产迁移顺序

1. **统一渲染层。** 先抽出新阅读布局，复用正式站 Astro Markdown、数学、简谱、WikiLink、文章配图和目录运行时。以现有文章样本逐页对照正文和锚点。
2. **接回现有业务。** 用正式站的公开／受邀书目、授权校验和读器会话替换书室原型数据流。接回点赞、评论与划线引用。Forum、Links 及动态公告由对应功能交付后再进入导航。
3. **逐路由迁移。** 原有 `/blog/WEISER…/`、分类、系列、`/ebooks/` 和档案链接必须继续可用。若上线新路径，先验证旧址映射、canonical、sitemap、RSS、分享卡片与 404，再依栏目替换布局。
4. **发布与收束。** 对 Cloudflare 预览提交核对移动端、真实 Safari、账户回跳和生产来源下的读器，使用相同提交在预览复测。发布后核对 Cloudflare 正式站与 GitHub Pages 回退结果，再移出已经替换的重复组件和测试原型。
