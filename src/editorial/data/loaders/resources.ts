import { archives } from '@site/config/content/archives';

import type { ResourceCatalogItem } from '../resourceCatalog';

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
			})),
			notes: arch.overview,
			sources: arch.sources,
		},
	}));
}

export function getAllResources(): ResourceCatalogItem[] {
	return buildArchiveResources();
}

export function getResourceDirectory() {
	const tools: ResourceCatalogItem[] = [{
		slug: 'telystascribe', title: 'TelystaScribe', category: '工具', format: 'OCR 校对 · EPUB 排版',
		year: '2026', updatedAt: '2026-12-30',
		description: '对照扫描原页校正 OCR 文字，排成横版或竖版 EPUB。',
		externalHref: 'https://weisertelysta.github.io/TelystaScribe/zh/',
		tags: ['macOS', 'Windows', '电子书', 'OCR', 'PDF', 'EPUB', '校对', '排版'], detailContent: { kind: 'collection', sections: [] },
	}, {
		slug: 'color', title: 'Telysta 色板', category: '工具', format: 'HEX · CSS',
		year: '2026', updatedAt: '2026-12-21',
		description: '取自山茶花徽的五种颜色，可复制色值或下载样式表。',
		tags: ['设计资源', '山茶', '配色', '色彩', '视觉设计'], detailContent: { kind: 'collection', sections: [] },
	}];
	return [
		{ id: 'tools', title: 'Tools', label: '工具', items: tools },
		{ id: 'archive', title: 'Archive', label: '档案', items: getAllResources() },
	];
}
