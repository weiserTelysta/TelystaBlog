import { archives } from '@site/config/content/archives';
import weiserArtNouveau from '@site/assets/images/accordion/accordion_weiser_artnouveau.webp';
import ranunculusPlate from '@site/assets/images/series/ranunculus.webp';
import mirellePlate from '@site/assets/images/accordion/accordion_mirelle.webp';
import rhaelysaPlate from '@site/assets/images/accordion/accordion_rhaelysa_01.webp';
import { getAllCodexVolumes, type LabCodexVolume } from './quintessence';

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

/**
 * Temporary Scenario B verification fixture (ONLY included when LAB_SCENARIO_B_VOCALOID=1 or LAB_SCENARIO_C_MANY=1;
 * NEVER included in default/published builds!).
 */
const SCENARIO_B_VOCALOID_FIXTURE: ResourceCatalogItem = {
	slug: 'vocaloid',
	title: 'Vocaloid 调校与工程资料集',
	subtitle: 'Vocaloid Tuning & Project Reference',
	description: '整理歌声合成声库参数说明、常见发音辞典映射表与公开参考工程索引。',
	format: '工程索引',
	year: '2026',
	// Intentionally coverless to verify graceful classical folio imprint fallback!
	cover: undefined,
	category: '音乐与音频',
	tags: ['Vocaloid', '歌声合成', '工程资料'],
	updatedAt: '2026-11-28',
	detailContent: {
		kind: 'collection',
		sections: [
			{
				id: 'dictionaries',
				title: '发音辞典与音素对照',
				paragraphs: ['汇总日语、中文及英语声库在常见编辑器中的 X-SAMPA 音素映射表与连音平滑建议。'],
				items: [
					{
						title: '日文假名与罗马音音素速查表',
						description: '适用于主流 V4 / V5 声库的基础清浊音与促音切分参考。',
						href: '#phoneme-ja',
						badge: 'PDF · 参考表',
					},
					{
						title: '跨语种滑音与呼吸参数笔记',
						description: 'DYN、BRI 与 PIT 参数包络的常用起音处理示例。',
						href: '#envelope-notes',
						badge: '笔记',
					},
				],
			},
			{
				id: 'templates',
				title: '基础工程模板',
				items: [
					{
						title: '干净人声导轨与混音分轨命名规范',
						description: '便于归档主唱、和声与伴奏干声的目录结构约定。',
						href: '#stem-template',
						badge: 'ZIP · 模板',
					},
				],
			},
		],
		sources: [{ title: 'YAMAHA Vocaloid 官方文档', href: 'https://www.vocaloid.com/' }],
	},
};

/**
 * Temporary Scenario C scalability simulation fixtures (ONLY included when LAB_SCENARIO_C_MANY=1;
 * simulates 24 catalogue entries across two pages. The public build rejects the fixture flag.
 */
const SCENARIO_C_EXTRA_FIXTURES: ResourceCatalogItem[] = [
	{
		slug: 'art-nouveau-ornaments',
		title: '新艺术运动书籍纹章与花边图谱',
		description: '收录十九世纪末至二十世纪初欧洲出版物扉页、藤蔓边框与藏书票线稿样张。',
		dateLabel: '1898 — 1912',
		format: '图版集',
		year: '1904',
		cover: { src: weiserArtNouveau.src, width: weiserArtNouveau.width, height: weiserArtNouveau.height },
		category: '视觉图谱',
		series: '出版史图录',
		tags: ['Art Nouveau', '书籍装帧'],
		updatedAt: '2026-11-20',
		detailContent: { kind: 'collection', sections: [{ id: 'plates', title: '图版目录', paragraphs: ['按年代与印厂归档。'] }] },
	},
	{
		slug: 'cjk-typesetting-notes',
		title: '中西文混排与古典标点排版规范汇编',
		description: '面向长文静态出版的行距、字偶距、引号与书名号挤压规则备忘。',
		format: '排版手册',
		year: '2025',
		cover: undefined,
		category: '出版与排版',
		series: '出版史图录',
		tags: ['Typography', 'CJK'],
		updatedAt: '2026-11-12',
		detailContent: { kind: 'collection', sections: [{ id: 'rules', title: '标点与行高', paragraphs: ['整理常用西文衬线与中文宋体配比。'] }] },
	},
	{
		slug: 'byzantine-chronology-tables',
		title: '拜占庭历代王朝世系与地图索引',
		description: '配合阅读札记整理的东罗马帝国疆域变迁、教区分布与编年对照表。',
		format: '史学附表',
		year: '2026',
		cover: { src: mirellePlate.src, width: mirellePlate.width, height: mirellePlate.height },
		category: '文献索引',
		tags: ['Byzantium', '地图'],
		updatedAt: '2026-11-03',
		detailContent: { kind: 'collection', sections: [{ id: 'tables', title: '王朝年表', paragraphs: ['自君士坦丁堡建城至 1453 年。'] }] },
	},
	{
		slug: 'numbered-musical-score-kit',
		title: '简谱 SVG 离线渲染与排版工具链',
		description: '用于博客文章内嵌简谱的高清矢量生成脚本与拍号样式约定。',
		format: '开源脚本',
		year: '2026',
		cover: undefined,
		category: '软件与工具',
		tags: ['SVG', '简谱'],
		updatedAt: '2026-10-24',
		detailContent: { kind: 'collection', sections: [{ id: 'cli', title: '命令行用法', paragraphs: ['支持构建期静态预渲染。'] }] },
	},
	{
		slug: 'botanical-illustrations-index',
		title: '江南四时草木手绘博物图鉴索引',
		description: '整理花叶标本记录、古本草木考证与植物水彩参考名录。',
		format: '博物目录',
		year: '2024',
		cover: { src: ranunculusPlate.src, width: ranunculusPlate.width, height: ranunculusPlate.height },
		category: '博物与图鉴',
		series: '手绘资料',
		tags: ['Botanical', '草木'],
		updatedAt: '2026-10-11',
		detailContent: { kind: 'collection', sections: [{ id: 'flora', title: '花木名录', paragraphs: ['按节气与科属编排。'] }] },
	},
	{
		slug: 'historical-costume-glossary',
		title: '近代欧洲礼服与骑装形制辞典',
		description: '角色服装设定常用的裙撑、领型、织物纹样与剪裁术语中英法对照。',
		format: '术语辞典',
		year: '2025',
		cover: { src: rhaelysaPlate.src, width: rhaelysaPlate.width, height: rhaelysaPlate.height },
		category: '服饰与设定',
		series: '手绘资料',
		tags: ['Costume', '术语'],
		updatedAt: '2026-09-28',
		detailContent: { kind: 'collection', sections: [{ id: 'terms', title: '形制词条', paragraphs: ['收录十八至十九世纪常见服饰构件。'] }] },
	},
];

export function getAllResources(): ResourceCatalogItem[] {
	const list = buildArchiveResources();
	if (process.env.LAB_SCENARIO_B_VOCALOID === '1' || process.env.LAB_SCENARIO_C_MANY === '1') {
		list.push(SCENARIO_B_VOCALOID_FIXTURE);
	}
	if (process.env.LAB_SCENARIO_C_MANY === '1') {
		list.push(...SCENARIO_C_EXTRA_FIXTURES);
		for (const [suffix, label, examples] of [
			['appendix', '附录', SCENARIO_C_EXTRA_FIXTURES],
			['supplement', '补遗', SCENARIO_C_EXTRA_FIXTURES],
			['reference', '参照', SCENARIO_C_EXTRA_FIXTURES.slice(0, 4)],
		] as const) {
			for (const example of examples) {
				list.push({ ...example, slug: `${example.slug}-${suffix}`, title: `${example.title} · ${label}` });
			}
		}
	}
	return list;
}

export async function getResourceVolumes(slug: string): Promise<LabCodexVolume[]> {
	if (slug === 'quintessence') {
		return getAllCodexVolumes();
	}
	return [];
}
