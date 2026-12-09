export interface OwnSiteLink {
	id: string;
	name: string;
	url: string;
	domain: string;
	description: string;
}

export interface FriendLink {
	id: string;
	name: string;
	url: string;
	domain: string;
	description: string;
	monogram?: string;
	avatar?: string;
}

export interface CuratedResourceLink {
	id: string;
	category: string;
	subLabel: string;
	name: string;
	url: string;
	description: string;
}

export interface SiteExchangeCard {
	name: string;
	url: string;
	description: string;
	avatar: string;
	contactEmail: string;
}

/**
 * I. 本站关联（Telysta Works）
 * 新增自有分馆或专题站点时，直接在此数组追加即可。
 */
export const OWN_LINKS: OwnSiteLink[] = [
	{
		id: 'annals',
		name: 'Telysta Annals',
		url: 'https://annals.telysta.com/',
		domain: 'annals.telysta.com',
		description: '《龙冠枯荣》编年档案与设定纪事，记录世界观与长篇脉络的独立分馆。',
	},
	{
		id: 'obsidian-notes',
		name: 'Weiser 笔记馆',
		url: 'https://weisertelysta.github.io/ObsedianVaultWeiser/',
		domain: 'weisertelysta.github.io/ObsedianVaultWeiser',
		description: '公开 Obsidian 知识库，汇集读书笔记、历史考据、技术文档与日常随笔。',
	},
];

/**
 * II. 友人名录（Neighbors）
 * 如有头像图片可填写 `avatar` URL（悬停时由低饱和暖灰平滑显色）；留空则自动渲染古典首字母方章。
 */
export const FRIEND_LINKS: FriendLink[] = [
	{
		id: 'linus-torvalds',
		name: "Linus' blog",
		url: 'http://torvalds-family.blogspot.com/',
		domain: 'torvalds-family.blogspot.com',
		description: 'Linux 之父 Linus Torvalds 的个人随笔与旧日记录。',
		monogram: 'L',
	},
];

/**
 * III. 精选分享（Directory）
 * 当 `category` 达到两类及以上时，页面会自动在区块标题右侧展开纯文字分类筛选。
 */
export const CURATED_LINKS: CuratedResourceLink[] = [
	{
		id: 'acgjc-symphony',
		category: '音律',
		subLabel: '音律 · 交响',
		name: 'ACG 漫音社',
		url: 'https://www.acgjc.com/symphony/',
		description: '交响古典与 ACG 无损原声资源检索，适合查找配乐与古典编曲。',
	},
];

/**
 * 底部本站名片与交换说明
 */
export const SITE_EXCHANGE_CARD: SiteExchangeCard = {
	name: 'Telysta',
	url: 'https://telysta.com',
	description: 'Vademecum Telystae · 个人随笔、电子书室与视觉档案',
	avatar: 'https://telysta.com/favicon-192x192.png',
	contactEmail: 'weiser@telysta.com',
};
