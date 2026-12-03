export type CompositionId = 'folio' | 'sanctuary' | 'archive';
export type PaletteId = 'warm' | 'cool' | 'nocturne';
export type LogoVariantId = 'wordmark' | 'silhouette' | 'emblem';
export type SectionId = 'prologue' | 'essays' | 'series' | 'gallery' | 'library' | 'resources' | 'salon' | 'links' | 'about';
export type PatternKey =
	| 'rococo-filigree'
	| 'rococo-camellia'
	| 'rococo-lily'
	| 'rococo-acanthus'
	| 'rococo-celestial'
	| 'rococo-porcelain'
	| 'rococo-trellis';
export type PatternMode = 'auto' | 'none' | PatternKey;

export interface CompositionSpec {
	id: CompositionId;
	code: string;
	name: string;
	chineseName: string;
	spatialConcept: string;
	focalPoint: string;
	rhythmSummary: string;
}

export interface PaletteSpec {
	id: PaletteId;
	code: string;
	name: string;
	chineseName: string;
	temperatureRule: string;
	summary: string;
}

export interface NavItemSpec {
	id: SectionId;
	label: string;
	shortCode: string;
	internalRoute: string;
	labHref?: string;
	patternId: PatternKey;
}

export interface SecondaryNavItem {
	id: 'about' | 'rss' | 'console';
	label: string;
	shortCode: string;
	internalRoute: string;
}

export interface LogoCandidateSpec {
	id: LogoVariantId;
	code: string;
	name: string;
	rationale: string;
	approved?: boolean;
}

export interface PatternSpec {
	id: PatternKey;
	sectionId: SectionId;
	sectionLabel: string;
	code: string;
	name: string;
	chineseName: string;
	tilePx: number;
	file: string;
	medium: string;
	designNote: string;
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

export const PALETTES: PaletteSpec[] = [
	{
		id: 'warm',
		code: 'Palette A',
		name: 'Warm Daylight Mist',
		chineseName: '统一暖光纸系',
		temperatureRule: '全站色温严格锁定在暖纸域（H 68°–82°），栏目仅作极微暖度/明度变化，绝不冷暖跳变。',
		summary: '柔和暖杏米白氛围渐变 + 温润炭墨正文 + 克制深赤绯单一强调色，适合温厚书房与日常随笔。',
	},
	{
		id: 'cool',
		code: 'Palette B',
		name: 'Cool Gallery Air',
		chineseName: '统一冷调空气系（原 III 演进）',
		temperatureRule: '全站色温严格锁定在清透冷石域（H 220°–260°），零发灰发闷，绝不突跳暖橙。',
		summary: '极淡天青雾紫空气渐变 + 清朗石墨正文 + 沉静石板蓝单一强调色，明亮通透、具现代画廊感。',
	},
	{
		id: 'nocturne',
		code: 'Palette C',
		name: 'Deep Nocturne Velvet',
		chineseName: '统一沉夜氛围系（原 V 演进）',
		temperatureRule: '全站（含长文阅读页）严格锁定在低眩光深墨夜色域（H 248°–278°），彻底告别暗亮割裂。',
		summary: '深靛暗梅柔和氛围渐变 + 柔和雾白低眩光正文 + 月光淡绯强调色，承接原站暗夜静谧感。',
	},
];

export const LOGO_CANDIDATES: LogoCandidateSpec[] = [
	{
		id: 'wordmark',
		code: 'Logo A',
		name: 'Pure Typographic Wordmark',
		rationale: '零图形干扰，仅凭精致字重、比例与克制字距建立识别，小尺寸与折叠态均绝对清晰。',
	},
	{
		id: 'silhouette',
		code: 'Logo B',
		name: 'Refined Silhouette & Overlaid Wordmark',
		rationale: '已获肯定：提炼「微抬头侧影 + 飞舞发丝」干净单色轮廓，让花体字标自然叠合于发丝之上；侧栏折叠时柔和过渡为精致侧影印记，与花体缩写呼应。',
		approved: true,
	},
	{
		id: 'emblem',
		code: 'Logo C',
		name: 'Minimal Profile Mark + Wordmark',
		rationale: '将微抬头飞发侧影浓缩为 28px 极简开敞线条印记，与单行字标并置；侧栏折叠时印记自然留存。',
	},
];

export const PRIMARY_NAV: NavItemSpec[] = [
	{ id: 'prologue', label: 'Prologue', shortCode: 'Pr', internalRoute: '/', labHref: '/', patternId: 'rococo-filigree' },
	{ id: 'essays', label: 'Essays', shortCode: 'Es', internalRoute: '/blog/', labHref: '/essays', patternId: 'rococo-camellia' },
	{ id: 'series', label: 'Series', shortCode: 'Se', internalRoute: '/series/', labHref: '/series', patternId: 'rococo-trellis' },
	{ id: 'gallery', label: 'Gallery', shortCode: 'Ga', internalRoute: '/gallery/', labHref: '/gallery', patternId: 'rococo-lily' },
	{ id: 'library', label: 'Library', shortCode: 'Li', internalRoute: '/ebooks/', labHref: '/library', patternId: 'rococo-acanthus' },
	{ id: 'resources', label: 'Resources', shortCode: 'Re', internalRoute: '/resources/', labHref: '/resources', patternId: 'rococo-celestial' },
	{ id: 'salon', label: 'Tea Salon', shortCode: 'Ts', internalRoute: '/salon/', patternId: 'rococo-porcelain' },
	{ id: 'links', label: 'Links', shortCode: 'Ln', internalRoute: '/links/', patternId: 'rococo-filigree' },
];

export const SECONDARY_NAV: SecondaryNavItem[] = [
	{ id: 'about', label: 'About', shortCode: 'Ab', internalRoute: '/about' },
	{ id: 'rss', label: 'RSS', shortCode: 'Rs', internalRoute: '/rss.xml' },
	{ id: 'console', label: 'Console', shortCode: 'Co', internalRoute: '/console/' },
];

export const PATTERNS: PatternSpec[] = [
	{
		id: 'rococo-filigree',
		sectionId: 'prologue',
		sectionLabel: 'Prologue',
		code: 'Filigree',
		name: 'Rococo Filigree Arabesque',
		chineseName: '洛可可法式卷草花丝',
		tilePx: 400,
		file: '/patterns/rococo-filigree.webp',
		medium: '绘画铜版线描 · 数学四向镜像无缝蒙版',
		designNote: 'Prologue 专属暗纹：18 世纪法式洛可可 C 形卷草与开敞涡卷，中心留有通透气口，若隐若现地铺展于正文与透明侧栏之下。',
	},
	{
		id: 'rococo-camellia',
		sectionId: 'essays',
		sectionLabel: 'Essays',
		code: 'Camellia',
		name: 'Rococo Camellia Silk Damask',
		chineseName: '洛可可茶花蔷薇织锦',
		tilePx: 420,
		file: '/patterns/rococo-camellia.webp',
		medium: '绘画雕刻浮雕 · 数学四向镜像无缝蒙版',
		designNote: 'Essays 专属暗纹：重瓣茶花、古典蔷薇与阿坎瑟斯卷叶织锦，在长文留白边缘形成极柔和的盲压书页质感。',
	},
	{
		id: 'rococo-lily',
		sectionId: 'gallery',
		sectionLabel: 'Gallery',
		code: 'Lily',
		name: 'Rococo Lily & Silk Ribbon',
		chineseName: '洛可可百合丝带花环',
		tilePx: 410,
		file: '/patterns/rococo-lily.webp',
		medium: '绘画铜版线描 · 数学四向镜像无缝蒙版',
		designNote: 'Gallery 专属暗纹：舒展的百合花瓣、飘逸丝带结与洛可可花丝，与画廊水彩作品遥相呼应。',
	},
	{
		id: 'rococo-acanthus',
		sectionId: 'library',
		sectionLabel: 'Library',
		code: 'Acanthus',
		name: 'French Bookbinding Acanthus',
		chineseName: '法式古籍盲压阿坎瑟斯卷叶',
		tilePx: 400,
		file: '/patterns/rococo-acanthus.webp',
		medium: '绘画铜版线描 · 数学四向镜像无缝蒙版',
		designNote: 'Library 专属暗纹：源自 18 世纪法国珍本装帧的盲压阿坎瑟斯卷叶与月桂花饰，赋予私人电子书室典藏书卷气。',
	},
	{
		id: 'rococo-celestial',
		sectionId: 'resources',
		sectionLabel: 'Resources',
		code: 'Brocade',
		name: 'French Silk Floral Brocade',
		chineseName: '法式奶油牡丹丝带提花织锦',
		tilePx: 420,
		file: '/patterns/rococo-celestial.webp',
		medium: '柔光缎面提花浮雕 · 菱形半错位无缝蒙版',
		designNote: 'Resources 专属暗纹：法式洛可可重瓣牡丹、茉莉星花与柔滑丝带提花，配合双层奶油亮光与暖杏底纹浮雕，呈现真实丝绸织物肌理。',
	},
	{
		id: 'rococo-porcelain',
		sectionId: 'salon',
		sectionLabel: 'Tea Salon',
		code: 'Porcelain',
		name: 'Sèvres Porcelain Tea Vine',
		chineseName: '塞夫勒青瓷茶藤与忍冬细纹',
		tilePx: 400,
		file: '/patterns/rococo-porcelain.webp',
		medium: '绘画铜版线描 · 数学四向镜像无缝蒙版',
		designNote: 'Tea Salon 专属暗纹：法式瓷器细绘茶花、忍冬蔓与轻盈花枝，为访客留言沙龙增添温和雅致的茶室氛围。',
	},
	{
		id: 'rococo-trellis',
		sectionId: 'series',
		sectionLabel: 'Series',
		code: 'Trellis',
		name: 'Rocaille Shell & Garden Trellis',
		chineseName: '洛可可贝壳格栅与风铃花蔓',
		tilePx: 420,
		file: '/patterns/rococo-trellis.webp',
		medium: '绘画铜版线描 · 菱形错位四方连续无缝蒙版',
		designNote: 'Series 专属暗纹：路易十五式洛可可贝壳浮雕、开敞菱格花窗与风铃花蔓，经菱形半错位拼接，优雅通透。',
	},
];

export const SECTION_PATTERN_MAP: Record<SectionId, PatternKey> = {
	prologue: 'rococo-filigree',
	essays: 'rococo-camellia',
	series: 'rococo-trellis',
	gallery: 'rococo-lily',
	library: 'rococo-acanthus',
	resources: 'rococo-celestial',
	salon: 'rococo-porcelain',
	links: 'rococo-filigree',
	about: 'rococo-porcelain',
};

export const MOTION_SPEC = [
	{
		category: 'Artistic',
		name: 'Editorial Image Curtain Reveal',
		initial: 'clip-path: inset(0 0 14% 0); opacity: 0',
		trigger: 'Initial viewport entry or composition switch',
		transform: 'Quiet vertical curtain unveil + opacity fade (no bounce, no float)',
		timing: '620ms · cubic-bezier(0.19, 1, 0.22, 1)',
		final: 'clip-path: inset(0); opacity: 1',
	},
	{
		category: 'Editorial',
		name: 'Hairline Rule Extension & Reading Progress Thread',
		initial: 'transform: scaleX(0) (origin left)',
		trigger: 'Section reveal / scroll progress on Essay page',
		transform: 'Horizontal hairline extension marking structural rhythm',
		timing: '480ms · cubic-bezier(0.22, 1, 0.36, 1)',
		final: 'transform: scaleX(1)',
	},
	{
		category: 'Micro-interaction',
		name: 'Choreographed Sidebar Morph (Full Text ↔ Calligraphic Script)',
		initial: '196px translucent rail · full labels · Logo B silhouette',
		trigger: 'Click collapse toggle or [ keyboard shortcut',
		transform: 'Silky width & canvas margin glide + zero-jump crossfade to 64px MonteCarlo script monograms & profile mark + right-gliding tooltip',
		timing: '380ms rail · 260ms crossfade · cubic-bezier(0.22, 1, 0.36, 1)',
		final: '64px calligraphic rail over continuous Rococo damask; reversed cleanly on expand',
	},
	{
		category: 'Ambient',
		name: 'Section-Specific Damask Crossfade (Zero Loops)',
		initial: 'Fixed atmospheric gradient + current section bespoke Rococo damask (~5.8% opacity)',
		trigger: 'Navigation section switch or palette switch ONLY (zero idle loops)',
		transform: 'Dual-layer gentle opacity crossfade between the 7 section watermarks',
		timing: '460ms · ease',
		final: 'Completely calm static plane; 100% elegant when all motion is off',
	},
];
