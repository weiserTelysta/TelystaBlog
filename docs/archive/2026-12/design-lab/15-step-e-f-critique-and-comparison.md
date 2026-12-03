# 15 · Step E–F 真实浏览器视觉评审、迭代修正与 P1 完整交付报告

> 历史记录 · 2026-12 档案。原有方案与验收范围见正文。当前路由和工作流程以 [架构说明](../../../architecture.md) 为准。

> **工作分支**：`redesign/design-lab`（独立隔离目录 `design-lab/`，**零修改 `src/` 与 `workers/` 生产代码，未执行部署，未进入 Phase 3**）  
> **实时预览命令**：`npm run lab:dev`（默认打开 `http://localhost:4321/`，支持底部 Quiet Lab Dock 切换 3 套异构首页构图、3 套色温锁定体系、7 组栏目专属洛可可暗纹 / 纯净渐变、Logo A/B/C、Static 静态模式与 Naked 裸版模式）

---

## 一、对用户最新反馈的逐条落实

1. **首页完整保留《一些多余的话》**：已将 `src/config/pages/home.ts` 中 9 句原文一字不差地置于首页核心叙事位置，取代此前与下方重复的「近期动态」文章清单，并配以 Weiser 真实外链（GitHub / Bilibili / X / Steam / Email）。
2. **保留并精修 01 布局与「左大右小」Blog 结构 + 告别黑体标题**：
   - `Composition I（folio）` 保留用户最认可的 01 不对称扉页与 `Recent Essays`「左主推长文 + 右紧凑编年目录」结构；
   - 全站中文文章标题（左大、右小以及 `/essay` 的 `h1 / h2 / h3`）统一升级为 `--font-editorial-title`（`Baskerville / Iowan Old Style / Songti SC / Noto Serif SC / LXGW WenKai Lite` 文学衬线体），正文与摘录保持 `LXGW WenKai Lite`，彻底消除系统黑体造成的割裂感。
3. **左侧导航栏彻底透明化 + 折叠态花体字（MonteCarlo）+ 丝滑折展编排**：
   - `.sidebar` 改为轻透纱面（`14%` 极淡底色 + 极细垂直发丝线），背景柔和渐变与手绘洛可可暗纹**直接穿过导航栏连续铺满整个视口**；
   - 折叠态缩写（`Pr / Es / Ga / Li / Re / Ts / Ln`）改用与 Logo B 一脉相承的 **`MonteCarlo` 花体字**，选中态辅以细短强调下划线；
   - 移除会遮挡 Logo 的系统原生 `title` 气泡，改用折叠态向右轻滑浮现的同源纸感提示条（`data-tip`）；
   - 重写导航折展动效：固定侧栏宽度（`196px ↔ 64px`）与主画布 `margin-left` 同步 `380ms cubic-bezier(0.22, 1, 0.36, 1)` 缓动，Logo B 完整侧影 ↔ 头像印记与全称 ↔ 花体缩写均以绝对定位零跳变叠化（`opacity + transform`），彻底告别 `display: none` 闪烁与跳动。
4. **Logo B 确认默认启用**：保留「微抬头侧影 + 飞舞发丝 + 叠合花体 `Telysta`」作为默认主标识（`/system` 仍保留 Logo A / B / C 同屏检视）。
5. **7 个导航栏目各配一幅独立手绘四方连续洛可可暗纹（支持 460ms 柔和叠化）**：
   - `Prologue` → `rococo-filigree.webp`（洛可可法式卷草花丝）
   - `Essays` → `rococo-camellia.webp`（洛可可茶花蔷薇织锦）
   - `Gallery` → `rococo-lily.webp`（洛可可百合丝带花环）
   - `Library` → `rococo-acanthus.webp`（法式古籍盲压阿坎瑟斯与月桂）
   - `Resources` → `rococo-celestial.webp`（启蒙时代铜版星象罗盘花丝）
   - `Tea Salon` → `rococo-porcelain.webp`（塞夫勒青瓷 45° 菱格茶藤暗纹）
   - `Links` → `rococo-foliate.webp`（洛可可四向阿坎瑟斯花蔓菱形错位暗纹）
   - *透明说明*：`Links` 原拟再生成一幅独立的贝壳格栅主题，因绘图模型在生成完前 5 组铜版画后触发 `429 RESOURCE_EXHAUSTED` 配额上限，故采用同时生成的另一幅几何构图截然不同的独立手绘作品（四向放射阿坎瑟斯花蔓，经菱形半错位拼接形成连续铁艺蕾丝韵律），确保 7 个栏目互不重复且全部经 2×2 无缝实测验证。

---

## 二、Step E 真实截图视觉审查与三套异构首页构图对比

在 `1440×900` 相同内容与视口下，三套首页构图呈现出实质不同的空间节奏（均与色彩、纹样、Logo 完全解耦）：

| 维度 | Comp I · Editorial Asymmetric Folio（01 演进） | Comp II · Monographic Vertical Sanctuary | Comp III · Curated Archive & Salon Grid |
| :--- | :--- | :--- | :--- |
| **空间结构** | 7:5 不对称个人扉页 → 左大右小文章区 → 一主二辅策展画廊 → 开放三栏典藏 | `640px` 纯文字大留白序言 → 破栏 `1040px` 全宽三联艺术展带 → `640px` 静谧文章流 → 书册双列清帐 | 12 列建筑网格（宣言 + 全站档案地图）→ 左栏主推文章/目录 + 右栏错位展墙 → 底部《一些多余的话》跋文 |
| **优势** | 首屏图文垂直体量高度均衡；「左大右小」写作区层次分明，兼具个人文学性与视觉中心 | 留白最克制、文学季刊气场最强；破栏三联画带制造出强烈的尺度反差 | 首屏 1.5 秒即可纵览整个个人档案馆版图；人物画 + 水彩百合错位展墙最有美术馆感 |
| **取舍** | 首屏左侧《一些多余的话》篇幅较长，在 `1024px` 略需下滚半行可见底部外链 | 首屏无图像，偏极简文学读者口味；对偏好「打开即见画作」的访客较内敛 | 信息密度略高于前两者，《一些多余的话》置于页尾而非开篇 |

---

## 三、Step E 发现的 6 项真实视觉瑕疵与 Step F 精准修复

通过对首轮 25 张真实浏览器截图的逐张肉眼审视，识别并修复了以下 6 处具体瑕疵，并重新全量截屏复核通过：

1. **《一些多余的话》誓言段左侧细线断裂**：原实现为 4 个独立 `<p>` 各自加 `border-left` 导致出现 4 段虚线感小竖杠；Step F 改为统一包裹 `.personal-letter__vows`，形成一根连贯克制的文学竖线。
2. **第 3 行末出现单字孤行（「果。」）**：调优 `.personal-letter` 行宽至 `54ch` 并启用 `text-wrap: pretty`，彻底消除单字孤行。
3. **Comp I `Selected Works` 右上方留白失衡**：在右栏上方置入 Weiser 真实的创作导语与「进入画廊暗纹预览 →」入口，下方落座两幅同源衬底小幅作品，形成自然策展平衡。
4. **`1024px` 平板端首屏图注换行杂乱**：精简右侧图注为 `Weiser · Art Nouveau` / `Gallery`，平板视口保持干脆单行。
5. **`390px` 移动端双栏小画图注断词（「水 / 彩习作」）**：小屏下改为垂直双行图注，彻底告别中文字词截断。
6. **`/system` 构图概览卡片标题折行（「墙」孤悬次行）**：将 `Open on Prologue →` 统一移至卡片底端基线对齐，三栏标题全部单行舒展。

---

## 四、双引擎自动化验证、WCAG 2.1 AA 与生产零污染核验

| 验证项 | 执行命令 / 范围 | 实测结果 |
| :--- | :--- | :--- |
| **Design Lab 独立构建** | `npx astro build --root design-lab` | **PASS**（4 页面输出至 `.tmp/design-lab-dist/`，耗时 `210ms`） |
| **Chromium 153 全量验证** | `node design-lab/verify/run-p1-checks.mjs` | **PASS**（0 错误；`1440 / 1024 / 390` 均零横向溢出；7 栏目专属暗纹动态切换、花体侧栏 `196px ↔ 64px`、`[` 快捷键、移动抽屉 `Escape` 焦点归还、`Naked`、`Static`、`reduced-motion` 全通过） |
| **WebKit 26.6（Safari 引擎）** | `node design-lab/verify/run-p1-checks.mjs` | **PASS**（0 错误；`MonteCarlo` 花体、文学宋体标题、双层暗纹叠化、响应式与无障碍行为与 Chromium 一致） |
| **21 态 sRGB WCAG 2.1 AA** | 3 色温锁定主题 × 7 栏目（Canvas sRGB 实采样） | **21/21 PASS**（0 失败；正文最低 `13.99:1`，次要/弱化文字最低 `6.11:1`，强调色最低 `8.02:1`） |
| **生产网站全量检查与构建** | `npm run check` | **PASS**（0 errors / 0 warnings；164/164 单元测试通过；**1,578 个生产页面**在 4.47s 构建完成） |
| **Cloudflare Workers 验证** | `workers/console` & `workers/library-gateway` | **PASS**（`console` 43/43 通过；`library-gateway` 11/11 通过） |
| **生产 `dist/` 零污染扫描** | 扫描全部 1,789 个 `dist/` 产物与 `git diff main` | **PASS**（`leakCount: 0`；`src/`、`workers/`、`astro.config.mjs` 改动为 **0 行**） |

---

## 五、停止点与下一步等待确认

本阶段已完成 P1 视觉基座升级、三套实质异构首页构图、7 组手绘无缝洛可可暗纹、丝滑花体折叠导航及双引擎真机验证，并严格停在 Phase 2 验收门禁处，**不会自动进入 Phase 3**。待用户确认最终选定的构图方向、默认色温主题与细节偏好后，再继续推进 P2 栏目原型或下一阶段。
