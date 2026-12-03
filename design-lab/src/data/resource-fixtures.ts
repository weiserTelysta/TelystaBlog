import type { ResourceCatalogItem } from '@site/editorial/data/resourceCatalog';
import { previewVolumes } from './quintessence';
import weiserArtNouveau from '@site/assets/images/accordion/accordion_weiser_artnouveau.webp';
import ranunculusPlate from '@site/assets/images/series/ranunculus.webp';
import mirellePlate from '@site/assets/images/accordion/accordion_mirelle.webp';
import rhaelysaPlate from '@site/assets/images/accordion/accordion_rhaelysa_01.webp';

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
	const list: ResourceCatalogItem[] = [{
		slug: 'quintessence', title: '元素法典', subtitle: '设计验证用档案',
		description: '用于验证档案封面、分卷导航和长文排版的独立样本。',
		format: '四卷本', year: '2022', updatedAt: '2026-01-12', category: '互联网档案',
		tags: ['NovelAI', '预览'],
		cover: {
			src: weiserArtNouveau.src, width: weiserArtNouveau.width, height: weiserArtNouveau.height,
			position: '50% 12%',
		},
		detailContent: {
			kind: 'codex', volumes: previewVolumes.map(({ id, title, description }) => ({ id, title, description })),
			notes: [{ id: 'preview', title: '实验馆校样', paragraphs: ['样章仅用于检验界面，正式档案页面提供原件。'] }],
			sources: [],
		},
	}];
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
