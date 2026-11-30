import telystaSilhouette from '@site/assets/images/decorations/telysta-first-star-selected.webp';
import accordionTelysta from '@site/assets/images/accordion/accordion_telysta.webp';
import accordionRhaelysa01 from '@site/assets/images/accordion/accordion_rhaelysa_01.webp';
import accordionRhaelysa02 from '@site/assets/images/accordion/accordion_rhaelysa_02.webp';
import accordionAlice from '@site/assets/images/accordion/accordion_alice.webp';
import accordionMirelle from '@site/assets/images/accordion/accordion_mirelle.webp';
import accordionWeiser from '@site/assets/images/accordion/accordion_weiser.webp';
import accordionWeiserArtNouveau from '@site/assets/images/accordion/accordion_weiser_artnouveau.webp';

export const BRAND_ASSETS = {
	siteTitle: 'Vademecum Telystae',
	siteSubtitleZh: '特莉丝塔随身手记 · 塞勒林储君书斋',
	mottoLatin: 'sic itur ad astra.',
	mottoZh: '此路通向群星',
	silhouette: telystaSilhouette,
	firstStarDate: '2026-05-25',
} as const;

export interface OcStageCharacter {
	index: string;
	id: string;
	name: string;
	nameZh: string;
	epithet: string;
	categoryLabel: string;
	quote: string;
	haloLight: string;
	haloDark: string;
	accentHex: string;
	image: ImageMetadata;
	fileName: string;
	fileSizeKiB: string;
	altVariant?: {
		fileName: string;
		label: string;
		image: ImageMetadata;
		fileSizeKiB: string;
		warning?: string;
	};
}

export const OC_CHARACTERS: OcStageCharacter[] = [
	{
		index: '01',
		id: 'telysta',
		name: 'Telysta',
		nameZh: '特莉丝塔·塞勒林',
		epithet: '王国储君 · 学者 · 塞勒林大公爵',
		categoryLabel: 'Telysta’s Collection · 学习笔记',
		quote: '塞勒林家的王权从来众心所塑，而非自血中生；外冷内热，于卷帙与群星间守望微光。',
		haloLight: 'rgba(155, 58, 70, 0.14)',
		haloDark: 'rgba(182, 74, 88, 0.24)',
		accentHex: '#7D222C',
		image: accordionTelysta,
		fileName: 'accordion_telysta.webp',
		fileSizeKiB: '247.5 KiB',
	},
	{
		index: '02',
		id: 'rhaelysa',
		name: 'Rhaelysa',
		nameZh: '蕾莉莎',
		epithet: '书简与人物观察者 · 丝绒与金剪',
		categoryLabel: 'Rhaelysa’s Letters & Portraits',
		quote: '不急着抵达答案，只是在安静处把心里的回声与人物的侧影细致剪裁、写下来。',
		haloLight: 'rgba(138, 46, 56, 0.14)',
		haloDark: 'rgba(168, 62, 74, 0.24)',
		accentHex: '#7A2531',
		image: accordionRhaelysa01,
		fileName: 'accordion_rhaelysa_01.webp',
		fileSizeKiB: '186.3 KiB',
		altVariant: {
			fileName: 'accordion_rhaelysa_02.webp',
			label: '第二造型（人物札记版）',
			image: accordionRhaelysa02,
			fileSizeKiB: '490.8 KiB',
		},
	},
	{
		index: '03',
		id: 'alice',
		name: 'Alice',
		nameZh: '爱丽丝',
		epithet: '阅读室守护者 · 矢车菊与星纹',
		categoryLabel: 'Alice’s Reading · 书籍与媒介',
		quote: '从书页、影像与遥远文明的故事里借来一点新的视角，让思想在空气中慢慢沉淀。',
		haloLight: 'rgba(72, 102, 148, 0.15)',
		haloDark: 'rgba(104, 138, 192, 0.25)',
		accentHex: '#37547E',
		image: accordionAlice,
		fileName: 'accordion_alice.webp',
		fileSizeKiB: '263.6 KiB',
	},
	{
		index: '04',
		id: 'mirelle',
		name: 'Mirelle',
		nameZh: '米蕾尔',
		epithet: '白石圣堂 · 净火与日常微光',
		categoryLabel: 'Mirelle’s Life · 日常时刻',
		quote: '普通日子里也会有细小的光，像香雾穿过长廊与玻璃圣瓶，安静地落在此刻。',
		haloLight: 'rgba(134, 126, 114, 0.16)',
		haloDark: 'rgba(182, 174, 162, 0.22)',
		accentHex: '#635C52',
		image: accordionMirelle,
		fileName: 'accordion_mirelle.webp',
		fileSizeKiB: '239.0 KiB',
	},
	{
		index: '05',
		id: 'weiser',
		name: 'Weiser',
		nameZh: '维泽尔',
		epithet: '手稿整理者 · 田野札记与造物',
		categoryLabel: 'Weiser’s Manuscript & Notes',
		quote: '把代码、田野考察与那些缓慢成形的想法收进同一页星图，愿故事终能走向美好的结局。',
		haloLight: 'rgba(162, 128, 68, 0.15)',
		haloDark: 'rgba(206, 166, 92, 0.24)',
		accentHex: '#7A5E2E',
		image: accordionWeiser,
		fileName: 'accordion_weiser.webp',
		fileSizeKiB: '207.7 KiB',
		altVariant: {
			fileName: 'accordion_weiser_artnouveau.webp',
			label: '新艺术风格版（生产需 Astro Image 压缩）',
			image: accordionWeiserArtNouveau,
			fileSizeKiB: '1,278.4 KiB',
			warning: '1.25 MiB 原图，仅限按需切换演示，生产阶段必须经响应式压缩',
		},
	},
];

export const REAL_ESSAY_SAMPLES = [
	{
		no: '23',
		date: '2026.11.22',
		category: 'Rhaelysa’s Letters',
		categoryZh: '随笔与思考',
		series: null,
		title: '人类完蛋啦！',
		excerpt: '假如 AI 解开最难的数学问题，人类会变得更好吗？一篇关于技术、无力感和人类能否相互理解的随笔。',
	},
	{
		no: '22',
		date: '2026.11.15',
		category: 'Rhaelysa’s Portraits',
		categoryZh: '人物与角色研究',
		series: null,
		title: 'HojaさんへのSkebリクエスト：Weiserの魔女姿',
		excerpt: '金髪のエルフ「Weiser」の魔女姿をHojaさんにお願いするリクエスト文。中英日混排真实检验样本。',
	},
	{
		no: '21',
		date: '2026.11.14',
		category: 'Weiser’s Manuscript',
		categoryZh: '博客建设记录',
		series: '博客建设记录',
		title: '新增电子书模块',
		excerpt: '记录图书室电子书分享模块的接入、Cloudflare R2 存储与 CDN 分发，以及初期运行与额度观察。',
	},
	{
		no: '20',
		date: '2026.11.03',
		category: 'Alice’s Reading',
		categoryZh: '拜占庭文明史',
		series: '拜占庭文明史',
		title: '《拜占庭的赠礼》阅读笔记',
		excerpt: '从西欧的人文主义、伊斯兰世界的翻译运动到斯拉夫地区的宗教与文字，整理拜占庭文明的传播、转化与延续。',
	},
] as const;

export const REAL_READING_BENCHMARK = {
	title: 'Telysta 的设计信息分享',
	subtitle: 'Notes on Telysta’s Design · 2026.09.05',
	quote: '「她是一位优秀的学者，也是一位善良的少女，却不是一个完美的君主。」',
	paragraphs: [
		'Telysta 的核心人物矛盾在于个人与国家的冲突。她是一个行将没落的古老王国的储君，同时也是一位学者与税官，这些外在的面具之下，她仍然是一个尚未学会“冷酷”的少女。',
		'这四种身份共同构成了她的人物内核：“责任”、“求知”、“善良”以及“必要的牺牲”。在公共场合她往往表现得冷静、克制甚至严苛，而私下却酷爱翻阅古籍与万邦文化。',
	],
	japaneseNote: '参考：『元素法典』第1巻 — 「本書の内容はすべて自由に引用することができる。」（日文假名与汉字基线混排实测）',
} as const;

export const ANNALS_FEATURE = {
	name: 'The Grand Annals · 《龙冠枯荣》',
	url: 'https://annals.telysta.com',
	summary: '特莉丝塔·塞勒林所属架空文明与古老王国的完整编年史档案站。归属于 Links 导览体系，同时在左侧栏与首页保持独立直达与发现入口。',
} as const;
