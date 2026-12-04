import { PRIMARY_NAV, type LogoVariantId, type PaletteId } from '@site/editorial/data/directions';

export const SECTION_SPECIMENS = [
	...PRIMARY_NAV,
	{ id: 'salon', label: 'Tea Salon' },
	{ id: 'links', label: 'Links' },
];

export interface PaletteSpec {
	id: PaletteId;
	code: string;
	name: string;
	chineseName: string;
	temperatureRule: string;
	summary: string;
}

export interface LogoCandidateSpec {
	id: LogoVariantId;
	code: string;
	name: string;
	rationale: string;
	approved?: boolean;
}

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
