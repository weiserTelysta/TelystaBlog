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
