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
	translation?: string;
	translationLabel?: string;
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
		overview: [
			{
				id: 'history',
				title: '从标签到共同编纂',
				paragraphs: [
					'NovelAI 在 2022 年 10 月 3 日公开图像生成服务，支持用标签描述角色、构图和画面。很快，中文爱好者开始把试出的标签配方称为「咒语」，给可复现的画面命名。制作委员会在腾讯文档编排这些投稿，保留例图、参数和投稿者。序言也列出元素法典群、百度贴吧 Novel AI 吧及其管理组的参与。委员会同期发表的《元素同典》则记录了参与者对技术的理解与试验。',
					'读者可以沿目录看到一个玩家社区如何给经验命名、检验别人的结果、修改并交换技术知识。模型、标签和加权记号后来发生了变化，文献仍留下了一段早期生成图像的协作史。',
				],
			},
			{
				id: 'circulation',
				title: '传播与版本',
				paragraphs: [
					'saip 在 2022 年 10 月于 note 发布第一卷及第一点五卷的日译，11 月又公开了第二卷的部分译稿，并标注了加权记号的转换。第二卷的发布说明记载，前两卷传播后投稿增加，编者增设风格、物象和经典三章。现存网页和工具转制可用于互证传播范围，首帖位置与各卷的最初完整面貌仍待考证。',
				],
			},
			{
				id: 'preservation',
				title: '保存状态',
				paragraphs: [
					'所收四份中文 DOCX 均标记 20221120。独立档案公开保存了校验一致的原始文件与离线阅读包。本站各卷提供可搜索的中文转录、原插图及正文编者注索引，保留底本段号与署名。',
				],
			},
		],
		sources: [
			{ title: '独立档案与离线阅读包', href: `${quintessenceRepository}/releases/tag/${quintessenceTag}` },
			{ title: 'NovelAI 图像生成发布公告', href: 'https://journal.novelai.net/image-generation-announcement-jp-807b3cf0afec/' },
			{ title: '制作委员会《元素同典》', href: 'https://www.bilibili.com/read/cv19505389' },
			{ title: '第二卷发布记录', href: 'https://www.bilibili.com/list/12566101?bvid=BV1KK411S7fz&oid=474621459' },
			{ title: 'aka7774 的转制工程与四卷来源', href: 'https://github.com/aka7774/elemental_code' },
		],
		volumes: [
			{
				id: '1', title: '第一卷',
				release: quintessenceRelease('1'),
				originalDownload: `${quintessenceRepository}/releases/download/${quintessenceTag}/quintessence-1.docx`,
				description: '从元素魔法的定义、基础理论，到一则则可供试验的投稿。',
				source: 'https://docs.qq.com/doc/DWHl3am5Zb05QbGVs',
				translation: 'https://note.com/sa1p/n/ne71c846326ac',
				translationLabel: 'saip 的日语译本',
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
				translation: 'https://note.com/sa1p/n/nefaa583a1cfc',
				translationLabel: 'saip 的日语译本',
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
				translation: 'https://note.com/sa1p/n/n3271dc95adbf',
				translationLabel: 'saip 的日语译稿（至第二章）',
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

export function archiveHref(archive: Archive, volume?: ArchiveVolume) {
	return `/resources/${archive.id}/${volume ? volume.id + '/' : ''}`;
}
