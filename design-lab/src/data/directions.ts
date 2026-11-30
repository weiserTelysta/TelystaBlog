export type DirectionId = 'atelier' | 'shoji' | 'sanctuary' | 'folio' | 'nocturne';
export type PatternId = 'lattice' | 'camellia' | 'astrolabe' | 'shippo' | 'none';
export type SectionId = 'prologue' | 'essays' | 'gallery' | 'library' | 'resources' | 'salon' | 'links';
export type StageId = 'editorial' | 'luminous' | 'archway';

export interface ArtDirectionSpec {
	id: DirectionId;
	roman: string;
	name: string;
	englishName: string;
	tagline: string;
	defaultPattern: PatternId;
	defaultStage: StageId;
	polarity: 'light' | 'dual';
	keywords: string[];
	typographySummary: string;
	paletteSummary: string;
}

export const ART_DIRECTIONS: ArtDirectionSpec[] = [
	{
		id: 'atelier',
		roman: 'I',
		name: '压印织理画册',
		englishName: 'Atelier Linen Press',
		tagline: '漂白亚麻纸面 · 裁缝装帧定位线 · 赤丹绯红与古董黄铜',
		defaultPattern: 'camellia',
		defaultStage: 'editorial',
		polarity: 'light',
		keywords: ['亚麻压印', '裁缝工坊', '私印画册', '锋利与温柔并存'],
		typographySummary: 'Baskerville / Songti SC 衬线正文 + MonteCarlo 花体签名 + 等宽编目',
		paletteSummary: '漂白亚麻 #F6F3EE · 墨炭 #1C1A1B · 绯红 #7D222C · 古董铜 #7D5D31',
	},
	{
		id: 'shoji',
		roman: 'II',
		name: '晨雾光廊与透明动画感',
		englishName: 'Luminous Shoji & Cel Air',
		tagline: '推翻酒红与复古衬线 · 白昼自然光空气感 · 无框悬浮柔光立绘',
		defaultPattern: 'astrolabe',
		defaultStage: 'luminous',
		polarity: 'light',
		keywords: ['透明感', '晨光薄雾', '当代动画展', '轻盈呼吸'],
		typographySummary: 'Avenir Next / PingFang SC 现代轻盈无衬线 + MonteCarlo 签名 + 等宽日期',
		paletteSummary: '晨雾云白 #F7F9FC · 深海靛墨 #1B2534 · 灰矢车菊蓝 #33527E · 绯霞 #9A3847',
	},
	{
		id: 'sanctuary',
		roman: 'III',
		name: '白石星象圣堂',
		englishName: 'Celestial Lithograph & Sanctuary',
		tagline: '推翻花朵装饰边界 · 建筑拱线与星轨切圆 · 破框石版长窗构图',
		defaultPattern: 'astrolabe',
		defaultStage: 'archway',
		polarity: 'light',
		keywords: ['白石圣堂', '铜版天文', '建筑拱线', '唯美奇幻'],
		typographySummary: '自托管 Cinzel 宽字距铭文 + 当代清晰无衬线正文 + 罗马数字等宽刻度',
		paletteSummary: '石灰石白 #F3F2EE · 铅灰石墨 #1D2129 · 青灰铁蓝 #2D4663 · 朱砂针尖 #8E2934',
	},
	{
		id: 'folio',
		roman: 'IV',
		name: '现代和纸文芸志',
		englishName: 'Contemporary Japanese Literary Folio',
		tagline: '推翻欧式巴洛克 · 东亚「間」留白与竖排题签 · 松烟墨与节气矿物色',
		defaultPattern: 'shippo',
		defaultStage: 'editorial',
		polarity: 'light',
		keywords: ['和纸余白', '松烟墨韵', '竖排诗意', '节气矿物色'],
		typographySummary: '明朝/宋体竖排题签 + 自托管 LXGW WenKai Lite 书卷正文 + 朱印编号',
		paletteSummary: '胡粉白 #F9F7F3 · 浓松烟墨 #22201E · 浅苏芳 #7F3540 · 灰竹青 #36524A',
	},
	{
		id: 'nocturne',
		roman: 'V',
		name: '漆夜入昼双极策展空间',
		englishName: 'Nocturne Gallery × Daylight Study',
		tagline: '主动质疑纯浅色 · 门厅/画廊深雾聚光衬托立绘 · 阅读域切入昼光书房',
		defaultPattern: 'lattice',
		defaultStage: 'luminous',
		polarity: 'dual',
		keywords: ['美术馆动线', '漆器与象牙', '阴刻×阳刻同构', '最强角色光影'],
		typographySummary: '自托管 Cinzel / Didot 高对比展示 + 清晰当代正文 + 等宽档案标尺',
		paletteSummary: '展演域深雾蓝炭 #161920 + 香槟金 #D8C094 ↔ 阅读域象牙纸 #F6F3EE + 墨炭 #1C1B1A',
	},
];

export interface PatternSpec {
	id: Exclude<PatternId, 'none'>;
	code: string;
	name: string;
	englishName: string;
	tileSize: number;
	file: string;
	inspiration: string;
	edgeMath: string;
	recommendedFor: string;
}

export const PATTERNS: PatternSpec[] = [
	{
		id: 'lattice',
		code: 'Pattern A',
		name: '多层次菱形花窗纹',
		englishName: 'Layered Lattice & Floral Nodes',
		tileSize: 128,
		file: '/patterns/lattice.svg',
		inspiration: '双层菱形骨架 + 几何四瓣花节点 + 四边融合四芒星针',
		edgeMath: '128×128 严格轴对称：四角四分之一花瓣与四边半星针跨界拼合成完整图案',
		recommendedFor: '方向 I（压印画册）、方向 V（阴刻/阳刻双生）',
	},
	{
		id: 'camellia',
		code: 'Pattern B',
		name: '压印织纹赤丹茶花',
		englishName: 'Embossed Linen Camellia',
		tileSize: 144,
		file: '/patterns/camellia.svg',
		inspiration: '致敬压印布纹参考图与 Telysta 象征花卉「重瓣赤丹红茶花」',
		edgeMath: '144×144 半错位砖形排布 + 12px 整除经纬微织纹，四角茶花跨边无缝拼接',
		recommendedFor: '方向 I（压印画册）、方向 II（晨雾淡化版）',
	},
	{
		id: 'astrolabe',
		code: 'Pattern C',
		name: '星轨切圆与生命之花弧纹',
		englishName: 'Astrolabe Arcs & Flower-of-Life Orbits',
		tileSize: 160,
		file: '/patterns/astrolabe.svg',
		inspiration: '源自 Telysta 家族「生命之花」纹章、Alice 天文符文与 sic itur ad astra',
		edgeMath: '160×160 精确相切圆 r = 80/√2 ≈ 56.57，四角圆弧与中心主轨自然构成圣堂花窗透镜',
		recommendedFor: '方向 III（白石星象圣堂）、方向 II（光廊微光版）',
	},
	{
		id: 'shippo',
		code: 'Pattern D',
		name: '裁缝织经与现代和纹七宝',
		englishName: 'Atelier Stitch & Modern Shippō',
		tileSize: 120,
		file: '/patterns/shippo.svg',
		inspiration: '融合 Rhaelysa 雕花剪刀缝纫针脚与极简现代七宝连环和纹',
		edgeMath: '120×120 正切圆 r = 60 正交穿过四边中点，对角针脚虚线与菱形结在四角完全闭合',
		recommendedFor: '方向 IV（现代和纸文芸志）、方向 I（装帧工坊版）',
	},
];

export interface SectionSpec {
	id: SectionId;
	group: 'primary' | 'connect';
	labelEn: string;
	labelZh: string;
	internalRoute: string;
	moodNote: string;
	subLink?: {
		labelEn: string;
		labelZh: string;
		href: string;
		external?: boolean;
		note: string;
	};
}

export const NAV_SECTIONS: SectionSpec[] = [
	{
		id: 'prologue',
		group: 'primary',
		labelEn: 'Prologue',
		labelZh: '扉页',
		internalRoute: '/',
		moodNote: '品牌锚点 · 王女书斋门厅',
	},
	{
		id: 'essays',
		group: 'primary',
		labelEn: 'Essays',
		labelZh: '手记',
		internalRoute: '/blog/',
		moodNote: '温和纸页 · note.com 级空气长文',
		subLink: {
			labelEn: 'Series',
			labelZh: '编册',
			href: '/series/',
			note: '9 个活跃专题',
		},
	},
	{
		id: 'gallery',
		group: 'primary',
		labelEn: 'Gallery',
		labelZh: '画廊',
		internalRoute: '/gallery/',
		moodNote: '中立雾灰展墙 · 28 组公开作品',
	},
	{
		id: 'library',
		group: 'primary',
		labelEn: 'Library',
		labelZh: '图书室',
		internalRoute: '/ebooks/',
		moodNote: '静谧烟青书卷 · 1,095 册藏书',
	},
	{
		id: 'resources',
		group: 'primary',
		labelEn: 'Resources',
		labelZh: '典藏室',
		internalRoute: '/resources/',
		moodNote: '清透铁灰石纸 · 《元素法典》特藏保存',
	},
	{
		id: 'salon',
		group: 'connect',
		labelEn: 'Tea Salon',
		labelZh: '茶话会',
		internalRoute: '/salon/',
		moodNote: '柔和淡藤交流 · 置顶留言簿 + 轻话题',
	},
	{
		id: 'links',
		group: 'connect',
		labelEn: 'Links',
		labelZh: '导览',
		internalRoute: '/links/',
		moodNote: '外站星图 · 收纳 Annals 编年史与友链',
		subLink: {
			labelEn: 'Annals',
			labelZh: '编年史',
			href: 'https://annals.telysta.com',
			external: true,
			note: '《龙冠枯荣》独立世界观站',
		},
	},
];

export interface StageSpec {
	id: StageId;
	code: string;
	name: string;
	englishName: string;
	summary: string;
	choreography: string;
}

export const HOME_STAGES: StageSpec[] = [
	{
		id: 'editorial',
		code: 'Stage 01',
		name: '跨页画册裁切构图',
		englishName: 'Editorial Registration Plate',
		summary: '55 / 45 非对称画册跨页：透明底 1:2 竖图底部柔和消融，四角仅落 1px 装帧裁切定位角标',
		choreography: '纸页静落式交叉淡入（360ms）+ 极轻 3px 纵深视差，保留极高阅读秩序',
	},
	{
		id: 'luminous',
		code: 'Stage 02',
		name: '无框晨雾光晕舞台',
		englishName: 'Frameless Luminous Stage',
		summary: '彻底移除外框：透明人物自由立于大面积留白之中，背后浮现随五角色流转的柔和水彩光晕',
		choreography: '人物与光晕双层轻视差（4–7px）+ 2 枚极细轮廓星芒/花瓣极慢呼吸（reduced-motion 静止）',
	},
	{
		id: 'archway',
		code: 'Stage 03',
		name: '圣堂长窗破框构图',
		englishName: 'Sanctuary Archway & Celestial Orbit',
		summary: '极细 0.75px 建筑双线拱门与慢旋星轨托底，人物头冠与肩线优雅突破上拱线制造立体景深',
		choreography: '星轨 120s/圈极慢匀速旋转 + 拱线精描显露 + 角色切换精准交叉叠化',
	},
];
