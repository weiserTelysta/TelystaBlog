# 夜廊试用

正式首页保持原地址。收起的侧栏头像和移动首页头像通往 `/vespers/`，左上签名返回首页。该入口单独生成一个带有 `noindex` 的静态 HTML，由 Cloudflare Pages 分发。切幕无需请求图像、字体或数据。

- `stage.js` 的 `pages` 管理顺序、标题、题句和目的地。从中生成罗马数字和目录。新章节可以复用已有场景。
- `scenery.js` 绘制六幕。手记里的天秤座取自 Telysta 的生日 10 月 11 日。画廊沿用剪影表右上角的扬手姿势。
- `bundle.mjs` 内嵌字体、授权文本与六格剪影。构建时从人物透明度生成外轮廓光和点击区域。中文字体是页面用字的子集，新增文案时需同时核对字形覆盖。
- `node src/vespers/check.mjs dist/vespers/index.html` 在构建后检查布局、切幕、减弱动态效果、主题及目录扩展。
- 用 `npm run preview` 启动本地构建，再运行 `node src/vespers/measure.mjs http://127.0.0.1:4321/vespers/`。也可传入预览站地址。脚本在 Chromium 中测量两次访问和逐幕切换，390 像素宽的场次模拟三倍 CPU 降速。首屏绘制不包含完整入场动画，帧间隔不等于操作处理时间。
