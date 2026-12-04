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
		title: '技术爆发原点的民间共纂',
		paragraphs: [
			'2022 年 10 月 3 日，NovelAI Diffusion 图像生成服务上线；10 月 6 日其源码与模型外泄，官方于 10 月 7 日发布泄露声明。在本地部署迅速扩散、却尚无任何官方使用手册的空白期里，中文爱好者自发组建「元素法典制作委员会」，以腾讯文档为载体公开共纂标签配方与例图，并配套编写教程《元素同典：确实不完全科学的魔导书》。',
			'第一卷前言记有「碍于性能受限，元素法典第一卷已完结」——由于在线办公文档难以承载持续涌入的大量样张，编者被迫屡次拆卷，至 2022 年 11 月下旬（底本标记 20221120）定格为四卷格局。在线文档这一介质本身的局促与拆卷痕迹，直接留存了早期民间协作的真实切面。',
		],
	},
	{
		id: 'methodology',
		title: '提示词方法论的早期转向',
		paragraphs: [
			'2022 年 12 月，日本科技媒体 ASCII.jp 在回顾生成式 AI 演变的报道中指出，《元素法典 第 1 卷》除整理正向标签外，直接推动社区发现了「负面提示词（反面 tag / Negative Prompt）」的关键作用，由此打开早期扩散模型稳定生成复杂插画的路径。在具体标签配方早已过时的今天，保存这份文本的意义在于留存早期图像生成从随机试错走向可复现参数整理的一手现场。',
		],
	},
	{
		id: 'diffusion',
		title: '跨语种传播与开源生态脉络',
		paragraphs: [
			'2022 年 10 月 17 日至 11 月 1 日，日本译者 saip 在 note 平台接力译出第一卷、第一点五卷及第二卷（WIP），日本开发者 aka7774 亦在 GitHub 建立本地「写经」转制工程；一年后，《元素同典》被译为英文发布于 Civitai，WingArc 等日本媒体亦将其载入 AI 绘画发展史回顾。',
			'社群的实践还延伸至底层模型生态：2022 年 11 月在开源社区广泛流传的二次元融合底模 Anything V3，其 Civitai 发布者（Yuno779）在模型说明中明确写明可通过「元素法典」成员核验身份。',
		],
	},
	{
		id: 'preservation',
		title: '对抗在线文档易逝性的底本保存',
		paragraphs: [
			'随着新一代底模与控制插件普及，依赖长段嵌套标签与手动加权的早期写法已成为历史；与此同时，最初托管在腾讯文档等在线平台的原件天然面临失效、限流，以及二次搬运导致的图文错位与署名流失风险。',
			'本站归档四份校验一致的 20221120 中文 DOCX 原件，并完成可检索转录，保留底本段号、原插图、编者注与投稿者署名——不是为了复刻过时的提示词配方，而是在商业封装普及之前的那段民间协作史散佚前，留下一套可供互证的干净底本。',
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
		description: '2022 年，NovelAI 开放图像生成后不久，中文社区把试出的标签、样张和投稿编成一部「魔导书」。这四卷留下了玩家怎样交流经验、共同编书，以及这些做法怎样传到日语社区的痕迹。Telysta 收录它，是为了保存这段互联网记忆。',
		cover: quintessenceCover,
		coverPosition: '50% 12%',
		overview: QUINTESSENCE_NOTES,
		sources: [
			{ title: '独立档案与离线阅读包（GitHub Release: v2022.11.20-r1）', href: `${quintessenceRepository}/releases/tag/${quintessenceTag}` },
			{ title: '制作委员会《元素同典》中文原件（Bilibili 专栏）', href: 'https://www.bilibili.com/read/cv19505389' },
			{ title: '制作委员会第二卷发布记录（Bilibili）', href: 'https://www.bilibili.com/list/12566101?bvid=BV1KK411S7fz&oid=474621459' },
			{
				title: 'NovelAI 图像生成发布公告（2022-10-02/03）',
				href: 'https://blog.novelai.net/image-generation-announcement-807b3cf0afec',
			},
			{
				title: 'NovelAI 官方源码泄露声明 — Reddit r/NovelAi（2022-10-07）',
				href: 'https://www.reddit.com/r/NovelAi/comments/xydjc6/announcement_proprietary_software_source_code/',
			},
			{
				title: 'ASCII.jp 专题回顾：《画像生成AIの激変は序の口に過ぎない》（2022-12-02）',
				href: 'https://ascii.jp/elem/000/004/115/4115793/',
			},
			{
				title: 'WingArc データのじかん：AI 绘画演进史回顾（2023-04-07）',
				href: 'https://data.wingarc.com/evolution-of-ai-art-47711',
			},
			{
				title: 'Anything V3 模型页及社群身份声明（Civitai, 2022-11-12）',
				href: 'https://civitai.com/models/66/anything-v3',
			},
			{
				title: '《元素同典：确实不完全科学的魔导书》英文社区译本（Civitai, 2023-10-25）',
				href: 'https://civitai.com/articles/2726/large-chinese-prompting-guide-translated-yuan',
			},
			{
				title: '萌娘百科「NovelAI」词条（记录四卷本与《元素同典》）',
				href: 'https://zh.moegirl.org.cn/NovelAI',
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
