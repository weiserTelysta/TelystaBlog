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
		id: 'lead',
		title: '',
		paragraphs: [
			'《The Code of Quintessence》（元素法典）是 2022 年秋季由中文互联网爱好者共同编纂的一套生成式图像提示词文献。它诞生于 NovelAI Diffusion 兴起之初，记录了早期 AI 绘画爱好者对提示词、标签组合、生成参数及图像表现方式的集中探索。',
			'作为一套形成于生成式图像技术大众化初期的民间技术文献，《元素法典》不仅保存了当时的创作经验，也留下了普通互联网用户通过实验、投稿与协作建立共享知识体系的过程。其后续在日本社区的传播与翻译，更使其成为中文技术文化向海外生成式图像社群传播的一个具体案例。',
			'今天重新审视这套文献，其价值已经不再局限于提示词本身，而在于它所记录的技术环境、社群协作方式，以及生成式人工智能进入大众创作领域初期的一段互联网文化史。',
		],
	},
	{
		id: 'background',
		title: '一、时代背景：生成式图像技术的大众化开端',
		paragraphs: [
			'2022 年秋季是生成式图像技术发展过程中一个具有代表性的时期。随着 Stable Diffusion 及 NovelAI Diffusion（10 月初上线）等工具的出现，图像生成逐渐从专业研究与技术实验走向普通互联网用户。尤其是 NovelAI 针对二次元图像的生成能力，使大量动漫、游戏及插画爱好者开始接触这一全新的创作方式。',
			'然而，技术门槛的降低并不意味着创作方法已经成熟。当时的模型对于自然语言描述、标签组合及画面构成的理解仍存在明显局限，用户很难直接通过简单描述获得稳定、精确的生成结果。如何组织提示词、调整标签权重、控制人物特征，以及利用负向提示词排除不理想的画面效果，成为当时创作者需要反复探索的问题。',
			'在 LoRA、ControlNet 及成熟的节点式工作流尚未普及之前，提示词与生成参数构成了普通用户最容易接触和共享的主要创作控制手段，大量实践经验因此分散在个人实验、社交媒体讨论及社区投稿之中。《元素法典》正是在这样的技术环境下产生的——它并非对既有成熟知识体系的简单整理，而是一次发生在技术快速扩散、实践经验尚未充分沉淀时期的民间知识编纂。',
		],
	},
	{
		id: 'methodology',
		title: '二、技术实践：从个人试错到系统化整理',
		paragraphs: [
			'《元素法典》由元素法典制作委员会组织编纂，以腾讯文档等在线协作工具为载体，集中收录创作者提交的提示词配方、生成样张及相关经验。其内容主要围绕正向提示词（Positive Prompt）、负向提示词（Negative Prompt）、标签权重、组合顺序及具体画面效果展开。通过将提示词与生成结果对应展示，文献使原本依赖个人经验的创作方法能够被其他用户阅读、参考和再次实验。',
			'其中，负向提示词的整理尤其值得关注。在早期生成式图像实践中，创作者不仅需要告诉模型希望生成什么，也需要通过排除词减少不希望出现的内容。《元素法典》对正面与反面标签进行集中归纳，并结合实际生成样张展示其使用方式，为当时的用户提供了较为直观的实践参考。2022 年 12 月 2 日，日本科技媒体 ASCII.jp 在回顾生成式图像技术发展时，专门提及《元素法典》对正面 tag 与反面 tag 的整理，将其作为早期负向提示词实践及复杂插画生成经验的一个案例。这也说明，这套文献的价值并非仅存在于原有中文社群内部，而是已经进入同期海外技术媒体的观察视野。',
			'随着投稿数量和文献规模不断增加，《元素法典》逐渐形成第一卷、第一点五卷、第二卷及第二点五卷的四卷结构，2022 年 11 月下旬的底本标记为 20221120。与此同时，制作委员会还编写了配套教程《元素同典：确实不完全科学的魔导书》，将讨论范围从具体提示词配方延伸至生成原理、参数机制和实际操作方法。两套文献各有侧重：《元素法典》主要记录经过实践的标签组合及生成效果，《元素同典》则尝试解释这些方法背后的技术原理，共同构成了当时中文社区对 NovelAI 图像生成技术进行探索与知识整理的一份完整记录。',
		],
	},
	{
		id: 'community',
		title: '三、社群价值：一种自下而上的知识生产方式',
		paragraphs: [
			'如果仅从技术内容出发，《元素法典》可以被视为一部早期 AI 绘画提示词指南；但从其形成过程来看，它更值得关注的地方在于背后的集体协作机制。它并非由商业公司、专业研究机构或单一技术开发者编写，而是依靠普通用户的实验、投稿和经验交流逐渐形成——不同参与者将各自摸索出的提示词组合与生成结果提交给制作委员会，再由编纂者进行整理、筛选和归类，最终形成具有统一结构的公开文献。',
			'这种方式体现了早期生成式 AI 社区一种具有代表性的知识生产模式：当新技术迅速进入大众视野，而官方教程和成熟知识体系尚未建立时，普通用户能够通过自发协作承担知识探索、整理和传播的工作。',
			'《元素法典》的命名与表达方式也体现了当时社群文化的特点。「魔法」「咒语」「术式」「魔法使」等词汇，被用来描述提示词组合、生成操作及参与者身份。这些表达既具有二次元文化的趣味性，也逐渐形成了社群内部共同使用的技术语言——回看之下，它并非单纯的网络玩笑，而是新兴技术进入特定文化社群后，人们为理解、交流和组织实践经验所形成的共同表达方式。此外，文献保留的投稿者署名与编者信息，也使其不仅是技术资料的集合，更是一份能够追溯参与者贡献的集体协作记录。',
		],
	},
	{
		id: 'diffusion',
		title: '四、跨语种传播：中文技术社群与日本 AI 绘画社区的交流',
		paragraphs: [
			'《元素法典》的传播范围并未局限于中文互联网。2022 年 10 月 17 日前后，相关内容在日本 Twitter（现 X）引起集中讨论，并被整理为 Togetter 专题；日本译者 saip 随后开始将其翻译为日文。10 月 18 日，Game*Spark 刊载专题报道，介绍这套来自中文社区、被称为「魔导书」的提示词文献。此后的翻译工作进一步扩展至第一点五卷及第二卷，部分译本还针对 NovelAI 与 Stable Diffusion 之间的提示词语法差异进行了适配说明。',
			'这一过程并非简单的文档转载，而是不同语言社群之间的一次技术知识转译：原本形成于中文社区的实验经验，通过志愿者翻译进入日本用户的创作环境，并在当地形成讨论与再传播。2022 年 12 月，ASCII.jp 再次提及《元素法典》；2023 年 4 月，WingArc 旗下「データのじかん」在回顾 AI 艺术发展时也将其作为相关案例；2023 年 10 月，相关英文社区译本进一步扩大了其传播范围。',
			'这些记录共同构成了一条清晰的跨语种传播脉络。从互联网文化史的角度来看，它展示了在新兴技术发展的早期阶段，知识传播并不完全依赖商业机构和专业出版渠道，普通用户同样能够通过社交媒体、开放文档和志愿者翻译，将本土社群积累的实践经验传播至其他语言社区，使《元素法典》成为观察 2022 年中文互联网技术社群与日本生成式图像社区交流的一份珍贵历史切片。',
		],
	},
	{
		id: 'preservation',
		title: '五、历史评价：从过时的提示词到值得保存的技术文化档案',
		paragraphs: [
			'随着基础模型、LoRA、ControlNet 及其他图像控制技术的发展，《元素法典》中大量依赖长段标签、手动加权与反复试错的生成方法，已经逐渐失去原有的实用价值。今天的创作者拥有更加成熟和精细的图像控制手段，许多早期配方也难以直接迁移至新一代模型。',
			'但技术上的过时，并不意味着文献在历史上的价值消失。《元素法典》值得保存的核心原因，在于它记录了一个难以重现的技术阶段：生成式图像技术刚刚进入大众创作领域，普通用户尚未拥有成熟的工具体系和系统化教程，却已经开始通过个人实验、集体协作与开放分享建立共同的技术知识。它所保存的，不仅是提示词本身，还有当时创作者对新技术的理解方式、社群内部的交流语言、知识编纂机制，以及中文技术经验向海外社区传播的具体过程。',
			'尤其需要注意的是，《元素法典》的历史意义不应被夸大为某项底层技术的发明，也不应简单等同于对整个早期 AI 绘画产业的主导性影响。它真正具有代表性的地方，是作为一项民间协作成果，较为完整地保留了早期生成式图像实践从个人试错走向集体知识整理的过程。',
			'本次档案保存四卷 20221120 中文 DOCX 原件，并完成可检索转录，尽可能保留原始段落、插图、编者注及投稿者署名。这不仅是对文献内容的保存，也是对其原始形态、版本关系及集体创作痕迹的保存。《The Code of Quintessence》的价值，不在于那些曾经有效的咒语今天是否仍然有效，而在于它留下了普通互联网创作者如何在一项新技术诞生之初，通过实验、分享与协作，共同探索未知领域的真实记录。当生成式人工智能逐渐成为成熟的技术产业，回望这份诞生于 2022 年秋季的民间文献，我们所看到的便不再只是一套旧式提示词指南，而是一段值得留存的早期生成式 AI 技术文化史。',
			'编者说明：本文区分原始文献、同期媒体记录与后续历史评价。涉及社群影响及技术贡献的判断，以现有可核验材料为限，不将关联关系直接视为研发参与或技术发明。',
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
		description: '2022 年秋中文爱好者共纂的早期生成式图像提示词文献，经志愿者译介进入日英社区，留存 AI 绘画大众化初期的民间协作与跨语种传播现场。',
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
