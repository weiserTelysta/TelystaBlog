import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { archives, type Archive, type ArchiveVolume } from '@site/config/content/archives';
import mediaDimensions from '../media-dimensions.json';

const codexDims = mediaDimensions.codex as Record<string, [number, number]>;

function findRepoRoot(): string {
	let dir = process.cwd();
	for (let k = 0; k < 6; k++) {
		if (fs.existsSync(path.join(dir, '.tmp/quintessence-cache'))) return dir;
		dir = path.dirname(dir);
	}
	return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
}

const repoRoot = findRepoRoot();
const cacheDir = path.join(repoRoot, '.tmp/quintessence-cache');

interface RawSpanText {
	type: 'text';
	text: string;
}

interface RawSpanImage {
	type: 'image';
	image: string;
	alt?: string;
}

type RawSpan = RawSpanText | RawSpanImage;

interface RawBlock {
	id: string;
	type: 'heading' | 'paragraph' | 'table';
	level?: number;
	text?: string;
	editorNote?: boolean;
	spans?: RawSpan[];
	rows?: Array<Array<Array<{ type: string; spans?: RawSpan[] }>>>;
}

interface RawEdition {
	schema: number;
	source: {
		edition: string;
		sha256: string;
	};
	blocks: RawBlock[];
}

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

const quintessenceArchive = archives[0];

function plainTextOfSpans(spans?: RawSpan[]): string {
	if (!spans) return '';
	return spans
		.map((s) => ('text' in s ? s.text : ''))
		.join('')
		.replace(/\u00a0/g, ' ')
		.trim();
}

function parseVolume(vol: ArchiveVolume, edition: RawEdition): LabCodexVolume {
	const mediaBase =
		(vol.release?.mediaBase || 'https://assets.telysta.com/archives/quintessence/v2022.11.20-r1/media/').replace(
			/\/+$/,
			'',
		) + '/';
	const blocks = edition.blocks;

	// Extract book frontispiece lines before the first heading
	const firstHeadingIdx = blocks.findIndex((b) => b.type === 'heading');
	const preSlice = firstHeadingIdx > 0 && firstHeadingIdx <= 60 ? blocks.slice(0, firstHeadingIdx) : [];
	const hasPreImage = preSlice.some((b) => (b.spans || []).some((s) => 'image' in s));
	const splitAt = preSlice.length > 0 && !hasPreImage ? firstHeadingIdx : 0;
	const frontispiece = blocks
		.slice(0, splitAt)
		.map((b) => plainTextOfSpans(b.spans))
		.filter((t) => t.length > 0);

	const bodyBlocks = blocks.slice(splitAt);
	const outline: CodexOutlineItem[] = [];
	const items: CodexBlockItem[] = [];

	for (const b of bodyBlocks) {
		if (b.type === 'heading') {
			const hText = (b.text || plainTextOfSpans(b.spans)).trim();
			const level = b.level || 2;
			if (hText) {
				outline.push({ id: b.id, title: hText, level });
				items.push({ id: b.id, kind: 'heading', level, text: hText });
			}
			continue;
		}

		if (b.type === 'table' && Array.isArray(b.rows)) {
			const rows = b.rows.map((row) =>
				row.map((cell) => cell.map((cb) => plainTextOfSpans(cb.spans)).filter(Boolean).join(' / ')),
			);
			items.push({ id: b.id, kind: 'table', rows });
			continue;
		}

		const imgSpans = (b.spans || []).filter((s): s is RawSpanImage => 'image' in s);
		for (let k = 0; k < imgSpans.length; k++) {
			const dims = codexDims[imgSpans[k].image];
			items.push({
				id: k === 0 ? b.id : `${b.id}-img-${k}`,
				kind: 'plate',
				imageUrl: `${mediaBase}${imgSpans[k].image}`,
				imageAlt: imgSpans[k].alt || '',
				imageWidth: dims?.[0],
				imageHeight: dims?.[1],
			});
		}

		const text = plainTextOfSpans(b.spans);
		if (text) {
			items.push({
				id: imgSpans.length > 0 ? `${b.id}-txt` : b.id,
				kind: 'paragraph',
				text,
				editorNote: b.editorNote,
			});
		}
	}

	return {
		id: vol.id,
		title: vol.title,
		description: vol.description,
		sourceHref: vol.source,
		translationHref: vol.translation,
		translationLabel: vol.translationLabel,
		originalDownload: vol.originalDownload,
		editionDate: edition.source.edition,
		frontispiece,
		outline,
		items,
	};
}

let cachedVolumes: LabCodexVolume[] | null = null;

export function getAllResourceArchives(): Archive[] {
	return archives;
}

export function getQuintessenceArchive(): Archive {
	return quintessenceArchive;
}

export function getAllCodexVolumes(): LabCodexVolume[] {
	if (cachedVolumes) return cachedVolumes;
	const out: LabCodexVolume[] = [];
	for (const vol of quintessenceArchive.volumes) {
		const cacheFile = path.join(cacheDir, `volume-${vol.id}.json`);
		const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as RawEdition;
		out.push(parseVolume(vol, parsed));
	}
	cachedVolumes = out;
	return out;
}
