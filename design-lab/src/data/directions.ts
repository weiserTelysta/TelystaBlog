export type DirectionId = 'editorial' | 'stone' | 'nocturne';
export type LogoVariantId = 'wordmark' | 'silhouette' | 'emblem';
export type PatternId = 'none' | 'rococo-filigree' | 'rococo-camellia' | 'wind';
export type SectionId = 'prologue' | 'essays' | 'gallery' | 'library' | 'resources' | 'salon' | 'links';

export interface ArtDirectionSpec {
	id: DirectionId;
	code: string;
	name: string;
	chineseName: string;
	originNote: string;
	summary: string;
	colorPhilosophy: string;
	typographyNote: string;
}

export interface NavItemSpec {
	id: SectionId;
	label: string;
	shortCode: string;
	internalRoute: string;
	labHref?: string;
	gradientMood: string;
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
}

export interface PatternSpec {
	id: Exclude<PatternId, 'none'>;
	code: string;
	name: string;
	chineseName: string;
	tilePx: number;
	file: string;
	medium: string;
	designNote: string;
}

export const ART_DIRECTIONS: ArtDirectionSpec[] = [
	{
		id: 'editorial',
		code: '01',
		name: 'Modern Editorial Neutral',
		chineseName: '现代编辑柔和暖光',
		originNote: '新增中性对照方案（柔和暖色渐变 + 暖纸中性阶）',
		summary: '以独立艺术出版物与个人书房为基准：柔和暖色大气渐变托底、克制暖炭墨与赤绯强调，搭配极低显色洛可可手绘暗纹，华丽却绝不喧宾夺主。',
		colorPhilosophy: '统一暖白纸中性阶 + 随栏目微调的极淡柔和氛围渐变（暖杏→冷雾空气→自然浅绿），全站明度连贯、零突兀跳变。',
		typographyNote: '正常大小写人文标题 + 温润中文正文（650px 行宽 / 1.98 行高），靠版式比例与留白成立。',
	},
	{
		id: 'stone',
		code: '02',
		name: 'Architectural Stone',
		chineseName: '清朗白石空气感（原 III 纠偏）',
		originNote: '保留方向 III 并融入冷调空气渐变',
		summary: '去除旧版杂乱装饰框，保留明净克制的建筑专著比例；以清透冷调空气渐变 + 瑞士双栏目录节奏呈现理性而通透的个人空间。',
		colorPhilosophy: '统一清透浅石中性阶 + 柔和冷调空气渐变（浅天青/淡雾紫微光）+ 沉静石板青强调色。',
		typographyNote: '干净现代无衬线标题搭配清晰双栏编目，理性、利落、通透。',
	},
	{
		id: 'nocturne',
		code: '03',
		name: 'Unified Nocturne',
		chineseName: '沉夜氛围书房（原 V 纠偏）',
		originNote: '保留方向 V · 全局一致深色氛围渐变',
		summary: '承接原 telysta.com 的暗夜静谧感，叠加极柔和的深靛/暗梅夜色氛围渐变与暗浮雕洛可可暗纹，从首页到长文一以贯之的低眩光护眼深色空间。',
		colorPhilosophy: '统一深墨夜色 OKLCH 阶 + 低饱和深色氛围微光渐变 + 柔和月光雾绯点缀（WCAG 全面高于 6.5:1）。',
		typographyNote: '针对深底微增行距（2.02）与温和雾白文字，避免高对比刺眼，夜间沉浸与阅读俱佳。',
	},
];

export const LOGO_CANDIDATES: LogoCandidateSpec[] = [
	{
		id: 'wordmark',
		code: 'Logo A',
		name: 'Pure Typographic Wordmark',
		rationale: '零图形干扰，仅以精致字重、比例与克制字距建立识别，小尺寸与折叠态均绝对清晰。',
	},
	{
		id: 'silhouette',
		code: 'Logo B',
		name: 'Refined Silhouette & Overlaid Wordmark',
		rationale: '提炼「线条 + 微抬头侧影 + 飞舞发丝」的干净单色轮廓，剔除原位图肩章与杂笔，让字标真正叠合在飞舞发丝之上，无多余副标题。',
	},
	{
		id: 'emblem',
		code: 'Logo C',
		name: 'Minimal Profile Mark + Wordmark',
		rationale: '将微抬头飞发侧影浓缩为 28px 极简开敞线条印记，与单行字标并置；侧栏折叠时印记自然留存。',
	},
];

export const PRIMARY_NAV: NavItemSpec[] = [
	{ id: 'prologue', label: 'Prologue', shortCode: 'Pr', internalRoute: '/', labHref: '/', gradientMood: '柔和暖色渐变' },
	{ id: 'essays', label: 'Essays', shortCode: 'Es', internalRoute: '/blog/', labHref: '/essay', gradientMood: '温润纸雾渐变' },
	{ id: 'gallery', label: 'Gallery', shortCode: 'Ga', internalRoute: '/gallery/', gradientMood: '冷调空气渐变 / 深色氛围' },
	{ id: 'library', label: 'Library', shortCode: 'Li', internalRoute: '/ebooks/', gradientMood: '自然色彩渐变' },
	{ id: 'resources', label: 'Resources', shortCode: 'Re', internalRoute: '/resources/', gradientMood: '自然浅石渐变' },
	{ id: 'salon', label: 'Tea Salon', shortCode: 'Ts', internalRoute: '/salon/', gradientMood: '柔和暖粉雾渐变' },
	{ id: 'links', label: 'Links', shortCode: 'Ln', internalRoute: '/links/', gradientMood: '清浅暖白渐变' },
];

export const SECONDARY_NAV: SecondaryNavItem[] = [
	{ id: 'about', label: 'About', shortCode: 'Ab', internalRoute: '/about/' },
	{ id: 'rss', label: 'RSS', shortCode: 'Rs', internalRoute: '/rss.xml' },
	{ id: 'console', label: 'Console', shortCode: 'Co', internalRoute: '/console/' },
];

export const PATTERNS: PatternSpec[] = [
	{
		id: 'rococo-filigree',
		code: 'Pattern 01',
		name: 'Rococo Filigree Arabesque',
		chineseName: '洛可可法式卷草花丝（绘画四方连续）',
		tilePx: 400,
		file: '/patterns/rococo-filigree.webp',
		medium: '手绘铜版线描 · 数学四向镜像无缝蒙版',
		designNote: '直接绘画而成的 18 世纪法式洛可可 C 形卷草与空心涡卷锦缎，中心留有通透气口；经 4 向镜像校准实现像素级零接缝四方连续，在 5.5% 极低显色下华丽而克制。',
	},
	{
		id: 'rococo-camellia',
		code: 'Pattern 02',
		name: 'Rococo Camellia Silk Damask',
		chineseName: '洛可可茶花蔷薇织锦（绘画四方连续）',
		tilePx: 420,
		file: '/patterns/rococo-camellia.webp',
		medium: '手绘雕刻阴影 · 数学四向镜像无缝蒙版',
		designNote: '结合重瓣茶花、古典蔷薇与阿坎瑟斯卷叶的华丽洛可可织锦浮雕纹样，支持浅底盲压与深底暗纹丝绒自适应着色，兼顾仪式感与长文空气感。',
	},
	{
		id: 'wind',
		code: 'Pattern 03',
		name: 'Wind & Handmade Paper',
		chineseName: '微风长线与抄纸肌理（极简对照）',
		tilePx: 280,
		file: '/patterns/wind-paper.svg',
		medium: '极简矢量对照',
		designNote: '作为洛可可华丽暗纹的极简对照组：仅以连续风线与稀疏手工抄纸短纤衬托极简阅读情绪。',
	},
];
