import { archives } from '@site/config/content/archives';

export interface ResourceCover {
	src: string;
	width: number;
	height: number;
	position?: string;
}

export interface ResourceLinkItem {
	title: string;
	description?: string;
	href: string;
	badge?: string;
}

export interface ResourceSectionBlock {
	id: string;
	title: string;
	paragraphs?: string[];
	items?: ResourceLinkItem[];
}

export type ResourceSourceEntry =
	| { title: string; href: string }
	| { prefix: string; links: Array<{ title: string; href: string }> };

export type ResourceDetailContent =
	| {
			kind: 'codex';
			volumes: Array<{
				id: string;
				title: string;
				description: string;
				downloadHref?: string;
				sourceHref?: string;
				translationHref?: string;
				translationLabel?: string;
			}>;
			notes: Array<{ id: string; title: string; paragraphs: string[] }>;
			sources: ResourceSourceEntry[];
	  }
	| {
			kind: 'collection';
			sections: ResourceSectionBlock[];
			sources?: ResourceSourceEntry[];
	  };

export interface ResourceCatalogItem {
	slug: string;
	title: string;
	subtitle?: string;
	description: string;
	year: string;
	dateLabel?: string;
	format?: string;
	cover?: ResourceCover;
	category: string;
	series?: string;
	tags: string[];
	updatedAt: string;
	detailContent: ResourceDetailContent;
}

export function getResourceMetadata(resource: ResourceCatalogItem) {
	return [resource.category, resource.dateLabel ?? `${resource.year} 年`, resource.format].filter(Boolean).join(' · ');
}

const QUINTESSENCE_NOTES: Array<{ id: string; title: string; paragraphs: string[] }> = [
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

function buildQuintessenceSources(existingSources: Array<{ title: string; href: string }>): ResourceSourceEntry[] {
	const findExisting = (keyword: string) => existingSources.find((s) => s.title.includes(keyword));
	const archiveRelease = findExisting('独立档案');
	const tongdianCn = findExisting('元素同典');
	const vol2Record = findExisting('第二卷发布记录');

	return [
		...(archiveRelease ? [{ title: '独立档案与离线阅读包（GitHub Release: v2022.11.20-r1）', href: archiveRelease.href }] : []),
		...(tongdianCn ? [{ title: '制作委员会《元素同典》中文原件（Bilibili 专栏）', href: tongdianCn.href }] : []),
		...(vol2Record ? [{ title: '制作委员会第二卷发布记录（Bilibili）', href: vol2Record.href }] : []),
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
			prefix: 'saip 的 note 日译存档：',
			links: [
				{ title: '第一卷（2022-10-17）', href: 'https://note.com/sa1p/n/ne71c846326ac' },
				{ title: '第一点五卷（2022-10-30）', href: 'https://note.com/sa1p/n/nefaa583a1cfc' },
				{ title: '第二卷 WIP（2022-11-01）', href: 'https://note.com/sa1p/n/n3271dc95adbf' },
			],
		},
		{
			title: 'aka7774 的日文转制工程（GitHub: elemental_code）',
			href: 'https://github.com/aka7774/elemental_code',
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
	];
}

function buildArchiveResources(): ResourceCatalogItem[] {
	return archives.map((arch) => ({
		slug: arch.id,
		title: arch.title,
		subtitle: arch.subtitle,
		description: arch.description,
		year: String(arch.year),
		format: arch.format ?? (arch.volumes.length ? `${arch.volumes.length} 卷` : undefined),
		cover: {
			src: arch.cover.src,
			width: arch.cover.width,
			height: arch.cover.height,
			position: arch.coverPosition,
		},
		category: arch.category,
		series: arch.series,
		tags: ['NovelAI', '社区文献', '四卷本'],
		updatedAt: '2026-11-30',
		detailContent: {
			kind: 'codex',
			volumes: arch.volumes.map((v) => ({
				id: v.id,
				title: v.title,
				description: v.description,
				downloadHref: v.originalDownload,
				sourceHref: v.source,
				translationHref: v.translation,
				translationLabel: v.translationLabel,
			})),
			notes: arch.id === 'quintessence' ? QUINTESSENCE_NOTES : arch.overview,
			sources: arch.id === 'quintessence' ? buildQuintessenceSources(arch.sources) : arch.sources,
		},
	}));
}

export function getAllResources(): ResourceCatalogItem[] {
	return buildArchiveResources();
}
