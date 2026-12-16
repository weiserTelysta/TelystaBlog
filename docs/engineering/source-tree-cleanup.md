# 正式源码与历史代码清理

2026-12-16 更新：历史 `design-lab/`、旧暗色星空壳（`Layout.astro`、`StarfieldBackground`、`shared/browser/starfield/`）、React 与 `CategoryAccordion.tsx`、`src/components/blog/` 及失效历史浏览器用例已全部退役，所有前台页面统一收口至 `EditorialLayout`（阅读器页使用轻量 `ReaderLayout.astro`）。下文保留 2026-12-04 首批清理的原始台账以供查证。

2026-12-04 · 首批工作基线 `59af386`。正式入口由根 `npm run dev` 启动，启动信息显示实际目录、分支和提交。

## 源码职责

| 分类 | 当前边界 |
| --- | --- |
| Current Production | `src/pages` 装配正式路由。`src/editorial` 是主栏目及其交互。`src/components` 和 `src/lib` 还服务正式文章、档案和受保护阅读。`src/config`、`src/content`、`src/generated` 提供正式数据和构建输入。 |
| Compatibility | `/blog/`、`/blog/category/…` 已复用 `Essays.astro`，`/ebooks/` 书架已迁入 `EditorialLayout`，`/ebooks/read/` 使用轻量 `ReaderLayout.astro`；保留原有 URL 与 SEO 契约。本地后台预览纹理迁至 `scripts/admin/ui/foil.css`。 |
| Retired (2026-12-16) | `design-lab/`、旧版 `Layout.astro`、星空运行时、React / `motion` 依赖、`src/components/blog/`、无引用历史样式与静态资源，以及 9 组失效旧壳浏览器用例。 |
| Archived | [统一前端历史档案](../archive/2026-12/unified-frontend/README.md)保存迁移清单与两个历史图库测试文件。其他历史记录沿用 `docs/archive/<年月>/`。 |
| Removed | 退役 React 图库及其专用数据层、未消费的旧钩子和助手、实验布局空组件、废弃的媒体样式。源码原状由 Git 历史保留。 |

## 文件处理清单

| 原位置 | 消费者与处理依据 | 新位置及生产验收 |
| --- | --- | --- |
| `src/components/resources/ResourceExplorer.tsx` | 仅旧图库测试调用，正式 Resources 已是档案索引 | 删除。无脚本缩略图和筛选在正式 `/gallery/` 测试 |
| `src/components/resources/ResourceCard.tsx` | 仅旧 Explorer 使用，和现行 `ResourceCard.astro` 没有调用关系 | 删除。现行档案卡片保留 |
| `src/components/resources/resourceLightbox.ts` | 仅旧 Explorer 动态加载、旧 DOM 测试直接加载 | 删除。正式 `src/editorial/features/lightbox/gallery.ts` 承接真实与七张组图、键盘、滚动锁和焦点恢复 |
| `src/components/resources/resourceDownloadPicker.ts` | 仅旧看图器使用 | 删除。现行 Gallery 逐张下载，按图验证地址与格式。旧子弹窗交互随旧界面归档 |
| `src/components/resources/ResourceLightbox.scss` | 仅旧看图器动态加载 | 删除。正式查看器继续使用主站自己的样式 |
| `src/lib/resources/resourceItems.ts` | 仅供上述组件和旧测试，不在路由、脚本或集合加载配置中 | 删除。正式 Gallery 使用 `src/editorial/data/loaders/gallery.ts`；保留独立缩略图、尺寸、归组和可公开下载格式 |
| `src/lib/resources/resourceLightboxData.ts` | 仅旧查看器与旧测试 | 删除。真实组图由正式 payload 供给浏览器，七张夹具走同一个客户端入口 |
| `src/hooks/useDialogFocusTrap.ts`、`src/hooks/usePageScrollLock.ts` | 无直接或动态调用；现行弹窗各有 Web API 或共享生命周期管理 | 删除，现行焦点和滚动锁由生产浏览器套件验收 |
| `src/lib/firstStarAge.ts`、`HOME_FIRST_STAR_DATE` | 年夜计数只属于已移除的暗色首页，导出的计数及格式助手无消费者 | 删除。当前首页使用正式文章、公告和书室投影 |
| `src/lib/homeProfile.ts` | 随机访问者身份客户端已退役；头像登记仍被作者工具读取 | 删除运行助手，保留作者工具配置及已有公共图标 |
| `src/lib/resourceTypeUtils.ts` | 无调用；内容 schema 和编辑器直接读取 `resourceTypes.ts` | 删除助手，保留 schema 与编辑器用类型登记 |
| `src/editorial/preview/PreviewHead.astro`、`PreviewControls.astro` | 正式构建引用空组件，Lab 替换整个模块目录 | 删除正式空文件。`design-lab/src/components/LabLayout.astro` 经具名插槽装配 Lab 的实组件 |
| `src/editorial/components/media/ArticleImage.astro`、`CodexPlate.astro` | 分别仅被 Lab 的 `/system` 和实验卷册使用 | 移至 `design-lab/src/components/media/`；相应样式移至 `design-lab/src/styles/media.css`。正式卷册使用 `ArchiveReader` |
| `src/editorial/data/directions.ts` 中的配色、Logo 方案和动效样例说明 | 仅 Lab 控件、`/system` 与 `/patterns` 使用 | 迁入 `design-lab/src/data/designSpecimens.ts`，Lab 自己识别当前实验路由。正式导航只登记已提供的栏目，与 Lab 共用栏目链接；停留在草案的栏目仅出现在 Lab 排版样本 |
| `src/editorial/styles/media.css` 中 `.t-media--resource-cover` 规则 | 无 HTML、脚本和内容注入消费者 | 删除无效样式。真实书封继续使用 `.t-media--book-cover` |
| `tests/browser/resources.spec.ts`、`resources-september-update.spec.ts` | 绑定旧 `/resources/` 图片 DOM；不属于现行兼容门禁 | 原样归档至 `docs/archive/2026-12/unified-frontend/legacy-gallery-tests/`。有效行为转由正式 Gallery 测试，历史装饰与子弹窗断言保留作迁移证据 |
| `docs/unified-frontend-refactor.md`、`docs/unified-frontend-files.md` | 实施历史和公开过程证据 | 移至 `docs/archive/2026-12/unified-frontend/`，更新现行入口与相对链接 |

## 目录变化

```text
清理前                              清理后
src/components/resources/            删除，正式 Gallery 和 Resources 路由各自装配
src/hooks/                           删除，两枚旧 React hook 均无消费方
src/editorial/preview/               删除，Lab 布局和控件由 design-lab/src/components 持有
src/editorial/components/media/      保留正式媒体组件；两枚实验图版组件迁出
src/editorial/styles/media.css       保留正式媒体规则；实验规则迁入 design-lab/src/styles
tests/browser/resources*.spec.ts     两份旧图库验收移入 docs/archive
docs/unified-frontend-*.md           移入 docs/archive/2026-12/unified-frontend
```

## 数据、构建与保留项

- 检查模块的静态导入、样式引用、Astro 路由、浏览器数据属性、构建和脚本入口。组件图列出 76 项及其调用方，静态扫描未发现循环。动态行为仍以构建和浏览器验收为准。[组件登记](component-register.md)
- `data/library/ingest-*.json` 由公告加载器按目录读取，也记录入库证据；不能按单文件没有 import 判断。CLC 映射和展示覆写参与校验与目录生成。`src/generated/cdn-assets.json`、封面登记和简谱文件由正式内容、图版和构建消费。原始书目、文章、插画及已发布 URL 继续保留。[资源所有权](../asset-ownership.md)
- 资产清单核对了 `public`、`src/assets`、`src/generated`、`data` 和 Lab 本地素材中的 92 个受控文件，未发现字节级重复。旧 favicon 仍有作者工具及既有公共 URL。无法证明没有外部引用的图像与字体暂保留。现行字体通过正式与 Lab 两个独立子集入口生成。
- 历史首页配置仍由本地作者工具、Console 的配置定义和 favicon 工具消费。现有编辑接口需要单独制定退役计划，尤其是已保存的旧配置草稿。其保留原因与正式首页行为不同。
- 只有根 `astro.config.mjs` 写入生产 `dist`。`build-site.mjs` 保留正式构建和实验场景拒绝逻辑；`archive:dev` 服务文献档案工作流，`lab` 仅服务实验。无需第二个正式构建入口。隔离测试分别剔除 Lab、正式内容及归档目录，再验证双向构建边界。
- 旧浏览器逐项台账仍以原测试位置记录，供查历史 Git。这一批没有用删掉断言来替代现有正式门禁。历史星空、指针隐藏和下载弹层断言针对已经退役的界面。

## 验收记录

| 检查 | 结果 |
| --- | --- |
| 干净安装与正式构建 | 从 `f365a6c` 导出源码，根、Console 和 Library Gateway 均执行 `npm ci`。`npm run check:all` 通过，主仓 169 项，Console 43 项，Gateway 11 项 |
| 正式浏览器 | Chromium 与 WebKit 共 54 项通过，包括真实组图、七张组图、逐张下载、无脚本预览、移动导航和历史阅读入口 |
| 实验边界 | 去掉 Design Lab 后正式构建通过；去掉正式内容、派生数据和数据目录后 Lab 构建通过，两个构建都省略 `docs/archive`。Lab 的 2 条和 24 条资源场景通过双引擎验收 |
| 生产产物 | 对比 `59af386` 确认 1,612 个 HTML 路由及元数据、1,421 条 sitemap URL 和 39 个稳定文件一致。静态引用检查通过，图片未变化。布局 CSS 和 Gallery 脚本重新编译，文楷子集按迁移后的来源生成 |
| 本地性能预算 | 12 次本地采样通过资源字节与布局偏移预算 |

复核命令见[工程门禁](README.md)。产物比较可运行 `node scripts/verify-public-output.mjs dist <基线产物> <报告文件>`，输出路由、稳定文件及静态文件的前后 SHA-256。CSS 和 JS 的实际消费者通过 HTML 与模块引用检查验证。

迁出实验文案后核对了字体字符表。移动端简谱提示的 `↔` 来自 `scripts/remark-score.mjs`。正式字体构建直接读取这个生成器的文案，Lab 字体继续由独立样稿生成。外部档案和目录中的长尾字形仍由现有字体回退处理。
