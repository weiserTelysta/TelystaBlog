import plate from '@site/assets/images/accordion/accordion_mirelle.webp';

export interface CodexOutlineItem {
	id: string;
	title: string;
	level: number;
}

export interface CodexBlockItem {
	id: string;
	kind: 'heading' | 'paragraph' | 'plate' | 'table';
	level?: number;
	text?: string;
	imageUrl?: string;
	imageAlt?: string;
	imageWidth?: number;
	imageHeight?: number;
	editorNote?: boolean;
	rows?: string[][];
}

export interface LabCodexVolume {
	id: string;
	title: string;
	description: string;
	sourceHref: string;
	translationHref?: string;
	translationLabel?: string;
	originalDownload?: string;
	editionDate: string;
	frontispiece: string[];
	outline: CodexOutlineItem[];
	items: CodexBlockItem[];
}

export const previewVolumes: LabCodexVolume[] = ['1', '1-5', '2', '3'].map((id) => ({
	id,
	title: '元素法典 · 试读卷 ' + id,
	description: '独立的档案阅读样章。',
	sourceHref: '#opening',
	editionDate: '2026-01-12',
	frontispiece: ['Telysta Design Lab', '分卷阅读校样'],
	outline: [
		{ id: 'opening', title: '开篇', level: 1 },
		{ id: 'plates', title: '印本图版', level: 2 },
		{ id: 'record', title: '档案记录', level: 1 },
	],
	items: [
		{ id: 'opening', kind: 'heading', level: 1, text: '开篇' },
		{ id: 'intro', kind: 'paragraph', text: '本页用于观察分卷、侧栏和正文的排版，与正式档案独立。' },
		{ id: 'plates', kind: 'heading', level: 2, text: '印本图版' },
		{ id: 'sample', kind: 'plate', imageUrl: plate.src, imageAlt: '版式测试图', imageWidth: plate.width, imageHeight: plate.height },
		{ id: 'record', kind: 'heading', level: 1, text: '档案记录' },
		{ id: 'sample-note', kind: 'paragraph', editorNote: true, text: '图版按原比例展示。' },
	],
}));

export function getResourceVolumes(slug: string) {
	return slug === 'quintessence' ? previewVolumes : [];
}
