import quintessenceCover from '../../assets/images/archive/quintessence.webp';

import type { EditionRelease } from '../../lib/archiveEdition';
import { archiveIds } from './archiveIds';
export type ArchiveSection = { id: string; title: string; paragraphs: string[] };
export type ArchiveVolume = {
	id: string;
	title: string;
	description: string;
	source: string;
	sections: ArchiveSection[];
	originalDownload?: string;
	release?: EditionRelease;
};

export type Archive = {
	id: string;
	category: string;
	title: string;
	subtitle: string;
	year: number;
	series?: string;
	format?: string;
	credit: string;
	description: string;
	cover: ImageMetadata;
	coverPosition?: string;
	overview: ArchiveSection[];
	sources: Array<{ title: string; href: string }>;
	volumes: ArchiveVolume[];
};

const quintessenceRepository = 'https://github.com/weiserTelysta/the-code-of-quintessence';
const quintessenceTag = 'v2022.11.20-r1';
const quintessenceArchiveRevision = 'f4540994f9142bcdef1c062b81963e5c836ece18';
const quintessenceAssetBase = `https://assets.telysta.com/archives/quintessence/${quintessenceTag}/`;
const quintessenceEditionHashes = {
	'1': 'bacfb5a4bf015aa55cae904c098b12d27960669eaba524d70d121df7de86b681',
	'1-5': '80df87f3882a80d4242b4969cbd31f7e93042e63bf763037c65ef537aeb28183',
	'2': '8ca06890f3e16896b911700a9f2f8bf20d7487c2c44a014daa38068fd76aa89e',
	'2-5': '12cfd46304a9a138851fead49b87bf99fe17d121f74164e9e807e3129e59a8ba',
} as const;

function quintessenceRelease(id: keyof typeof quintessenceEditionHashes): EditionRelease {
	return {
		url: `https://raw.githubusercontent.com/weiserTelysta/the-code-of-quintessence/${quintessenceArchiveRevision}/editions/20221120-r1/volume-${id}.json`,
		sha256: quintessenceEditionHashes[id],
		mediaBase: `${quintessenceAssetBase}media/`,
	};
}

const QUINTESSENCE_NOTES: ArchiveSection[] = [
	{
		id: 'origin',
		title: '缘起与四卷格局',
		paragraphs: [
			'2022 年 10 月初，NovelAI Diffusion 图像生成服务上线（10 月 2 日发布、10 月 3 日公告）；10 月 6 日官方遭遇未经授权访问，并于 10 月 7 日确认专有软件与源代码外泄，社区对扩散模型的本地实验与标签探索随之迅速铺开。在官方教程有限、经验高度分散的阶段，中文互联网爱好者自发组建「元素法典制作委员会」，以腾讯文档为载体公开共纂提示词配方、生成参数与样张，并于 11 月 3 日配套发布操作与原理说明《元素同典：确实不完全科学的魔导书》。',
			'随着第一卷与第一点五卷扩散，社区投稿量显著增长（第二卷前言记述其处理稿件已超前卷一个数量级），叠加在线办公文档承载大量高分辨率样张时的性能限制，编者被迫屡次拆卷，至 2022 年 11 月下旬（现存归档底本标记 20221120）定格为四卷格局。这些分卷与修订痕迹，直接保留了早期民间协作的真实条件。',
		],
	},
	{
		id: 'methodology',
		title: '提示词实践与民间协作',
		paragraphs: [
			'在 LoRA、ControlNet 等结构控制工具普及之前，提示词与参数组合仍是普通创作者最直接、最易共享的控制手段。《元素法典》将正向标签、负向提示词（Negative Prompt）、权重写法与生成样张成对呈现，并借「咒语」「术式」形成社群共同语言，通过开放投稿与署名机制将零散试错汇成可供查阅的公共知识库。',
			'2022 年 12 月 2 日，日本科技媒体 ASCII.jp 在专题回顾中专门提及《元素法典》对正反面标签的整理及其实践影响。需要限定的是，文献并非负向提示词机制的发明者，其历史贡献在于将早期经验集中整理、示例化展示并模块化传播。',
		],
	},
	{
		id: 'diffusion',
		title: '跨语种传播与生态旁证',
		paragraphs: [
			'2022 年 10 月 17 日起，《元素法典》在日本社交媒体引发集中讨论，译者 saip 于 note 平台接力完成第一卷与第一点五卷日译，并针对 Stable Diffusion 与 NovelAI 的权重语法差异作出转换说明。日本游戏媒体 Game*Spark（10 月 18 日）、中文媒体 3DM（10 月 19 日）与 WingArc 旗下「データのじかん」（2023 年 4 月 7 日）先后予以记录，2023 年 10 月亦出现英文社区译本。',
			'该社群也与同期二次元模型生态存在人员往来：融合模型 Anything V3 的作者 Yuno779 于 2023 年 3 月 24 日在 CivitAI 讨论区注明可由《元素法典》成员协助核验身份。这为当时提示词社群与模型分享圈层之间的信任纽带留下了旁证，但并不意味着制作委员会整体参与了模型研发。',
		],
	},
	{
		id: 'preservation',
		title: '为何保存这份过时的文献',
		paragraphs: [
			'随着新一代基础模型与可视化工作流成熟，书中多数提示词配方已不再适用于当下环境；而最初依托在线文档传播的原件，也持续面临链接失效、二次搬运导致图文错位与署名流失的风险。',
			'本站归档四份校验一致的 20221120 中文 DOCX 底本并提供可检索转录，保留段号、原插图、编者注与投稿署名——不是为了让失效的咒语重新生效，而是为了在生成式人工智能成为成熟产业之前，留存普通爱好者依靠实验、分享与协作亲手记录这项新技术初入大众生活时的历史现场。',
		],
	},
];

export const archives: Archive[] = [
	{
		id: archiveIds.quintessence,
		category: '互联网档案',
		title: '元素法典',
		subtitle: 'The Code of Quintessence',
		year: 2022,
		format: '四卷本',
		credit: '元素法典制作委员会',
		description: '2022 年秋 NovelAI Diffusion 兴起初期，中文爱好者共纂的四卷本提示词实践文献，曾经志愿者翻译进入日语社区。本站归档其 20221120 中文底本与可检索转录，留存生成式图像大众化初期的民间协作现场。',
		cover: quintessenceCover,
		coverPosition: '50% 12%',
		overview: QUINTESSENCE_NOTES,
		sources: [
			{ title: '独立档案与离线阅读包（GitHub Release: v2022.11.20-r1）', href: `${quintessenceRepository}/releases/tag/${quintessenceTag}` },
			{ title: '制作委员会《元素法典》（第二卷）发布记录（Bilibili, 2022-10-30）', href: 'https://www.bilibili.com/opus/722734823041400841' },
			{ title: '制作委员会《元素同典：确实不完全科学的魔导书》（Bilibili, 2022-11-03）', href: 'https://www.bilibili.com/opus/724243069538402304' },
			{
				title: 'NovelAI 图像生成发布公告（2022-10-02/03）',
				href: 'https://blog.novelai.net/image-generation-announcement-807b3cf0afec',
			},
			{
				title: 'NovelAI 官方专有软件与源代码泄露声明 — Reddit r/NovelAi（2022-10-07）',
				href: 'https://www.reddit.com/r/NovelAi/comments/xydjc6/announcement_proprietary_software_source_code/',
			},
			{
				title: 'Game*Spark 早期报道：《お絵かきAIで“神絵師級”の美少女を召喚》（2022-10-18）',
				href: 'https://www.gamespark.jp/article/2022/10/18/123546.html',
			},
			{
				title: '3DM 同期报道：记录中文《元素法典》在日本社群的传播（2022-10-19）',
				href: 'https://www.3dmgame.com/original/3743776.html',
			},
			{
				title: 'ASCII.jp 技术回顾：《画像生成AIの激変は序の口に過ぎない》（2022-12-02）',
				href: 'https://ascii.jp/elem/000/004/115/4115793/',
			},
			{
				title: 'WingArc データのじかん：AI 插画演进专题（2023-04-07）',
				href: 'https://data.wingarc.com/evolution-of-ai-art-47711',
			},
			{
				title: 'Anything V3 模型页及作者 Yuno779 社群身份说明存档（CivArchive, 2023-03-24）',
				href: 'https://civarchive.com/models/66?modelVersionId=75',
			},
			{
				title: '《元素同典》英文社区译本（Civitai, 2023-10-25）',
				href: 'https://civitai.com/articles/2726/large-chinese-prompting-guide-translated-yuan',
			},
		],
		volumes: [
			{
				id: '1', title: '第一卷',
				release: quintessenceRelease('1'),
				originalDownload: `${quintessenceRepository}/releases/download/${quintessenceTag}/quintessence-1.docx`,
				description: '从元素魔法的定义、基础理论，到一则则可供试验的投稿。',
				source: 'https://docs.qq.com/doc/DWHl3am5Zb05QbGVs',
				sections: [
					{ id: 'preface', title: '前言', paragraphs: ['第一卷把一类追求插画表现力的生成配方称为「元素魔法」。编者邀请读者投稿，尝试把分散的标签组合和复现经验汇入同一份持续修订的文档。'] },
					{ id: 'theory', title: '魔法基础与理论', paragraphs: ['卷首的基础说明解释如何阅读和组合后文的条目。作品标题沿用魔法命名，具体写法记录了当时参与者使用标签和尝试调整生成结果的方式。'] },
					{ id: 'catalog', title: '元素魔法目录', paragraphs: ['正文按条目陈列实例、写法和说明，卷末留有投稿模板。第一卷的本地 DOCX 快照保存了 58 条 Word 批注，原稿的编辑痕迹也因此可以和正文一同考察。'] },
				],
			},
			{
				id: '1-5', title: '第一点五卷',
				release: quintessenceRelease('1-5'),
				originalDownload: `${quintessenceRepository}/releases/download/${quintessenceTag}/quintessence-1-5.docx`,
				description: '承接第一卷的特定风格试验，也为第二卷作预告。',
				source: 'https://docs.qq.com/doc/DWGh4QnZBVlJYRkly',
				sections: [
					{ id: 'preface', title: '前言', paragraphs: ['编者把这份续编放在第一卷与第二卷之间，继续展示特定风格的生成结果。这个编排保留了长文在线更新和分卷之间的过渡。'] },
					{ id: 'catalog', title: '元素魔法目录 · 续', paragraphs: ['续编仍以命名条目组织素材。不同投稿有单独的图样、写法和补充信息，现存的 DOCX 快照带有 34 条 Word 批注。'] },
					{ id: 'next', title: '第二卷预告', paragraphs: ['卷末预告第二卷并保留投稿模板。saip 在 2022 年 10 月刊出的日译另行调整了一部分标签记号，比较不同语言时需同时记下使用的是哪个版本。'] },
				],
			},
			{
				id: '2', title: '第二卷',
				release: quintessenceRelease('2'),
				originalDownload: `${quintessenceRepository}/releases/download/${quintessenceTag}/quintessence-2.docx`,
				description: '扩展到风格、物象和经典实例，按三章分别编排。',
				source: 'https://docs.qq.com/doc/DWEpNdERNbnBRZWNL',
				sections: [
					{ id: 'preface', title: '前言', paragraphs: ['第二卷把编选重点扩展到生成独特画风的标签组合及其他描绘对象。制作委员会的发布说明称，前两份法典传播后，投稿规模增长，编者为本卷分了三章。'] },
					{ id: 'style', title: '风格专章', paragraphs: ['第一组条目侧重画面的表现手法。不同条目的测试记录体现了早期使用者怎样以描述词寻找具有共同特征的结果。'] },
					{ id: 'subjects', title: '物象专章', paragraphs: ['第二组为物体与场景等题材安排独立位置。目录的分组体现了编者开始把一种表现风格和描绘某种对象当作不同的查阅目的。'] },
					{ id: 'classics', title: '经典专章', paragraphs: ['第三组保留编者选出的生成实例。文末的投稿模板延续了前卷把样张与具体写法一同提交的机制。'] },
				],
			},
			{
				id: '2-5', title: '第二点五卷',
				release: quintessenceRelease('2-5'),
				originalDownload: `${quintessenceRepository}/releases/download/${quintessenceTag}/quintessence-2-5.docx`,
				description: '重新采用连续条目编排，将注意力放回画面和单条试验。',
				source: 'https://docs.qq.com/doc/DWHFOd2hDSFJaamFm',
				sections: [
					{ id: 'preface', title: '前言', paragraphs: ['第二点五卷的前言说明它恢复了连续编排。保留下来的日文读者记录把本卷发布记在 2022 年 11 月 20 日。'] },
					{ id: 'catalog', title: '元素魔法目录', paragraphs: ['卷中依次收录独立命名的例图与写法。对照第二卷，可以看到同一编纂团队分别尝试了按类别索引和连续浏览两种组织方式。'] },
				],
			},
		],
	},
];
