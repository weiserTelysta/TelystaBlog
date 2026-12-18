# 首页六幕舞台

站点正式首页 `/`（`dist/index.html`）由本目录打包为一个自包含静态 HTML（完整人物版约 366 KB；当前紧急隐藏人物时约 214 KB），由 Cloudflare Pages 分发，包含 canonical、Open Graph 与 JSON-LD 元数据，切幕无需请求任何外部图像、字体或数据。原序章页迁至 `/prologue/`，旧地址 `/vespers/` 通过 `public/_redirects` 301 重定向至 `/`。

- **当前展示状态（2026-12-18 紧急处理）**：统一开关在 [`src/config/siteVisibility.ts`](../config/siteVisibility.ts)，当前 `homepageSilhouettes: false`。六幕仍完整绘制建筑、星图、书墙、星阵与文字，但 `scenery.js` 不输出 `.cast` 人物及其轮廓、内光与同源小鸟，`bundle.mjs` 同时移除 `.figure` 规则且不内嵌 `telysta.png` 蒙版；`stage.js` 自动跳过缺失人物的动画与无障碍绑定。把开关改回 `true` 后重新构建即可恢复下文完整人物行为，源素材 `telysta.png` 一直保留。`stage.js` 会把运行状态写入 `<html data-silhouettes="shown|hidden">` 供回归脚本判断。
- `stage.js` 的 `pages` 管理顺序、标题、题句和目的地（首幕序章直达 `/prologue/`），自动生成滚动锚点、罗马数字、右侧/底部星尘进度轨（超过 8 幕切换 `data-dense` 紧凑排布）与目录；左上 `Telysta` 签名直达 `/prologue/`；默认配色为烛金（`candle`），提供赤丹、冬庭、烛金三套（快捷键 `1`–`3`、`0` 复位）；滚轮监听按单次手势锁定，吸收 macOS 触控板连续惯性事件防止一次跳过多页，停顿（`>95ms`）、反向或惯性衰减后的新滑手势立即响应。新章节可以复用已有场景。
- `scenery.js` 绘制六幕与脚下星阵传送门：
  - 第一幕（序章）采用沿尖拱曲线闭合的逐层穹顶阴影环，使圣坛光线沿拱顶自然衰减；
  - 第二幕（手记）星图取自 Telysta 生日 10 月 11 日的天秤座，湖面增补柔光倒影；
  - 第三幕（画廊）为帷幕星花与夜城湖景；
  - 第四幕（书室）为穹顶藏书厅。弧形书墙和双梯环抱中央读书台，后方的圆拱长廊收向远灯。书脊按颜色合并绘制，远端只留层板亮边。窄屏单独缩放 `.library-depth` 中的建筑、悬灯与书页，读书台和人物始终与脚下星阵对齐；
  - 第五幕（资源）为星象仪观测地坪与提灯人；
  - 第六幕（友链）为远山夜海地平线与飞鸟。
  - 六幕人物统一采用白色剪影精灵表（当前按开关隐藏）；展示时剪影内的柔光与轮廓外晕同步呼吸，底色不透明。悬停或键盘聚焦时，人物先提亮，脚下星阵的微光随后渐显，移开后缓缓回落（避免 SVG 滤镜与 `backdrop-filter`，保证 macOS Safari Retina 流畅稳定）。
- `bundle.mjs` 内嵌字体、授权文本、白色剪影蒙版（仅在 `homepageSilhouettes: true` 时）与站点图标 `favicon-32x32.png`，并注入 `src/pages/index.astro` 生成的站点元数据，输出零外部请求的单文件首页。中文字体是页面用字的子集，新增文案时需同时核对字形覆盖。
- `node src/vespers/check.mjs dist/index.html` 在构建后同时用 Chromium 与 WebKit 检查 10 组视口 × 6 幕布局、星尘轨防遮挡、macOS 滚轮惯性单页锁、快速切幕悬停稳定性、减弱动态效果、主题及 12 幕目录扩展；脚本会按 `data-silhouettes` 自动切换隐藏态断言（无人物/无蒙版）与恢复后的完整人物、呼吸光和悬停断言。
- 用 `npm run preview` 启动本地构建，再运行 `node src/vespers/measure.mjs http://127.0.0.1:4321/`（也可传入实际本地端口或预览站地址）。脚本等待 `.shot` 后测量两次访问和逐幕切换，390 像素宽场次模拟三倍 CPU 降速。
