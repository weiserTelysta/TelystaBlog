# 2026-12-18 紧急修复：暂时隐藏首页人物剪影与公开页面品牌入口

> 状态：已于 2026-12-18 上线并完成线上核对。本次只关闭公开展示，不删除源素材、配置历史或 Git 记录，随时可以按下方步骤恢复。

## 处理范围

- **首页六幕人物剪影（6 份）**：`/` 的序章、手记、画廊、书室、资源、友链每一幕都不再渲染人物剪影，也不展现轮廓光、人物内光、脚底人物倒影或同一精灵表内的小鸟。六幕的穹顶、书墙、星图、花窗、远山、星阵与文字排版保持原样。
- **公开页面左上角 Telysta 标志入口**：`/prologue/` 及所有使用 `EditorialLayout` 的公开页面不再渲染桌面侧栏的品牌链接；侧栏展开或收起两种状态都不显示品牌标。移动端左上角保留无品牌的两线导航按钮，导航抽屉中的品牌链接也一并隐藏，关闭按钮保持右对齐，菜单与键盘导航继续可用。
- **保留、未在本次范围的内容**：首页左上角的 `Telysta` 花体字签名（仍可进入序章）、序章与各栏目正文的角色立绘、浏览器 favicon、Console 管理后台及其他 Worker 的内部品牌标，以及既有的文章、画廊、书室与 R2 资源。

## 实现方式

- 统一开关：[`src/config/siteVisibility.ts`](../src/config/siteVisibility.ts)

  ```ts
  export const SITE_VISIBILITY = {
    homepageSilhouettes: false,
    brandEntry: false,
  } as const;
  ```

- **首页剪影**：`src/pages/index.astro` 把 `homepageSilhouettes` 传给 `renderVespers`；`src/vespers/bundle.mjs` 把开关注入 `stage.js`，关闭时同时移除 `.figure` 的精灵表规则且不再把 `telysta.png` 转成 WebP 内嵌。`scenery.js` 的六幕仍正常绘制，只是不输出 `.cast` 人物及其附属光效；`stage.js` 对缺失的人物元素做了动画与无障碍属性保护。首页单文件由约 366 KB 降至约 214 KB，页面源码不再包含剪影蒙版（`data:image/webp`、`silhouettes.webp` 均为 0）。
- **品牌入口**：`EditorialLayout.astro` 按 `brandEntry` 条件输出侧栏 `.sidebar__brand-link` 与移动抽屉 `.mobile-drawer__brand`；移动端导航按钮和 `<noscript>` 回退使用 `.mobile-nav-glyph` 中性图标。`<html data-brand-entry="hidden">` 便于自动化回归核对；`editorial-shell.css` 补充中性图标与抽屉关闭按钮右对齐样式。
- **保留源素材**：`src/vespers/telysta.png`、`src/vespers/scenery.js`、`public/brand/*`、`src/assets/images/decorations/telysta-first-star-*` 均未删除。

## 恢复展示

1. 把 `src/config/siteVisibility.ts` 中的 `homepageSilhouettes` 与/或 `brandEntry` 改回 `true`。
2. 运行 `npm run check` 与 `node src/vespers/check.mjs dist/index.html`。
3. 提交并推送到 `main`，等待 Cloudflare Pages 生产构建完成；如需同步后台品牌，再按各自 Worker 发布流程处理（本次未改 Worker）。

## 验证

本地验证记录（最终结果见下方「发布记录」）：

- `npm run check`：`astro check && tsc --noEmit` 0 错误 0 警告（2 条既有提示）；171/171 单元测试通过；内容检查通过；生产构建 1584 页；`verify:output` 核对 1617 份 HTML 与 1103 条 sitemap URL 通过。
- `node src/vespers/check.mjs dist/index.html`：Chromium 与 WebKit 各 60 组视口 × 六幕布局；隐藏态额外断言 `.cast/.person/.contour/.rim/.luster/.figure` 为 0、HTML 不含剪影蒙版，并继续覆盖滚轮、星尘轨、章节菜单、配色、动效、12 幕扩展目录与 WebKit 稳定性。另临时把两个开关改回 `true` 重新构建，恢复后的完整人物/品牌版本也通过 Chromium 与 WebKit 各 60 组断言（含剪影呼吸光、悬停与切幕时序），随后恢复为隐藏配置。
- `npm run test:production`：生产静态产物的 Chromium / WebKit 回归 106/106 通过；首页与序章相关断言已更新为「剪影隐藏、品牌入口隐藏、导航仍可用」。
- `npm run docs:check`：525 处仓库相对链接 / 112 份 Markdown 全部有效。
- 手工核对桌面 `/prologue/`、`/resources/` 等页面左上角品牌标消失且导航位置不变；390px 移动端菜单按钮、抽屉导航仍可操作；六幕截图无人物残影。

## 发布记录

- **修复提交**：`78d996ef853472027e0cf7c8ecf71fef8cfb37b1`（分支 `hotfix/2026-12-18-hide-home-silhouettes-and-brand`）；PR [#20](https://github.com/weiserTelysta/TelystaBlog/pull/20) 合入 `main`，合并提交 `94a92d400f1fc512df6409b058c3fd312b021d91`。
- **GitHub Actions**：PR 的 `Verify production frontend` 全部通过（Publication policy、Cloudflare Pages 预览、production、compatibility）；合并后 `Verify main`（run [50293218691](https://github.com/weiserTelysta/TelystaBlog/actions/runs/50293218691)）的 `workers` 与 `build` 均成功。
- **Cloudflare Pages**：生产部署 `2d96dcf1-ce7e-4941-8435-d7c09cd1816e`，来源 `94a92d4`，部署地址 <https://2d96dcf1.telystablog.pages.dev>；自定义域 <https://telysta.com/> 于 2026-12-18 20:17（Asia/Shanghai）前后生效，线上首页 `meta[name="telysta-commit"]` 为 `94a92d400f1fc512df6409b058c3fd312b021d91`。
- **线上核对（Chromium + WebKit，无控制台或网络错误）**：`/` 返回 214,811 字节，HTML 不含 `silhouettes.webp` 或 `data:image/webp`，`data-silhouettes="hidden"`；六幕逐一检查 `.cast/.person/.contour/.rim/.luster/.figure` 均为 0，章节菜单、右侧星尘轨、方向键、配色与 `Telysta` 签名进入 `/prologue/` 均正常。`/prologue/`、`/resources/`、`/essays/`、`/library/`、`/gallery/`、`/links/`、`/about/`、`/series/` 及文章页 `data-brand-entry="hidden"`，桌面侧栏收起/展开均无品牌链接或品牌标且导航仍可用；390px 移动端两线按钮可见、抽屉无品牌链接且可导航至 `/resources/`。
- **记录提交**：本段发布记录为文档跟进提交，提交信息带 `[CF-Pages-Skip]`，不改变已验证的生产代码；若 Cloudflare 仍触发构建，页面内容与 `94a92d4` 相同，仅 `telysta-commit` 会指向该文档提交。
