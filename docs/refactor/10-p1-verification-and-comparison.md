# 10 · Phase 2 · P1 视觉基座验证与设计对比报告

> **阶段范围**：Phase 2 · **仅 P1**（独立 Design Lab、五套独立 Art Direction、四套无缝 SVG 纹样、三套首页 OC 舞台、可折叠导航与 `Vademecum Telystae` 品牌区、7 栏目色相平滑切换、基础 Motion System 与双引擎验证）  
> **工作分支**：`redesign/design-lab`（`main` 与所有生产文件零改动）  
> **硬停止状态**：P1 交付完成即停；等待用户选定最终 Art Direction、背景纹样与首页 OC 舞台后，再启动 P2（四大栏目高保真原型）与 P3。

---

## 一、独立 Design Lab 运行与隔离证明（AC-6）

### 1.1 本地交互预览命令

```bash
npm run lab
# 启动于 http://127.0.0.1:4329/ （仅监听 loopback，noindex / nofollow）
```

内置 5 个 P1 交互实验页（底部悬浮 `Lab 控制台` 可实时切换方向 I–V、纹样 A–D/无、以及隐藏控制台查看纯净成片）：

| 路由 | 核心能力 |
| :--- | :--- |
| `/` | **五套独立 Art Direction 公平对照台**（完全相同的真实文章、中英日阅读段、Annals 独立入口与五角色舞台） |
| `/patterns` | **四套四方连续 SVG 纹样检验台**（单单元边界尺、4×4 无缝平铺、接缝标尺开关、`mask-image` vs 内联 `<svg><pattern>` 渲染切换、显色滑块、正文叠字压测、7 栏目同步变色） |
| `/stages` | **三套首页 OC 舞台实景对比**（Stage 01 跨页画册裁切 / Stage 02 无框晨雾光晕 / Stage 03 圣堂长窗破框星轨 + 5 角色 × 7 真实透明竖图实测表） |
| `/navigation` | **品牌侧影比例（方案 A/B/C）、左侧栏折叠（`[` 快捷键）、7 栏目色相切换与实时渲染 sRGB WCAG 2.1 对比度仪** |
| `/motion` | **Motion Tokens 轨条交互、克制错拍与 1px 发丝线滑入、原生 `<dialog>` 焦点恢复与 `prefers-reduced-motion` 模拟开关** |

### 1.2 实际生产 Build 与 Workers 零泄漏校验结果

| 校验项 | 实测结果 | 备注 |
| :--- | :--- | :--- |
| `git diff main -- src/ workers/` | **为空（0 字节变动）** | 生产源码与后端 Workers 零触碰 |
| 根配置白名单变动 | 仅 `package.json`（+1 行 `"lab"`）与 `tsconfig.json`（+1 行 `"design-lab"` 排除） | 无任何构建管线侵入 |
| `npm run check`（根仓库） | **PASS** | `astro check` 0 errors / 0 warnings（287 files）；`tsc --noEmit` 0 errors；单元测试全通过；`astro build` 生成 **1,578** 个生产页面（4.73s） |
| `workers/console` (`check` + `test`) | **PASS（43 / 43）** | 9.46s，0 失败 |
| `workers/library-gateway` (`check` + `test`) | **PASS（11 / 11）** | 3.65s，0 失败 |
| `node scripts/design-lab.mjs --build` | **PASS** | 5 个 Lab 页面独立输出至 `.tmp/design-lab-dist/`（246ms） |
| `dist/` 产物泄漏扫描（共 1,789 个文件） | **0 泄漏路径** | `dist/sitemap.xml`（0）、`dist/robots.txt`（0）、`dist/rss.xml`（0）、`dist/blog/search-index.json`（0）、`dist/ebooks/search-index.json`（0）、`dist/index.html`（0） |

---

## 二、Chromium + WebKit 26.6 双引擎自动化实测结果（AC-2 · AC-3 · AC-5）

执行脚本：`design-lab/verify/run-p1-checks.mjs`（实测报告快照位于 `.tmp/design-lab-p1-report.json`）。

| 检查项 | Chromium (`153.0.8010.12`) | WebKit (`26.6 · mac-arm64`) |
| :--- | :--- | :--- |
| `console.error` / `pageerror` | **0** | **0** |
| `1440×900` 桌面端横向溢出（5 方向全测） | **无溢出（`false`）** | **无溢出（`false`）** |
| `1024×768` 平板端横向溢出 | **无溢出（`false`）** | **无溢出（`false`）** |
| `390×844` 移动端横向溢出 | **无溢出（`false`）** | **无溢出（`false`）** |
| 左侧栏展开 → 折叠 → `[` 快捷键恢复 | **258px → 70px → 258px（PASS）** | **258px → 70px → 258px（PASS）** |
| 五角色切换席位（`Telysta / Rhaelysa / Alice / Mirelle / Weiser`） | **5 / 5 立绘完整加载（PASS）** | **5 / 5 立绘完整加载（PASS）** |
| 4 套 SVG 纹样 HTTP 200 + `mask-image` / `-webkit-mask-image` | **4 / 4 生效（PASS）** | **4 / 4 生效（PASS）** |
| 移动端抽屉 `<dialog>` 打开与 `Escape` 焦点恢复 | **PASS** | **PASS** |
| 动效页 `<dialog>` 打开与 `Escape` 焦点恢复 | **PASS** | **PASS** |
| `prefers-reduced-motion: reduce` 轨道动画冻结 | **1e-06s（PASS）** | **0.000001s（PASS）** |

### 2.1 真实 sRGB WCAG 2.1 对比度矩阵（5 方向 × 7 栏目 = 35 状态）

全部 35 组状态均基于浏览器实际计算渲染后的 sRGB 色值实时换算，**35 / 35 全部通过 AA（≥ 4.5:1）**：

| 艺术方向 | 正文 `--ink` 最低 / 最高 | 次要信息 `--ink-muted` 最低 / 最高 | 点缀与焦点 `--accent` 最低 / 最高 | 状态 |
| :--- | :---: | :---: | :---: | :---: |
| **I · 压印织理画册（Atelier）** | 15.09 : 1 / 15.92 : 1 | 6.81 : 1 / 7.14 : 1 | 7.20 : 1 / 8.88 : 1 | **7 / 7 PASS** |
| **II · 晨雾光廊（Shoji）** | 14.01 : 1 / 15.13 : 1 | 6.47 : 1 / 7.38 : 1 | 6.82 : 1 / 7.86 : 1 | **7 / 7 PASS** |
| **III · 白石星象圣堂（Sanctuary）** | 14.13 : 1 / 14.79 : 1 | 6.56 : 1 / 6.93 : 1 | 7.06 : 1 / 9.12 : 1 | **7 / 7 PASS** |
| **IV · 现代和纸文芸志（Folio）** | 14.61 : 1 / 15.42 : 1 | 6.85 : 1 / 7.23 : 1 | 6.96 : 1 / 8.22 : 1 | **7 / 7 PASS** |
| **V · 漆夜入昼双极（Nocturne × Study）** | 14.55 : 1 / 15.61 : 1 | 7.11 : 1 / 8.22 : 1 | 7.05 : 1 / 9.88 : 1 | **7 / 7 PASS** |
| **全局最低值（35 状态）** | **14.01 : 1** | **6.47 : 1** | **6.82 : 1** | **35 / 35 PASS** |

### 2.2 诚实声明与 macOS Safari 人工核查清单

本阶段已完成 **Playwright WebKit 26.6（macOS ARM64）** 自动化检查与双引擎截图肉眼对照，确认 `mask-image` / `-webkit-mask-image`、4 套 SVG 纹样 4×4 平铺、透明立绘边缘羽化、竖排中文（`writing-mode: vertical-rl`）均无接缝与断线。由于代理环境无法直接操控桌面版 Safari.app，请在本地执行 `npm run lab` 后使用 **macOS Safari** 按以下清单做 2 分钟实机终检：

- [ ] 打开 `http://127.0.0.1:4329/patterns`，在 Safari 下切换 `90% / 100% / 110% / 125%` 缩放，对比 `mask-image` 与内联 `<svg><pattern>` 两种模式是否存在 1px 子像素细缝；
- [ ] 在 `http://127.0.0.1:4329/` 依次切换方向 I–V，检查中文字体（Songti / PingFang / LXGW WenKai Lite）、`Cinzel` 与 `MonteCarlo` 花体基线及渲染抗锯齿；
- [ ] 切换 5 位角色立绘并移动鼠标，观察浅底（I–IV）与暗底（V）下透明 PNG/WebP 羽化边缘与轻微视差是否顺滑；
- [ ] 在 `/navigation` 点击 7 个栏目按钮，确认 520ms 纸色与四方暗纹同步渐变在 Safari 下无跳帧；按 `[` 键测试侧栏折叠与展开。

---

## 三、五套独立 Art Direction 客观对比（不替用户做决定）

五套方案均严格独立实现（未提前混血），使用**完全相同的真实内容、页面结构与三端视口**。下表仅做客观审美与工程优缺点分析：

| 维度 | I · 压印织理画册<br>`Atelier Linen Press` | II · 晨雾光廊与透明动画感<br>`Luminous Shoji & Cel Air` | III · 白石星象圣堂<br>`Celestial Sanctuary` | IV · 现代和纸文芸志<br>`Literary Folio` | V · 漆夜入昼双极策展空间<br>`Nocturne × Study` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **核心气质** | 欧洲独立艺术出版社精装织布画册 | 新海诚式晨雾自然光 × 现代画廊极简空气感 | 失落古城白石神殿 × 天文仪石版图谱 | 日本现代文艺志（`間` 留白、和纸与朱印） | 夜间剧场画廊（门厅/画廊）× 昼光书房（阅读域） |
| **打破的惯性** | 保留最贴近你既有审美（压印织纹、赤丹绯红）的精粹并大幅提纯空气感 | **主动推翻**酒红与复古衬线，验证极轻盈现代二次元空气感 | **主动推翻**花卉装饰，以建筑拱门、双线框与星轨几何撑起储君神圣感 | **主动推翻**欧式巴洛克，用东亚竖排题签与自托管 `LXGW WenKai` 强化中文书卷气 | **主动质疑**全站纯浅色假设，探索高戏剧感暗底立绘 + 零疲劳浅底长文的双重体验 |
| **默认纹样** | Pattern B（压印织纹赤丹茶花 `144×144`） | Pattern C 极淡化（星轨切圆 `160×160`） | Pattern C（星轨切圆与生命之花弧纹） | Pattern D（裁缝织经与现代七宝和纹 `120×120`） | Pattern A（深底反相多层菱形花窗 `128×128`） |
| **默认 OC 舞台** | Stage 01 · 跨页画册裁切框（定位角标） | Stage 02 · 无框晨雾光晕（立绘右置浮空） | Stage 03 · 圣堂双线拱窗破框星轨 | Stage 01 东亚翻转（右图 + 竖排朱印题签） | Stage 02 深底聚光光晕（立绘红衣爆发力最强） |
| **最大优势** | 与你上传的压印玫瑰参考图、Telysta 绯红配色及侧影标识天然同源，辨识度高且最稳健 | 视觉最轻盈通透，完全不沉重、不复古，极契合长期轻松逛站与现代插画展示 | 仪式感与世界观契合度极高（`Annals` 储君、生命之花、星辰箴言浑然一体） | 长文中文阅读质感最温柔书卷气，`LXGW WenKai` 与竖排题签让博客极具个人出版物格调 | 首页与画廊的视觉冲击力断层领先（Telysta 红发金饰在暗底如美术馆聚光展品），进入 `Essays` 自动切回护眼昼光纸面 |
| **潜在风险 / 缺点** | 若装饰密度控制不当容易滑向「偏传统画册」；轻盈感略逊于方向 II | 与王女/古典奇幻世界观的距离最远，若偏爱纹饰仪式感可能会觉得偏素 | 宽字距大写 `Cinzel` 气质偏冷峻庄严，用于日常轻松随笔或茶话会时可能略显严肃 | 整体偏向东亚文艺杂志气质，与 Telysta 身上欧式王室纹章的张力不如 I / III 强烈 | 从暗色门厅/画廊切入浅色 `Essays / Library` 时的明暗反差较大，部分用户可能更偏好全站明度统一 |

---

## 四、四套四方连续 SVG 纹样与三套 OC 舞台对比摘要

### 4.1 四套无缝 SVG 纹样（`design-lab/public/patterns/`）

- **Pattern A · 多层菱形花窗纹（`lattice.svg`, `128×128`）**：双层菱形骨架 + 四瓣几何花节点 + 四边星针，四边严格轴对称。在**浅底呈极克制几何秩序，在方向 V 暗底呈现高级镂空丝绒感**。
- **Pattern B · 压印织纹赤丹茶花（`camellia.svg`, `144×144`）**：直接呼应参考图压印花布质感与 Telysta 象征花卉「重瓣赤丹红茶花」，以 `12px` 整除经纬细格托底、半错位砖形排布，四边角茶花跨界无缝衔接。**最具有形温度与手工织物感**。
- **Pattern C · 星轨切圆与生命之花弧纹（`astrolabe.svg`, `160×160`）**：以 $r = 80 / \sqrt{2} \approx 56.57$ 严格相切四角弧线，零花卉负担、空气感最强，极契合 `sic itur ad astra` 天文主线。
- **Pattern D · 裁缝织经与现代和纹七宝（`shippo.svg`, `120×120`）**：$r = 60$ 正交七宝环 + 裁缝虚线针脚，细密温和、不抢正文焦点，最耐看也最百搭长文页面。

### 4.2 三套首页 OC 展示舞台（均使用 `src/assets/images/accordion/` 真实透明底竖图）

- **Stage 01 · 跨页画册裁切构图（Editorial Plate）**：精装印版定位角标 + 柔羽化底边，克制耐看、对不同立绘轮廓兼容度最高。
- **Stage 02 · 无框晨雾光晕舞台（Frameless Luminous）**：彻底去除外框，透明立绘自由悬于大留白与角色专属水彩光晕之上，含双层轻视差（4–10px）与 2 枚微星芒呼吸——**空气感最强、最打破常规博客框架**。
- **Stage 03 · 圣堂长窗破框构图（Sanctuary Archway）**：极细双线建筑拱门 + 120s 缓慢自转星轨，Telysta 发冠自然突破上拱顶石——**最具叙事张力与王女纪念碑气质**。

---

## 五、下一步等待你的决策（硬停止节点）

本阶段（**Phase 2 · P1**）已完成全部施工与验收并停止推进。请你打开本地 Design Lab（`npm run lab`）或在审阅本报告截图后，明确告诉我们：

1. **主艺术方向选择**：在 **I / II / III / IV / V** 中选定 1 套主方向（如需「以某一套为主骨架 + 借鉴另一套的特定细节」，例如「方向 I 基底 + Stage 02 无框舞台」或「方向 V 暗色门厅 + 方向 IV 正文字体」，也欢迎明确指出）；
2. **主背景四方纹样选择**：在 **Pattern A / B / C / D**（或局部无纹样）中拍板；
3. **首页 OC 展示舞台选择**：在 **Stage 01 / 02 / 03** 中拍板；
4. 确认后，我将开启下一个 Goal，只基于你拍板的视觉系统推进 **Phase 2 · P2**（`Essays` / `Gallery` 含实测 CLS / `Library` 统一阅读器 / `Resources`《元素法典》特藏）与 **P3**（`茶话会` / `Console` 低保真）。
