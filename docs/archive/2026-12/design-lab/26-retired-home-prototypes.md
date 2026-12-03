# 已退役的首页构图源稿

2026-12-03 · 历史记录。现行首页由 src/editorial/screens/Home.astro 负责。以下旧构图已无页面、动态模板或构建入口消费。保留其样式与文案便于回看设计过程。当前作品和文章以正式内容集合为准。

## 旧构图参数

~~~typescript
export interface CompositionSpec {
	id: CompositionId;
	code: string;
	name: string;
	chineseName: string;
	spatialConcept: string;
	focalPoint: string;
	rhythmSummary: string;
}

export const COMPOSITIONS: CompositionSpec[] = [
	{
		id: 'folio',
		code: 'Comp I',
		name: 'Editorial Asymmetric Folio',
		chineseName: '不对称出版扉页（01 演进）',
		spatialConcept: '7:5 不对称黄金开篇构图，左右共享下沿水平基准线；写作区保留「左大右小」主推阅读 + 右侧编年目录双栏节奏。',
		focalPoint: '左侧大尺度标题、个人自述与静谧个人铭文/链接（去重近期文章列表），与右侧温润衬底的精选艺术竖画形成从容平衡。',
		rhythmSummary: '7:5 个人扉页 → 左大右小全宋体/文楷文章区 → 「一主二辅」统一衬底画廊组 → 开放三栏无框典藏索引。',
	},
	{
		id: 'sanctuary',
		code: 'Comp II',
		name: 'Monographic Vertical Sanctuary',
		chineseName: '纵轴诗意书斋',
		spatialConcept: '以日本平面「間」留白与独立文学季刊为灵感：首屏先给极大呼吸留白与纯文字序言，下方以破栏全宽三联画带制造尺度张力。',
		focalPoint: '上方纯粹个人文字宣言（零视觉干扰）→ 中部突破正文栏宽的全宽三联艺术展带。',
		rhythmSummary: '大留白个人序言 → 破栏宽三联画带 → 640px 居中静谧宋体文章流 → 双列书册清帐典藏目录。',
	},
	{
		id: 'archive',
		code: 'Comp III',
		name: 'Curated Archive & Salon Grid',
		chineseName: '策展网格与档案墙',
		spatialConcept: '12 列隐性建筑网格与美术馆数字档案馆思维：首屏直给个人宣言与全站档案地图，中段以错位展墙呈现写作与视觉创作。',
		focalPoint: '左侧大字个人宣言（cols 1–7）+ 右侧安静的站内板块导览（cols 9–12），一眼理解整个数字档案馆全貌。',
		rhythmSummary: '顶部宣言 + 档案地图 → 左栏主推长文与目录 / 右栏人物+植物水彩错位展墙 → 底部简洁版记。',
	},
];
~~~

## 样式与断点

~~~css
/* ============================================================================
   COMPOSITION VISIBILITY SWITCH (3 Materially Different Homepage Architectures)
   ============================================================================ */
.comp-panel {
	display: none;
}

html[data-composition='folio'] .comp-panel[data-comp='folio'],
html[data-composition='sanctuary'] .comp-panel[data-comp='sanctuary'],
html[data-composition='archive'] .comp-panel[data-comp='archive'] {
	display: block;
}

/* ============================================================================
   COMPOSITION I — EDITORIAL ASYMMETRIC FOLIO (Beloved 01 Evolution)
   7:5 Spread (with Quiet Personal Epigraph & Links) -> Left-Large/Right-Compact Serif Blog -> Gallery -> 3-Col Archive
   ============================================================================ */
.folio-hero {
	display: grid;
	grid-template-columns: minmax(0, 1.22fr) minmax(0, 0.78fr);
	gap: clamp(36px, 5.5vw, 80px);
	align-items: start;
	margin-bottom: var(--space-section);
}

html[data-naked='1'] .folio-hero {
	grid-template-columns: minmax(0, 660px);
}

.folio-hero__byline {
	margin: 0 0 12px;
	font-size: 13px;
	color: var(--ink-muted);
}

.folio-hero__title {
	margin: 0 0 28px;
	font-family: var(--font-display);
	font-size: var(--text-display);
	font-weight: var(--title-weight);
	letter-spacing: var(--title-tracking);
	line-height: 1.08;
	color: var(--ink);
}

/* Complete Verbatim Personal Preface — 《一些多余的话》 */
.personal-letter {
	max-width: 54ch;
	margin: 0 0 32px;
}

.personal-letter__heading {
	margin: 0 0 16px;
	font-family: var(--font-editorial-title);
	font-size: 15px;
	font-weight: 500;
	letter-spacing: 0.04em;
	color: var(--ink-muted);
}

.personal-letter p {
	margin: 0 0 11px;
	font-family: var(--font-prose);
	font-size: 15.5px;
	line-height: 1.94;
	text-wrap: pretty;
	color: var(--ink);
}

.personal-letter__vows {
	margin: 18px 0;
	padding: 2px 0 2px 16px;
	border-left: 1px solid color-mix(in srgb, var(--accent) 44%, transparent);
}

.personal-letter__vows p {
	margin: 0 0 4px;
	line-height: 1.88;
}

.personal-letter__vows p:last-child {
	margin-bottom: 0;
}

.personal-letter p.is-closing {
	color: var(--ink-secondary);
}

.folio-signature {
	padding-top: 18px;
	border-top: 1px solid color-mix(in srgb, var(--rule) 75%, transparent);
}

.folio-signature__links {
	display: flex;
	flex-wrap: wrap;
	align-items: baseline;
	gap: 6px 20px;
	font-size: 13px;
	color: var(--ink-muted);
}

.folio-signature__links a {
	transition: color var(--dur-micro) var(--ease-editorial);
}

.folio-signature__links a:hover {
	color: var(--accent);
}

.folio-hero__art {
	margin: 12px 0 0;
}

.folio-hero__plate {
	aspect-ratio: 3 / 4.25;
}

/* Folio Recent Essays — Beloved Left Large Lead + Right Compact List (Unified Literary Serif Typography!) */
.folio-writing {
	padding-top: 44px;
	border-top: 1px solid var(--rule);
	margin-bottom: var(--space-section);
}

.folio-writing__split {
	display: grid;
	grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.98fr);
	gap: 36px clamp(44px, 6.2vw, 88px);
	align-items: start;
}

.lead-essay {
	display: block;
}

.lead-essay__meta {
	font-size: 12.5px;
	color: var(--ink-muted);
	margin-bottom: 10px;
}

.lead-essay__title {
	margin: 0 0 14px;
	font-family: var(--font-editorial-title);
	font-size: clamp(1.42rem, 2.3vw, 1.72rem);
	font-weight: 500;
	line-height: 1.42;
	letter-spacing: 0.015em;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.lead-essay:hover .lead-essay__title {
	color: var(--accent);
}

.lead-essay__excerpt {
	margin: 0;
	font-family: var(--font-prose);
	font-size: 15px;
	line-height: 1.98;
	text-wrap: pretty;
	color: var(--ink-secondary);
	max-width: 48ch;
}

.lead-essay__more {
	display: inline-block;
	font-family: var(--font-editorial-title);
	font-size: 13.5px;
	color: var(--accent);
	border-bottom: 1px solid color-mix(in srgb, var(--accent) 42%, transparent);
	padding-bottom: 2px;
}

.compact-essays {
	list-style: none;
	margin: 0;
	padding: 0;
}

.compact-essays li {
	border-bottom: 1px solid color-mix(in srgb, var(--rule) 72%, transparent);
}

.compact-essays li:first-child a {
	padding-top: 2px;
}

.compact-essays a {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 18px;
	padding: 15px 0;
	transition: color var(--dur-micro) var(--ease-editorial);
}

/* Literary Serif instead of stiff system HeiTi! */
.compact-essays__title {
	font-family: var(--font-editorial-title);
	font-size: 16px;
	font-weight: 500;
	line-height: 1.5;
	letter-spacing: 0.015em;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.compact-essays a:hover .compact-essays__title {
	color: var(--accent);
}

.compact-essays__date {
	font-size: 12.5px;
	font-variant-numeric: tabular-nums;
	color: var(--ink-muted);
	white-space: nowrap;
}

/* Folio Gallery: Asymmetric 1 Large + Curatorial Note & 2 Sub-Plates on Unified Tonal Mat */
.folio-gallery {
	padding-top: 44px;
	border-top: 1px solid var(--rule);
	margin-bottom: var(--space-section);
}

.folio-gallery__grid {
	display: grid;
	grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
	gap: 28px;
	align-items: stretch;
}

.folio-gallery__side {
	display: flex;
	flex-direction: column;
	justify-content: space-between;
	gap: 28px;
}

.folio-gallery__note {
	padding-top: 4px;
}

.folio-gallery__note p {
	margin: 0 0 14px;
	font-family: var(--font-prose);
	font-size: 14.5px;
	line-height: 1.9;
	text-wrap: pretty;
	color: var(--ink-secondary);
	max-width: 38ch;
}

.folio-gallery__link {
	display: inline-block;
	font-family: var(--font-editorial-title);
	font-size: 13.5px;
	color: var(--accent);
	border-bottom: 1px solid color-mix(in srgb, var(--accent) 42%, transparent);
	padding-bottom: 2px;
}

.folio-gallery__subgrid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 20px;
}

.folio-gallery__main-plate {
	aspect-ratio: 4 / 4.8;
}

.folio-gallery__sub-plate {
	aspect-ratio: 3 / 4;
}

/* Folio Archive: Open 3-column unboxed directory */
.folio-archive {
	padding-top: 40px;
	border-top: 1px solid var(--rule);
	margin-bottom: var(--space-8);
}

.folio-archive__cols {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 28px 44px;
}

.folio-archive__cols h3 {
	margin: 0 0 8px;
	font-family: var(--font-display);
	font-size: 17px;
	font-weight: 500;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.folio-archive__cols a:hover h3 {
	color: var(--accent);
}

.folio-archive__cols p {
	margin: 0;
	font-family: var(--font-prose);
	font-size: 14px;
	line-height: 1.85;
	color: var(--ink-secondary);
}

/* ============================================================================
   COMPOSITION II — MONOGRAPHIC VERTICAL SANCTUARY (Pure Air + Wide Panoramic Interlude)
   ============================================================================ */
.sanctuary-opening {
	max-width: 640px;
	margin: clamp(24px, 6vh, 68px) auto clamp(72px, 11vh, 128px);
}

.sanctuary-opening__place {
	margin: 0 0 18px;
	font-size: 13px;
	color: var(--ink-muted);
}

.sanctuary-opening__title {
	margin: 0 0 32px;
	font-family: var(--font-display);
	font-size: clamp(2.5rem, 5vw, 3.85rem);
	font-weight: var(--title-weight);
	letter-spacing: var(--title-tracking);
	line-height: 1.08;
	color: var(--ink);
}

.sanctuary-opening p {
	margin: 0 0 18px;
	font-family: var(--font-prose);
	font-size: 16.5px;
	line-height: var(--prose-leading);
	color: var(--ink);
}

.sanctuary-opening p + p {
	color: var(--ink-secondary);
}

.sanctuary-interlude {
	margin: 0 auto clamp(76px, 11vh, 124px);
}

.sanctuary-triptych {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 20px;
}

.sanctuary-triptych__plate {
	aspect-ratio: 3 / 3.85;
}

.sanctuary-essays {
	max-width: 640px;
	margin: 0 auto clamp(72px, 10vh, 116px);
}

.sanctuary-essay-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 30px;
}

.sanctuary-essay-list a {
	display: block;
}

.sanctuary-essay-list__head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	gap: 16px;
}

.sanctuary-essay-list__title {
	margin: 0;
	font-family: var(--font-editorial-title);
	font-size: 18px;
	font-weight: 500;
	letter-spacing: 0.015em;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.sanctuary-essay-list a:hover .sanctuary-essay-list__title {
	color: var(--accent);
}

.sanctuary-essay-list__date {
	font-size: 12.5px;
	font-variant-numeric: tabular-nums;
	color: var(--ink-muted);
	white-space: nowrap;
}

.sanctuary-essay-list__excerpt {
	margin: 7px 0 0;
	font-family: var(--font-prose);
	font-size: 14.5px;
	line-height: 1.85;
	color: var(--ink-secondary);
}

.sanctuary-ledger {
	max-width: 640px;
	margin: 0 auto clamp(64px, 9vh, 96px);
	padding-top: 40px;
	border-top: 1px solid var(--rule);
}

.ledger-list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.ledger-list li {
	border-bottom: 1px solid color-mix(in srgb, var(--rule) 72%, transparent);
}

.ledger-list a {
	display: grid;
	grid-template-columns: 150px minmax(0, 1fr);
	gap: 8px 24px;
	align-items: baseline;
	padding: 18px 0;
}

.ledger-list strong {
	font-family: var(--font-display);
	font-size: 16px;
	font-weight: 500;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.ledger-list a:hover strong {
	color: var(--accent);
}

.ledger-list span {
	font-family: var(--font-prose);
	font-size: 14px;
	line-height: 1.8;
	color: var(--ink-secondary);
}

/* ============================================================================
   COMPOSITION III — CURATED ARCHIVE & SALON GRID (12-Col Architectural Index + Offset Wall)
   ============================================================================ */
.archive-top {
	display: grid;
	grid-template-columns: repeat(12, minmax(0, 1fr));
	gap: 24px;
	align-items: start;
	padding-bottom: 48px;
	border-bottom: 1px solid var(--rule);
	margin-bottom: 56px;
}

.archive-top__statement {
	grid-column: 1 / 8;
}

.archive-top__statement h1 {
	margin: 0 0 20px;
	font-family: var(--font-display);
	font-size: clamp(2.25rem, 4.2vw, 3.3rem);
	font-weight: var(--title-weight);
	letter-spacing: var(--title-tracking);
	line-height: 1.1;
	color: var(--ink);
}

.archive-top__statement p {
	margin: 0;
	font-family: var(--font-prose);
	font-size: 15.5px;
	line-height: var(--prose-leading);
	color: var(--ink-secondary);
	max-width: 50ch;
}

.archive-top__map {
	grid-column: 9 / 13;
	padding-top: 6px;
}

.archive-map-list {
	list-style: none;
	margin: 0;
	padding: 0;
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.archive-map-list a {
	display: flex;
	justify-content: space-between;
	align-items: baseline;
	gap: 12px;
	padding-bottom: 10px;
	border-bottom: 1px solid color-mix(in srgb, var(--rule) 72%, transparent);
	font-size: 13.5px;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.archive-map-list a:hover {
	color: var(--accent);
}

.archive-map-list span {
	font-size: 12.5px;
	color: var(--ink-muted);
}

.archive-salon {
	display: grid;
	grid-template-columns: repeat(12, minmax(0, 1fr));
	gap: 28px;
	align-items: start;
	margin-bottom: var(--space-9);
}

.archive-salon__writing {
	grid-column: 1 / 6;
}

html[data-naked='1'] .archive-salon__writing {
	grid-column: 1 / 9;
}

.archive-pull {
	margin: 0 0 28px;
	padding: 0 0 26px;
	border-bottom: 1px solid var(--rule);
}

.archive-pull__meta {
	font-size: 12.5px;
	color: var(--ink-muted);
	margin-bottom: 8px;
}

.archive-pull h2 {
	margin: 0 0 12px;
	font-family: var(--font-editorial-title);
	font-size: 1.5rem;
	font-weight: 500;
	line-height: 1.38;
	letter-spacing: 0.015em;
}

.archive-pull p {
	margin: 0 0 14px;
	font-family: var(--font-prose);
	font-size: 14.5px;
	line-height: 1.9;
	color: var(--ink-secondary);
}

.archive-pull__link {
	font-family: var(--font-editorial-title);
	font-size: 13px;
	color: var(--accent);
	text-decoration: underline;
	text-underline-offset: 4px;
}

.archive-compact-list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.archive-compact-list li {
	border-bottom: 1px solid color-mix(in srgb, var(--rule) 65%, transparent);
}

.archive-compact-list a {
	display: flex;
	justify-content: space-between;
	align-items: baseline;
	gap: 14px;
	padding: 13px 0;
	font-family: var(--font-editorial-title);
	font-size: 15px;
	font-weight: 500;
	letter-spacing: 0.015em;
	color: var(--ink);
	transition: color var(--dur-micro) var(--ease-editorial);
}

.archive-compact-list a:hover {
	color: var(--accent);
}

.archive-compact-list time {
	font-family: var(--font-sans);
	font-size: 12px;
	font-weight: 400;
	color: var(--ink-muted);
	white-space: nowrap;
}

.archive-salon__wall {
	grid-column: 7 / 13;
	display: grid;
	grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
	gap: 22px;
	align-items: start;
}

.archive-wall__offset {
	margin-top: 52px;
}

.archive-wall__plate-a {
	aspect-ratio: 3 / 4.2;
}

.archive-wall__plate-b {
	aspect-ratio: 3 / 4;
}

.archive-epilogue {
	display: grid;
	grid-template-columns: repeat(12, minmax(0, 1fr));
	gap: 24px;
	padding-top: 44px;
	border-top: 1px solid var(--rule);
	margin-bottom: var(--space-8);
}

.archive-epilogue__aside {
	grid-column: 1 / 4;
}

.archive-epilogue__body {
	grid-column: 5 / 12;
}

@media (max-width: 1080px) {
	.archive-epilogue__aside,
	.archive-epilogue__body {
		grid-column: 1 / 13;
	}
}

@media (max-width: 1080px) {
	.archive-top__statement,
	.archive-top__map,
	.archive-salon__writing,
	.archive-salon__wall {
		grid-column: 1 / 13;
	}
}

@media (max-width: 900px) {
	.folio-hero,
	.folio-writing__split,
	.folio-gallery__grid,
	.folio-archive__cols,
	.sanctuary-triptych,
	.archive-salon__wall {
		grid-template-columns: minmax(0, 1fr);
		gap: 26px;
	}
	.archive-wall__offset {
		margin-top: 0;
	}
	.ledger-list a {
		grid-template-columns: minmax(0, 1fr);
		gap: 4px;
	}
	.sanctuary-essay-list__head {
		flex-direction: column;
		gap: 3px;
	}
	.folio-gallery__subgrid .art-caption {
		flex-direction: column;
		gap: 2px;
	}
}
~~~

## 原型文案和数据

~~~typescript
import telystaPortrait from '@site/assets/images/accordion/accordion_telysta.webp';
import weiserPortrait from '@site/assets/images/accordion/accordion_weiser.webp';
import weiserArtNouveau from '@site/assets/images/accordion/accordion_weiser_artnouveau.webp';
import lilyBotanical from '@site/assets/images/decorations/lily-and-ribbon.webp';

// Real published essays from src/content/weiser-posts/ (zero invented titles, dates, or stats)
export interface RealEssayItem {
	slug: string;
	date: string;
	title: string;
	excerpt: string;
	category: string;
	featuredInReader?: boolean;
}

export const RECENT_ESSAYS: RealEssayItem[] = [
	{
		slug: 'humanity',
		date: 'Nov 22, 2026',
		title: '人类完蛋啦！',
		excerpt: '由一场关于数学猜想与智能边界的深夜随想引出，记录面对技术急剧变化时的真实困惑与反思。',
		category: 'Letters',
	},
	{
		slug: 'hoja-skeb',
		date: 'Nov 15, 2026',
		title: 'HojaさんへのSkebリクエスト：Weiserの魔女姿',
		excerpt: '私も絵の練習を始めてみたのですが、自分で描いてみて初めて、Hojaさんの色使いや形を捉える力がどれほど素晴らしいものかを実感しています。',
		category: 'Portraits',
	},
	{
		slug: 'ebooks-module',
		date: 'Nov 14, 2026',
		title: '新增电子书模块',
		excerpt: '采用 Cloudflare R2 对象存储进行私人书库整理与分发，记录电子书在线阅读与目录归档的搭建过程。',
		category: 'Notes',
	},
	{
		slug: 'byzantium',
		date: 'Nov 3, 2026',
		title: '《拜占庭的赠礼》阅读笔记',
		excerpt: '从西欧的人文主义、伊斯兰世界的翻译运动到斯拉夫地区的宗教与文字，整理拜占庭文明的传播、转化与延续。',
		category: 'Reading',
		featuredInReader: true,
	},
	{
		slug: 'lamy2000',
		date: 'Sep 12, 2026',
		title: 'Lamy2000的使用体验',
		excerpt: '继英雄 100 与写乐之后入手 EF 尖 LAMY 2000，记录握持重量、活塞上墨、奶油般顺滑的笔触与出墨的真实不足。',
		category: 'Collection',
		featuredInReader: true,
	},
	{
		slug: 'pomegranate',
		date: 'Sep 10, 2026',
		title: '草木有时：玛瑙石榴离开在晚风吹拂的夜晚',
		excerpt: '玛瑙石榴在尚未开花时便离开了，记下那段观察枝叶、花萼与晚风的短短草木时光。',
		category: 'Notes',
	},
];

// Quiet destination links directly reflecting real site spaces & real copy from src/config/pages/home.ts
export const QUIET_SPACES = [
	{
		name: 'Library',
		href: '/ebooks/',
		note: '电子书是人类进步的电梯。整理个人阅读藏书与在线阅读书架。',
	},
	{
		name: 'Gallery',
		href: '/gallery/',
		note: '笔已经自己在画了！收纳个人原创角色插画、Skeb 委托与设定图。',
	},
	{
		name: 'Resources',
		href: '/resources/',
		note: '收藏值得留下的资料，包括《元素法典》等专题整理。',
	},
	{
		name: 'Annals ↗',
		href: 'https://annals.telysta.com',
		external: true,
		note: '一些过去的故事——独立的架空历史与世界观编年史站点。',
	},
	{
		name: 'Tea Salon',
		href: '/salon/',
		note: '留给来访者的安静留言簿与轻话题交流角落。',
	},
];

// Lowered-priority personal creative works using real verified repository assets (hidden in ?naked=1 mode)
export const PERSONAL_CREATIVE_WORKS = {
	heading: '个人创作与画廊一隅',
	intro:
		'除日常写作与读书笔记之外，我也长期构思自己的架空世界观与原创角色，并陆续向喜爱的画师约稿留存。它们是这个空间里偏爱视觉与故事的一面。',
	featuredPortrait: {
		image: telystaPortrait,
		title: 'Telysta',
		caption: '原创角色立绘 · 收录于 Gallery 与《龙冠枯荣》编年史',
	},
	studies: [
		{
			image: weiserPortrait,
			title: 'Weiser · 礼服立绘',
			caption: 'Gallery · Commission',
			fit: 'cover',
		},
		{
			image: weiserArtNouveau,
			title: 'Weiser · 装饰画风委托',
			caption: 'Gallery · Art Nouveau',
			fit: 'cover',
		},
		{
			image: lilyBotanical,
			title: '百合与绯带 · 水彩习作',
			caption: 'Botanical Study',
			fit: 'contain',
		},
	],
};

// Authentic long-form essays straight from src/content/weiser-posts/ for /essay reading verification
export interface RealFullEssay {
	id: 'byzantium' | 'lamy2000';
	title: string;
	subtitle?: string;
	date: string;
	category: string;
	epigraph?: { text: string; attribution: string };
	sections: Array<{
		heading?: string;
		subheading?: string;
		paragraphs: string[];
		callout?: string;
	}>;
}

export const FULL_ESSAYS: Record<'byzantium' | 'lamy2000', RealFullEssay> = {
	byzantium: {
		id: 'byzantium',
		title: '《拜占庭的赠礼》阅读笔记',
		subtitle: 'Reading Notes on Sailing from Byzantium',
		date: 'November 3, 2026',
		category: 'Reading · History',
		epigraph: {
			text: '“呜呼，我的城，你以前高高地坐在宝座上，走路的步伐又宽又阔气，宏伟中透出俊秀，身形更为漂亮；现如今，你那华美的服装和优雅的皇室面纱被撕破，闪亮动人的双眸也变得黯淡无光。”',
			attribution: '尼基塔斯·候尼亚迪',
		},
		sections: [
			{
				paragraphs: [
					'花费了一段时间，总算将这本《拜占庭的赠礼》阅读完毕了。这是一本后浪出版社出版的书籍，阅读体验、质感与收获，比起前不久放弃的《新月与玫瑰》高了不止一个数量级。翻译、排版都赏心悦目，是一本夯实对拜占庭了解的见微知著、触类旁通的有用之书。然而就内容而言，和其标题相关性较小，叙事的跳脱性也比较高，因此在阅读之后整理成文字，还是花费了不少时间。',
				],
			},
			{
				heading: '拜占庭的赠礼',
				paragraphs: [
					'文如其名，拜占庭的赠礼，本来我想的可能是其所诞生的文化、艺术、历史与思想，实际上大差不差，不过赠礼的对象并非抽象的后人，而是具体的欧洲、伊斯兰与俄罗斯。前者承接了罗马的法统想象，伊斯兰的相关文化诞生于罗马影响之下却又超越了它的桎梏，俄罗斯则在漫长演进中继承了拜占庭的礼仪与东正教传统。如今将具体细节整理下来，以供自己与需要的人日后回头再看。',
				],
			},
			{
				heading: '拜占庭与欧洲',
				subheading: '罗马的遗产与拉文纳',
				paragraphs: [
					'拜占庭的遗产最直接的继承者便是欧洲。且不论罗马帝国留下的无数典籍与器物，第四次十字军东征时的洗劫也将大量珍宝转移至意大利与法兰西。威尼斯的圣马可教堂正是模仿君士坦丁堡的圣使徒教堂修建，并以这些战利品点缀；而拉文纳圣维塔莱教堂中的狄奥多拉镶嵌画，则是其曾经位于拜占庭统治之下的真实见证。',
				],
				callout: '欧洲最有生气的拜占庭遗迹在意大利，意大利最有生气的拜占庭遗址在拉文纳。',
			},
			{
				subheading: '波爱休斯与缮写室的微光',
				paragraphs: [
					'波爱休斯是最后一个罗马哲学家与经院哲学先驱，也是西欧很长一段时间里最后一位掌握古希腊语并兼具深远影响力的学者。他的著述涵盖代数、音乐理论、天文、修辞、哲学与神学，独力支撑了中世纪西方的教育课程，其背后贯穿着一个核心命题：conjungere rationem fidemque——即后来托马斯·阿奎那同样直面的信仰与理性结合的问题。',
					'卡西奥多洛斯继承了他的职务，在拜占庭西征后远赴君士坦丁堡，亲眼见到圣索菲亚大教堂在重建中拔地而起。回到意大利后，他创立了维瓦里乌姆修道院。这所修道院早已消失，却因拥有西方第一间缮写室而名垂青史；即便对异教书籍并无个人偏爱，他依然为之建立了图书馆并妥善保存。',
				],
			},
			{
				subheading: '帕列奥列格文艺复兴与希腊语的西传',
				paragraphs: [
					'1261 年拜占庭收复君士坦丁堡之后，帝国在持续百年的内忧外患下，反倒孕育出最后的文化繁荣——“帕列奥列格文艺复兴”。随着帝国步入黄昏，瓦尔拉姆、凯多内斯、赫里索洛拉斯与贝萨里翁等学者相继西行，将荷马、柏拉图与数百份希腊语手抄本带往佛罗伦萨、威尼斯与罗马。他们或许未能阻止帝国的毁灭，却将积累千年的古典知识火种永远保存了下来。',
				],
			},
		],
	},
	lamy2000: {
		id: 'lamy2000',
		title: 'Lamy2000的使用体验',
		subtitle: 'My Experience with the LAMY 2000',
		date: 'September 12, 2026',
		category: 'Collection',
		sections: [
			{
				paragraphs: [
					'Lamy2000 应该属于入门钢笔的终点之一了。继大学时代拥有了英雄 100、写乐万年织之后，我也终于拥有了一支 EF 尖的 Lamy2000。在搭配恒生墨水使用几天之后，可以分享一下自己的真实感受。',
				],
			},
			{
				heading: '握持与上墨',
				paragraphs: [
					'就使用体验来说，这支笔目前没有给我带来特别大的惊艳之感。上手第一感觉是“重量”，相比于我其他两支钢笔，Lamy2000 着实有不少沉甸甸的手感，这还只是玻璃纤维材质，另一款全钢材质只会更重。笔身整体有浑然一体的圆润感，合适的粗糙度抚摸手感不错；但拔出笔帽时会有一种沉重的磨砂感，略微令人不适，笔夹的轻微晃动也削弱了它作为工业品的精良美感。',
					'上墨方式与其他钢笔不同，它的墨囊与笔身融为一体。笔尾藏着一个旋钮，轻轻一旋便会弹出并接入内部活塞，旋转时阻尼感明显增强，从此不必拆开笔身便可以直接注墨，日常使用着实方便不少。',
				],
			},
			{
				heading: '书写体验与综合评价',
				paragraphs: [
					'丝滑！无比的丝滑！相比于写乐写字时的挲挲感，Lamy2000 的笔触完全像滑动的奶油，一不留神便已滑出笔迹。笔锋自然，书写流畅，我非常喜欢这种滑润的感觉，它果然无愧于“杜康”之美誉。',
					'然而出墨体验就不太理想了：EF 尖大约在 0.5mm 左右，用尺子量也确实符合标准，但搭配当前墨水略显浅淡且微晕，写中文笔画密集处容易粘连。之后打算换一瓶“极黑”墨水再试。总体而言，它外观极度内敛，不张扬也不惊艳，只是一支踏实做到位的日用终点钢笔。',
				],
			},
		],
	},
};
~~~
