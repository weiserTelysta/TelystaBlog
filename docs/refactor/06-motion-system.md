# 06 · 全局动画与微交互系统（Motion & Interaction System）

> 核心理念：**动效分级——「展演舞台有诗意，阅读书桌如纸静」**。  
> 全部动效服务于空间理解、状态切换与温柔氛围；明确拒绝通用科技站的 `hover:scale` 卡片放大、弹跳浮起和廉价霓虹流光。

---

## 1. 统一 Motion Tokens（CSS Custom Properties）

```css
:root {
  /* 时长体系（克制、不拖沓） */
  --motion-instant: 120ms;      /* 按钮按压、微焦点切换 */
  --motion-fast: 180ms;         /* 文字变色、细线延展、激活指示 */
  --motion-medium: 280ms;       /* 侧栏展开/折叠、抽屉、弹窗进退 */
  --motion-stage: 440ms;        /* 首页 OC 角色切换、画面入场 */
  --motion-atmosphere: 520ms;   /* 跨栏目纸色与四方暗纹色相平滑过渡 */

  /* 缓动曲线（柔和流畅，微带呼吸余韵，绝不过冲夸张） */
  --ease-editorial: cubic-bezier(0.22, 1, 0.36, 1);   /* 标准柔和减速 */
  --ease-silk: cubic-bezier(0.25, 0.8, 0.25, 1);      /* 侧栏、抽屉与宽度形变 */
  --ease-spring-soft: cubic-bezier(0.34, 1.22, 0.64, 1); /* 仅用于微小几何图标/指示针（绝不用于大容器） */

  /* 节拍（Stagger） */
  --stagger-step: 40ms;         /* 最多叠 5 项，上限 200ms，绝不阻塞交互 */
}
```

---

## 2. 按场景分级的动效规范矩阵

| 交互场景 | 动效设计（推荐方案） | 技术实现 | 明确禁止 |
| :--- | :--- | :--- | :--- |
| **跨栏目主题与暗纹变色** | `--surface-bg`、`--pattern-ink`（经 `mask-image`）、侧栏指示色在 `520ms` 内同步平滑插值 | CSS Transitions + 可选原生 View Transitions 增强 | 整页闪烁白屏、JS 逐帧重绘 Canvas |
| **左侧导航展开 / 折叠** | 侧栏宽度（`256px ↔ 68px`）以 `--motion-medium --ease-silk` 顺滑过渡；文字标签淡出并收缩，极细图标保持纵轴位置稳定不跳动；展开时顶部侧影与 `Telysta` 花体柔和显露 | 纯 CSS Grid / Flex + `opacity` / `transform` | 折叠过程中内容区文字剧烈抖动换行 |
| **导航选中与 Hover / Focus** | 选中项左侧 `1px` 竖线或微小星针平滑显露，文字转为栏目点缀色；Hover 仅做 `180ms` 字色与极淡 `3%` 纸面底晕切换；键盘 `:focus-visible` 呈现 `1px` 清晰细轮廓 | 纯 CSS | 胶囊药丸背景、厚重边框闪动 |
| **首页 OC 展示舞台** | ① 首屏入场：背景暗纹 → 几何框线/柔光层 → `1:2` 柔化透明立绘（仅 `opacity 0→1` + `translateY(10px→0)`，`440ms`）→ 右侧文字错拍出现；<br>② 五角色切换：交叉淡入淡出（`360ms`）+ 氛围光斑平滑变色；<br>③ 极轻交互：桌面端鼠标移动触发背景层/人物层/前景微饰 `2px–6px` 微妙视差（`prefers-reduced-motion` 或触屏自动关闭）；前景仅保留极少量缓慢呼吸/微浮的小花饰或星点 | CSS 优先 + 极轻 `requestAnimationFrame`（或已安装的 `motion` 库做弹簧阻尼插值），离屏自动暂停 | 满屏不停乱飞的粒子、大幅摇晃、阻挡文字点击 |
| **Blog / Series / Salon 列表项** | 悬停时标题轻右移 `4–6px` 并柔和变色，底部 `1px` 发丝线从左向右轻柔点亮（`180ms`） | 纯 CSS `transform` + `color` | 整行放大、卡片浮起加阴影 |
| **Gallery 瀑布流图片** | 进入视口时按轻量 `IntersectionObserver` 柔和原位淡入（`280ms`，无大位移防 CLS）；悬停时图片仅极微明度/细框色变化，底部图注轻显；点开进入深底 PhotoSwipe 看图器 | `IntersectionObserver` + CSS + PhotoSwipe | 强放大裁切内容、未加载前高度塌陷 |
| **弹出层 / 抽屉 / 移动端菜单** | 原位淡入 + `6px` 微位移（`240ms`），遮罩柔和变暗，关闭时严格把键盘焦点交回原触发控件 | 原生 `<dialog>` + CSS `@starting-style` / 状态类 | 弹性放大弹窗、丢失滚动锁或焦点泄漏 |
| **长文阅读页（Blog / Library / Resources）** | 仅保留正文原位淡入、目录平滑高亮与可折叠卷目抽屉过渡；阅读期间**零持续装饰动画** | 纯 CSS + 原生滚动（严禁劫持滚轮） | 任何阅读干扰动画或第二层惯性滚轮 |

---

## 3. 性能与无障碍硬底线

1. **CSS 优先与合成层克制**：动效严格限定在 `opacity`、`transform` 与背景/文字颜色过渡；绝不引入 WebGL，绝不在滚动事件里触发布局回流（Reflow）。
2. **`prefers-reduced-motion: reduce` 完整支持**：检测到系统减少动态偏好时，全部时长降为 `0ms`（即时状态切换），禁用首页微视差、微浮装饰与入场错拍，但保留所有功能与清晰视觉状态。
3. **移动端自动降级**：`< 900px` 触屏设备默认关闭鼠标视差与非必要前景漂浮装饰，优先保障触控响应与电池续航。
4. **键盘与焦点体验**：支持 `Tab / Shift+Tab` 流畅穿越可折叠侧栏与主画布，提供「跳至正文（Skip to content）」隐藏链接；侧栏折叠按钮提供明确 `aria-expanded` 与快捷键提示（如 `[` 键折叠侧栏，输入框聚焦时不触发）。
