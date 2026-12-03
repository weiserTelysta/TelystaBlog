import { loadArchiveEdition, type ArchiveEdition } from '@site/lib/archiveEdition';
import { archives, type ArchiveVolume } from '@site/config/content/archives';
import { getMediaDimensions } from '@site/editorial/data/mediaDimensions';

type TextBlock = Exclude<ArchiveEdition['blocks'][number], { type: 'table' }>;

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

function plainTextOfSpans(spans: TextBlock['spans']): string {
	return spans
		.map((s) => ('text' in s ? s.text : ''))
		.join('')
		.replace(/\u00a0/g, ' ')
		.trim();
}

function parseVolume(vol: ArchiveVolume, edition: ArchiveEdition): LabCodexVolume {
	const mediaBase =
		(vol.release?.mediaBase || 'https://assets.telysta.com/archives/quintessence/v2022.11.20-r1/media/').replace(
			/\/+$/,
			'',
		) + '/';
	const blocks = edition.blocks;

	// Extract book frontispiece lines before the first heading
	const firstHeadingIdx = blocks.findIndex((b) => b.type === 'heading');
	const preSlice = firstHeadingIdx > 0 && firstHeadingIdx <= 60 ? blocks.slice(0, firstHeadingIdx) : [];
	const hasPreImage = preSlice.some((b) => b.type === 'table' || b.spans.some((s) => 'image' in s));
	const splitAt = preSlice.length > 0 && !hasPreImage ? firstHeadingIdx : 0;
	const frontispiece = blocks
		.slice(0, splitAt)
		.map((b) => b.type === 'table' ? '' : plainTextOfSpans(b.spans))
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

		if (b.type === 'table') {
			const rows = b.rows.map((row) =>
				row.map((cell) => cell.map((cb) => plainTextOfSpans(cb.spans)).filter(Boolean).join(' / ')),
			);
			items.push({ id: b.id, kind: 'table', rows });
			continue;
		}

		const imgSpans = b.spans.filter((s) => 'image' in s);
		for (let k = 0; k < imgSpans.length; k++) {
			const { width, height } = getMediaDimensions('codex', imgSpans[k].image);
			items.push({
				id: k === 0 ? b.id : `${b.id}-img-${k}`,
				kind: 'plate',
				imageUrl: `${mediaBase}${imgSpans[k].image}`,
				imageAlt: imgSpans[k].alt || '',
				imageWidth: width,
				imageHeight: height,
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

export function getAllCodexVolumes(): Promise<LabCodexVolume[]> {
	return Promise.all(quintessenceArchive.volumes.map(async (volume) => {
		const edition = await loadArchiveEdition(volume.id, volume.release);
		if (!edition) throw new Error(`Quintessence volume ${volume.id} has no pinned release.`);
		return parseVolume(volume, edition);
	}));
}

export function getResourceVolumes(slug: string): Promise<LabCodexVolume[]> {
	return slug === 'quintessence' ? getAllCodexVolumes() : Promise.resolve([]);
}
