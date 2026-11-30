import telystaPortrait from '@site/assets/images/accordion/accordion_telysta.webp';
import weiserPortrait from '@site/assets/images/accordion/accordion_weiser.webp';
import weiserArtNouveau from '@site/assets/images/accordion/accordion_weiser_artnouveau.webp';
import lilyBotanical from '@site/assets/images/decorations/lily-and-ribbon.webp';

// 100% real personal copy directly from src/pages/about.md, src/config/site.ts, and src/config/pages/home.ts
export const PERSONAL_IDENTITY = {
	siteTitle: 'Vademecum Telystae',
	author: 'Weiser',
	firstStarDate: '2026-05-25',
	bioPrimary:
		'我是 Weiser，来自中国宁波，毕业于深圳大学。这里是我的个人网络空间，用来整理随笔、读书笔记、藏书、插画委托，以及缓慢成形的想法。',
	bioSecondary:
		'平时喜欢编程、阅读、历史、拉丁语、游戏，以及一切富有创造力的事物。偶尔也写一点架空世界观与原创角色的故事。',
	quietMotto: 'sic itur ad astra',
	quietNote:
		'如蒙不弃，你可以叫我 Weiser，或者那个你所熟悉的名字。我还是愿意相信故事会走向一个美好的结局。',
};

export const SUPERFLUOUS_WORDS = {
	title: '一些多余的话',
	lines: [
		'如蒙不弃，你可以叫我 Weiser，或者，那个你所熟悉的名字。',
		'曾经的曾经，过去的过去，我无知、荒唐、不自量力、幼稚天真。以至于现在，我也未必能分清所有选择是对或是错，一切因缘是行或是止。',
		'但好在，我还是一个好人，或者我希望自己是一个好人。即使这么些年，我也发现无私的付出不一定有回报，贸然献出的真心也未必带回任何善果。',
		'可我还是愿意相信故事会走向一个美好的结局。',
		'有情人终成眷属。',
		'善良的人会得到应有的爱和赞许。',
		'我相信天下大同。',
		'当然，那些对陌生人的善意，或许本来就不应该乞求任何回应。',
		'快乐王子最终给出了所有，而我是否也有那样的勇气，我不知道。',
	],
};

export const PERSONAL_SOCIALS = [
	{ label: 'GitHub', href: 'https://github.com/weiserTelysta', external: true },
	{ label: 'Bilibili', href: 'https://space.bilibili.com/238283469', external: true },
	{ label: 'X', href: 'https://x.com/WeriserTelysta', external: true },
	{ label: 'Steam', href: 'https://steamcommunity.com/profiles/76561199184928833/', external: true },
	{ label: 'Email', href: 'mailto:weiser@telysta.com', external: false },
];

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
