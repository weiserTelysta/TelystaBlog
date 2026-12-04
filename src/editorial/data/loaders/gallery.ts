import fs from 'node:fs';
import path from 'node:path';
import { repositoryRoot } from '../repository';
import yaml from 'yaml';
import { isPublicIllustration } from '@site/lib/resources/resourceDisplayPolicy';
import { isPublicResourceDownload } from '@site/lib/resources/resourceDownloadPolicy';

const resourcesRoot = path.join(repositoryRoot, 'src/content/resources');
const cdnManifestPath = path.join(repositoryRoot, 'src/generated/cdn-assets.json');

export interface GalleryPlate {
	src: string;
	thumbSrc: string;
	originalHref: string;
	originalFormat: string;
	width: number;
	height: number;
	aspectRatio: number;
	alt: string;
}

export interface GalleryItem {
	id: string;
	title: string;
	type: 'illustration' | 'image';
	typeLabel: string;
	group: string;
	groupLabel: string;
	updatedAt: string;
	coverSrc: string;
	width: number;
	height: number;
	aspectRatio: number;
	orientation: 'landscape' | 'square' | 'portrait';
	pixelArt: boolean;
	plates: GalleryPlate[];
}

interface CdnFile {
	path: string;
	format?: string;
	width?: number;
	height?: number;
}

interface CdnAssetEntry {
	cover?: CdnFile;
	display?: CdnFile;
	original?: CdnFile;
}

interface CdnManifest {
	origin: string;
	assets: Record<string, CdnAssetEntry>;
}

const rasterFormats = new Set(['PNG', 'JPEG', 'JPG', 'WEBP', 'AVIF', 'GIF']);

function fileFormat(file: CdnFile): string {
	return (file.format || path.extname(file.path).slice(1) || 'WEBP').toUpperCase();
}

const GROUP_LABELS: Record<string, string> = {
	telysta: 'Telysta',
	weiser: 'Weiser',
	rhaelysa: 'Rhaelysa',
	mirelle: 'Mirelle',
	alice: 'Alice',
	archive: 'Archive & Studies',
	teto: 'Others',
	image: 'Others',
};

function joinUrl(origin: string, assetPath: string): string {
	return `${origin.replace(/\/+$/, '')}/${assetPath.replace(/^\/+/, '')}`;
}

function walkMd(dir: string, out: string[] = []): string[] {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walkMd(full, out);
		else if (entry.name.endsWith('.md')) out.push(full);
	}
	return out;
}

function classifyOrientation(ar: number): 'landscape' | 'square' | 'portrait' {
	if (ar >= 1.2) return 'landscape';
	if (ar >= 0.84) return 'square';
	return 'portrait';
}

let cachedGallery: GalleryItem[] | null = null;

export function getAllGalleryItems(): GalleryItem[] {
	if (cachedGallery) return cachedGallery;

	const cdn = JSON.parse(fs.readFileSync(cdnManifestPath, 'utf8')) as CdnManifest;
	const files = walkMd(resourcesRoot);
	const items: GalleryItem[] = [];

	for (const file of files) {
		const raw = fs.readFileSync(file, 'utf8');
		const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
		if (!m) continue;
		const fm = yaml.parse(m[1]) as Record<string, unknown>;
		const vis = {
			type: String(fm.type || ''),
			image: String(fm.image || ''),
			status: String(fm.status || 'published'),
			draft: Boolean(fm.draft),
		};
		if (!isPublicIllustration(vis)) continue;

		const key = vis.image.replace(/^asset:/, '');
		const entry = cdn.assets[key];
		if (!entry) continue;
		const coverFile = entry.cover ?? entry.display;
		const displayFile = entry.display ?? entry.cover;
		if (!coverFile || !displayFile) continue;

		const width = coverFile.width ?? displayFile.width ?? 1200;
		const height = coverFile.height ?? displayFile.height ?? 1600;
		const aspectRatio = Number((width / height).toFixed(4));

		const rawGallery = Array.isArray(fm.gallery) ? (fm.gallery as Array<{ src: string; alt?: string }>) : [];
		const plateSources = rawGallery.length > 0 ? rawGallery : [{ src: vis.image, alt: String(fm.title || '') }];
		const plates: GalleryPlate[] = [];

		for (const p of plateSources) {
			const pKey = String(p.src || '').replace(/^asset:/, '');
			const pEntry = cdn.assets[pKey];
			const pDisp = pEntry?.display ?? pEntry?.cover;
			const pThumb = pEntry?.cover ?? pDisp;
			if (!pDisp || !pThumb) continue;
			const original = pEntry?.original;
			const originalFormat = original && fileFormat(original);
			const pOrig = original && originalFormat && rasterFormats.has(originalFormat)
				&& isPublicResourceDownload({ format: originalFormat, href: original.path }) ? original : pDisp;
			const pw = pDisp.width ?? width;
			const ph = pDisp.height ?? height;
			plates.push({
				src: joinUrl(cdn.origin, pDisp.path),
				thumbSrc: joinUrl(cdn.origin, pThumb.path),
				originalHref: joinUrl(cdn.origin, pOrig.path),
				originalFormat: fileFormat(pOrig),
				width: pw,
				height: ph,
				aspectRatio: Number((pw / ph).toFixed(4)),
				alt: String(p.alt || fm.title || ''),
			});
		}

		const relDir = path.relative(resourcesRoot, path.dirname(file)).split(path.sep);
		const rawGroup = relDir[0] === 'illustration' ? (relDir[1] || 'archive') : 'image';
		const group = GROUP_LABELS[rawGroup] ? rawGroup : 'teto';

		const itemType: 'illustration' | 'image' = vis.type === 'image' ? 'image' : 'illustration';
		const sortDate = String(fm.updatedAt || fm.publishedAt || '2026-01-01').slice(0, 10);

		items.push({
			id: String(fm.id || path.basename(file, '.md')),
			title: String(fm.title || ''),
			type: itemType,
			typeLabel: itemType === 'image' ? '图片' : '插画',
			group: group === 'image' ? 'teto' : group,
			groupLabel: GROUP_LABELS[group] ?? 'Others',
			updatedAt: sortDate,
			coverSrc: joinUrl(cdn.origin, coverFile.path),
			width,
			height,
			aspectRatio,
			orientation: classifyOrientation(aspectRatio),
			pixelArt: width <= 128 && height <= 128,
			plates,
		});
	}

	items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
	cachedGallery = items;
	return items;
}

/**
 * Latest two updated artworks for Prologue (sorted strictly by updatedAt ?? publishedAt).
 */
export function getHomepageGalleryPreview(): GalleryItem[] {
	return getAllGalleryItems().slice(0, 2);
}
