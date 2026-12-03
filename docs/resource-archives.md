# Resources 文献档案与交接

## 目录维护

`/resources/` 由 Design Lab 的静态 Resources 路由发布。目录、集合详情和卷页分别组织，使用档案配置中的同一集合 ID。旧画廊链接的已知 `type` 参数和 `#works` 仍会转到 `/gallery/`。

目录每格宽 232px，封面以 16:10 横框占位并懒加载。内容区宽度从 900px 起显示三列，从 488px 起显示两列，更窄时显示一列。单个条目从左侧占一格。卡片顶部用暖金细线对齐，封面下只显示标题及「分类 · 年份 · 形态」。缩略图默认以 `50% 20%` 为裁切焦点，档案可用 `coverPosition` 指定焦点。《元素法典》用 `50% 12%` 留出人物头部。正文插图按来源比例显示。

在 `src/config/content/archives.ts` 维护条目的 `category`、`year`、`cover`，可选填 `format`、`series` 和 `coverPosition`。条目超过三项才出现工具栏，分类和系列有可筛选选项时才显示对应下拉框。关键词可跨标题和档案信息匹配，每页 12 项。测试夹具通过 Design Lab 环境变量启用，正式构建有独立校验。

手机端通过左上角品牌按钮打开站点抽屉，首页链接位于抽屉内。关闭或按 Escape 后，焦点回到品牌按钮。从抽屉导航到另一页后，按浏览器返回会回到抽屉收起的页面。

发布前运行 `npm run check` 及 `node design-lab/verify/verify-resources-scenario-b.mjs`。预览时检查 390px 下品牌导航和冷启动卡片、宽屏格宽、旧 Gallery 链接，以及《元素法典》的分卷入口。

## 2026-11-30 实施记录

| 阶段 | 核对点 |
| --- | --- |
| 原件与来源 | 桌面目录提供的是四份 DOCX 和一张站点插画。四卷均标记 `20221120`，本地独立档案保存文件名、大小、SHA-256。核对序言、卷目、出典和 Word 批注。来源不明确处在档案的 `docs/provenance.md` 标注。 |
| 数字化 | Python 读取 OOXML 的文字、段落层级、媒体引用和批注。生成四份结构化 JSON 和四个离线阅读页。浏览器可查找原文，段号链接回指原件顺序。 |
| 站点 | 新入口为 `/resources/`，首页路标沿用花饰系统，以与前四朵同尺（`132×56`）的低饱和融夜灰蓝勿忘我表示保存记忆。索引页与画廊、书室对齐，隐藏可见大标题（保留语义 H1），以无边框左侧淡线典籍条目陈列。第一项为《元素法典》。来历与存档价值集中在集合首页，各卷对应独立阅读路径。 |
| 阅读 | 全站统一 `#070a10` 深夜底与 `680px` 空气感单栏正文版心。卷目切换、当前卷章节、原件批注与文内编者注收纳在左侧默认收起的 `« / »` 可折叠抽屉中（彻底隐藏原生滚动条），取消右侧常驻大纲栏，释放阅读留白。卷首重复的 DOCX 封面元信息收纳为低调扉页题记，不删原文与段号。卷页可在静态构建时读入已批准的结构化转录。 |
| 互动 | 共用点赞组件支持公开文章、资源集合、画廊作品、公开图书。划线评论率先接在 Blog 的站内讨论上，使用现有登录、回复、审核和备份。原件批注属于独立档案。 |

独立工作目录为与本仓库同级的 `the-code-of-quintessence/`。名称采用书内英文标题。该仓库只跟踪维护代码、来源记录和校验清单。截至本次核查，四卷均声明允许引用，具体的全文再分发、第三方插图、批注和翻译授权仍待确认。公开索引链接第一卷、一点五卷日译，以及第二卷的部分日译。韩语社区曾引用一份 Google 文档，链接现已失效。完整英译、完整韩译仍待核实。索引封面为站主提供的「星霞海」，卡片缩略图从顶部裁切保住人物头部。集合内容页从书名、署名和导读进入，浅淡星点复用站点的 Canvas 动效。原 PNG 保存在独立档案的 `originals/星霞海.png`，站点跟踪压缩后的 WebP。

四卷共提取 3,196 个正文块、213 个标题、214 个 OOXML 媒体成员及 92 条 Word 批注。另索引 148 个文内「编者注」标记，保留原段顺序。四份 DOCX 内容存在原生标题和图像关系，没有原生表格。原件将若干提示词放在绘图文本框中，机器转录保留文字与换行。编辑应在 Word 或 LibreOffice 中逐条复核浮动对象、版式、署名和批注。版本页日期与最早公开时间分开记录。

当年 NovelAI 的图像生成发布、制作委员会的关联文章、卷目重组和当时日译可相互佐证。尚无可靠证据可判定最初的 QQ 群或论坛首帖。日译调整了加权记号，对照时应明确底本。[NovelAI 公告](https://journal.novelai.net/image-generation-announcement-jp-807b3cf0afec/) · [委员会文章](https://www.bilibili.com/read/cv19505389) · [第一卷日译](https://note.com/sa1p/n/ne71c846326ac) · [一点五卷日译](https://note.com/sa1p/n/nefaa583a1cfc)

## 新增资源与导入

在 `src/config/content/archiveIds.ts` 登记稳定的集合 ID，并在 `src/config/content/archives.ts` 写入分类、封面、来源和卷目。沿用短 ASCII 标识，避免已发布路径改名。无卷目的资源可以留空卷表。封面请维护原图和署名来源。展示图继续使用 Astro Image。历史画廊地址的已知筛选或 `#works` 片段仍可转到 Gallery，裸路径现在属于索引。

文献经校勘及授权后，从独立仓库的固定发布版本准备 JSON。删除超出授权范围的素材和批注。对照站点 `src/lib/archiveEdition.ts` 的数据格式，在对应卷的 `release` 配置登记 HTTPS 文件地址和实际文件的 SHA-256。图像在已授权的发布目录中以内容散列命名，`mediaBase` 指向对应的固定目录。只有批注也已核准时才增加 `includeSourceNotes: true`。两个仓库分别维护导读和文献，网站构建时按校验值读取指定版本。未配置卷继续展示导读。配置存在但下载失败、散列或结构不匹配时，构建会失败，已有部署不受该次构建影响。

选型参考了国会图书馆数字格式的透明性和外部依赖指标、TEI 对底本与转录的区分，以及 Astro 静态数据装载。源材料具备 OOXML 固有层级，所以采取可审阅的 JSON 与适配器。离线 HTML 可从同一数据重建。固定内容制品只在构建时读取，生产请求仍由静态 Pages 提供，媒体可用现有素材存储。卷页无需启动独立服务，也无需将第三方文献提交到网站仓库。[美国国会图书馆](https://www.loc.gov/preservation/digital/formats/sustain/sustain.shtml) · [TEI](https://tei-c.org/release/doc/tei-p5-doc/en/html/HD.html) · [Astro 内容集合](https://docs.astro.build/en/guides/content-collections/)

## 站内预览四卷原件

在独立档案仓库先运行 `python3 scripts/archive.py --check`。在 Telysta 根目录运行 `npm run archive:dev`，访问 [本地集合首页](http://127.0.0.1:4326/resources/quintessence/)。脚本默认读取同级档案仓库的 `local/`，也可用 `npm run archive:dev -- "/path/to/local"` 指定已生成的目录。左栏切换四卷后可读结构化正文、原插图、Word 批注以及文内编者注的链接索引。

该预览只绑定回环地址。构建从批准的 `release` 配置取得公开转录，未配置时各卷提供编者导读和来源链接。原件和校勘稿可在本地反复验证。 [Vite 开发服务器插件](https://vite.dev/guide/api-plugin#configureserver)

## 排版与划线讨论

用 Chromium 在 1440px 视口测得 note 的示例文章正文约 620px 宽、18px／36px、常规字重，标题 32px／48px、700 字重。它的首图、标题、日期和正文之间有明确的阅读节奏。Telysta 现已将文章与文献版心收敛至 680px，正文采用 16.64–18px，桌面行高 2，手机行高 1.9；全站统一 `#070a10` 深夜底色，取消阅读页灰青背景切换；资源索引的现行规则见上方「目录维护」。标题 32–44.8px、字重 680，署名、日期与极简线性点赞／讨论入口收紧在同一轻行，开篇留白舒展。档案的插图组、贴图署名和接下来的文字分别使用读图与阅读间距。导航、行文和插画的色彩优先级通过共用变量维护。[note 样文](https://note.com/sa1p/n/ne71c846326ac)

讨论区用低对比标记和间距区分读者、时间、选文与回复。左侧圆形姓名字首取自公开署名，已载入评论数和分页提示放在标题旁。访客可直接阅读。鼠标松开和触摸选择结束后出现「评论选文」。键盘选文可用 Alt+Shift+C 将焦点移到按钮。允许同一段内的多个句子和行内强调，范围为 2 个字母或数字起、最多 280 个 Unicode 码点。段落和独立列表项各自成块，跨块、选中半个字素、代码块和表格不出入口。此规则兼顾短词讨论和移动端拖拽。未登录时可以携带选文返回文章。发表仍需要验证邮箱的站内会话。

段内位置结合文稿修订指纹、准确引文及其各 32 个码点的上下文。当前修订优先以段号和偏移复核，改版后只附着到唯一的精确匹配。词句变更或重复时，仍可读评论与引文，并显示原选文已无法定位。服务端校验引用字段。跨段约束由浏览器选区判断，重新定位验证引文与页面内容。旧普通评论仍可读写，旧 Giscus 继续作为历史讨论。公开档案导读当前没有新增讨论主题。[W3C Web Annotation](https://www.w3.org/TR/annotation-model/) · [Hypothesis 锚定说明](https://web.hypothes.is/blog/fuzzy-anchoring/)

## 点赞与上线检查

`PUT /console/api/reactions?kind=…&id=…` 写入浏览器所期望的状态，可以安全重试。站点只在首次点赞时生成随机浏览器标识，D1 存站点标识的 SHA-256。浏览器清理站点数据后无法认领旧赞。表的组合主键防同标识重复计数，触发器与明细同事务更新计数。Worker 以每边缘位置的近似限流抑制突发请求。IP 参与限流键而不写入业务表。清理站点数据或更换环境可能绕过设备级重复识别，跨位置限额也并非全局阈值。现有 D1 只涉及两张点赞表，无需独立服务。以 Cloudflare 当前 D1 用量看，读取和写入按受影响行计费。全量 Console 导出包含点赞明细，在迁移后的库回灌时由触发器重建计数。以 D1 自带备份恢复时两张表一起恢复。[Workers 限流](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) · [D1 计费](https://developers.cloudflare.com/d1/platform/pricing/)

点赞粒度为文章、资源集合、画廊作品和公开图书。多张图片组成的同一画廊作品共用点赞，资源子卷和章节都指向集合级认同。受限书目无公开点赞组件。新文章、图书和画廊作品需要维持 Console 基线目录的同步，已有脚本可生成相应种子。处理新版目录时先核对 D1 中的发布状态和公开权限。出错时客户端重新读取状态，恢复后允许再次点击。

生产步骤依次为备份 D1、审阅并执行 `0008_reactions.sql` 与 `0009_comment_quotes.sql`、部署 Console Worker、再发布静态站点。迁移与部署属于各自的发布检查点，2026-11-30 已按序执行，记录见下方「2026-11-30 上线记录」。独立档案仓库与 GitHub 连接同样已完成：`weiserTelysta/the-code-of-quintessence` 已公开，当前固定版本为 `v2022.11.20-r1`。文献的全文再分发、插图、批注和翻译授权范围仍以档案仓库的来源记录为准。

## 2026-11-30 上线记录

| 检查点 | 结果 |
| --- | --- |
| D1 备份与恢复 | 迁移前全量导出 `.tmp/archive-release/console-before-reactions.sql`（2,003,243 字节）；在隔离 SQLite 中恢复（2,322,432 字节）并核对表行数，与导出侧一致。 |
| 迁移 | `0008_reactions.sql`、`0009_comment_quotes.sql` 已应用到生产 D1（`d1_migrations` 编号 8、9，`migrations list --remote` 无待执行）；`reactions`、`reaction_totals`、两个触发器与 `comments.quote_selector` 就位。 |
| Console Worker | 部署 Version `df0303a1-4bde-48ee-bd6c-a41c15f68240`（2026-11-30T13:27Z）；`GET /console/api/reactions?kind=resource&id=quintessence` 返回 200 `{"count":0,"liked":false}`，讨论读取接口返回 200。 |
| 独立档案 | `weiserTelysta/the-code-of-quintessence` 已公开；revision `f4540994f9142bcdef1c062b81963e5c836ece18`，release `v2022.11.20-r1` 归档 6 个文件；`SHA256SUMS` 对四份 DOCX 与中文离线包本地校验通过。 |
| 素材与媒体 | `telysta-blog-assets` 的 `archives/quintessence/v2022.11.20-r1/` 前缀 219 个对象与本地发布目录一致；站点引用的 214 张媒体全部公网 200，浏览器在 1440px 与 390px 下分别加载 63/63 与 80/80 张，无失败请求；抽查文件名即内容散列，SHA-256 与本地一致。 |
| 站点发布 | `resources-archive` 分支合入 `main` 提交 `d58707a`；Cloudflare Pages 生产部署 `8fae601b-9a4e-4481-a692-f25d937fe258` 由该提交构建成功，GitHub Actions 运行 46431276430 的 workers、build、deploy 三段均成功。 |
| 线上核对 | `/resources/` 与 `/resources/quintessence/{1,1-5,2,2-5}/` 均为 200 并进入 sitemap；四个「下载原件（DOCX）」指向 GitHub release 的 200 响应；点赞 PUT→GET→撤销往返后计数回到 0，匿名评论读取 200、未登录发表 401。 |

## 换机续作

本地交接目录为两个仓库同级的 `TelystaHandoff-2026-11-30/`。其中两份 Git bundle 保存代码和提交，`archive-input/` 保存四份 DOCX 与未经裁切的「星霞海」，`previews/` 保存桌面和手机布局。评论预览使用示例记录。

- Telysta 网站沿用 Node 22.23.4 或更新版本和现有 lockfile。Mac 上可执行 `npm ci`、`npm ci --prefix workers/console`、`npm ci --prefix workers/library-gateway`，然后运行 `npm run check` 和 Worker 本地检查。
- 独立档案需 Python 3.11+。将交接目录通过可信渠道复制到 Mac，再在档案仓库根目录运行 `python3 scripts/archive.py --source "/path/to/archive-input" --check`。可按需另存同目录的「星霞海」PNG。通过后打开 `local/index.html`，生成目录可以随时重建。
- 在有 GitHub 授权的环境创建独立仓库，只推送处理器、文档和校验清单。出版完整文献需要记录相应授权。Mac 可用 `git clone git@github.com:weiserTelysta/TelystaBlog.git` 取回网站的基线。在克隆目录用 `git bundle verify /path/to/TelystaBlog-resources.bundle` 查验备份，再运行 `git fetch /path/to/TelystaBlog-resources.bundle resources-archive:resources-archive` 与 `git switch resources-archive`。独立档案直接用 `git clone /path/to/the-code-of-quintessence.bundle the-code-of-quintessence`。

## 验证记录

站点 `npm run check` 通过类型检查、164 项单元测试与 1,578 页静态构建。Console Worker 通过类型检查及 43 项本地测试。浏览器完成 32 项相关回归，最终卷目切换调整另在 390px 与 1440px 复测 Resources 导航、索引图裁切、无封面的登首页和点赞。320px 书页已复测点赞错误提示的宽度。

本地预览验证用键盘逐卷切换到四份实际转录，并检查原件批注导航和媒体响应。以本地档案目录变量仍存在的环境构建，核对公开资源产物没有本地校勘标记或本地媒体地址。交接包内的四份 DOCX 重新通过档案清单校验，两份 Git bundle 均通过 `git bundle verify`。

发布后再次运行 `npm run check`：类型检查 0 错误、164 项单元测试通过、1,578 页静态构建完成。并对线上页面做 390px 与 1440px 的 Chromium 检查：媒体全部加载、无失败请求与脚本错误，页面无横向溢出。生产库只发生了点赞明细与评论引用列的变化，未写入测试评论；点赞往返测试的计数已撤销回 0。
