import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mediaDimensions from '../media-dimensions.json';

const libraryCoverDims = mediaDimensions.library as Record<string, [number, number]>;

function lookupCoverDims(coverUrl?: string): { width?: number; height?: number } {
	if (!coverUrl) return {};
	const key = coverUrl.split('/').pop()?.split('?')[0] || '';
	const dims = libraryCoverDims[key];
	return dims ? { width: dims[0], height: dims[1] } : {};
}

function findRepoRoot(): string {
	let dir = process.cwd();
	for (let k = 0; k < 6; k++) {
		if (fs.existsSync(path.join(dir, 'src/content/ebooks/catalog'))) return dir;
		dir = path.dirname(dir);
	}
	return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
}

const repoRoot = findRepoRoot();
const catalogDir = path.join(repoRoot, 'src/content/ebooks/catalog');

export interface LabBookFile {
	format: string;
	href: string;
	bytes: number;
}

export interface LabBookCoverAsset {
	src: string;
	width?: number;
	height?: number;
}

export interface LabBook {
	id: string;
	title: string;
	authors: string[];
	description: string;
	publisher?: string;
	language?: string;
	clcLetter: string;
	clcClassName: string;
	clcCode: string;
	clcName: string;
	access: 'public' | 'protected';
	cover?: string;
	coverWidth?: number;
	coverHeight?: number;
	files: LabBookFile[];
	formats: string[];
}

export interface ClcBooklistSummary {
	code: string;
	name: string;
	letter: string;
	count: number;
	covers: string[];
	coverAssets: LabBookCoverAsset[];
}

export interface ClcClassSummary {
	letter: string;
	name: string;
	count: number;
	publicCount: number;
	protectedCount: number;
	covers: string[];
	coverAssets: LabBookCoverAsset[];
	booklists: ClcBooklistSummary[];
}

export interface LibraryCatalogData {
	totalBooks: number;
	publicBooks: number;
	protectedBooks: number;
	formatCounts: Record<string, number>;
	classes: ClcClassSummary[];
	books: LabBook[];
}

let cachedCatalog: LibraryCatalogData | null = null;

export function getLibraryCatalogData(): LibraryCatalogData {
	if (cachedCatalog) return cachedCatalog;

	const classNames = JSON.parse(fs.readFileSync(path.join(catalogDir, '_classes.json'), 'utf8')) as Record<string, string>;
	const jsonFiles = fs
		.readdirSync(catalogDir)
		.filter((f) => f.endsWith('.json') && !f.startsWith('_'))
		.sort();

	const books: LabBook[] = [];
	const classes: ClcClassSummary[] = [];
	const formatCounts: Record<string, number> = {};
	let publicBooks = 0;
	let protectedBooks = 0;

	for (const file of jsonFiles) {
		const letter = file.replace('.json', '');
		const clsName = classNames[letter] || letter;
		const parsed = JSON.parse(fs.readFileSync(path.join(catalogDir, file), 'utf8')) as {
			category?: string;
			booklists?: Array<{
				clcCode?: string;
				clcName?: string;
				books?: Array<{
					id: string;
					title: string;
					authors?: string[];
					description?: string;
					publisher?: string;
					language?: string;
					cover?: string;
					access?: string;
					draft?: boolean;
					files?: Array<{ format?: string; href?: string; bytes?: number }>;
				}>;
			}>;
		};

		let clsPub = 0;
		let clsProt = 0;
		const clsCovers: string[] = [];
		const clsCoverAssets: LabBookCoverAsset[] = [];
		const booklistMap = new Map<string, ClcBooklistSummary>();

		for (const bl of parsed.booklists || []) {
			const clcCode = bl.clcCode || letter;
			const clcName = bl.clcName || clsName;
			let blEntry = booklistMap.get(clcCode);
			if (!blEntry) {
				blEntry = { code: clcCode, name: clcName, letter, count: 0, covers: [], coverAssets: [] };
				booklistMap.set(clcCode, blEntry);
			}

			for (const raw of bl.books || []) {
				if (raw.draft) continue;
				const isProt = raw.access === 'protected' || raw.access === 'private';
				if (isProt) {
					protectedBooks++;
					clsProt++;
				} else {
					publicBooks++;
					clsPub++;
				}

				const coverDims = lookupCoverDims(raw.cover);
				blEntry.count++;
				if (!isProt && raw.cover) {
					if (clsCovers.length < 2) {
						clsCovers.push(raw.cover);
						clsCoverAssets.push({ src: raw.cover, width: coverDims.width, height: coverDims.height });
					}
					if (blEntry.covers.length < 2) {
						blEntry.covers.push(raw.cover);
						blEntry.coverAssets.push({ src: raw.cover, width: coverDims.width, height: coverDims.height });
					}
				}

				const bookFiles: LabBookFile[] = (raw.files || []).map((f) => {
					const fmt = String(f.format || 'OTHER').toUpperCase();
					formatCounts[fmt] = (formatCounts[fmt] || 1) + (formatCounts[fmt] ? 1 : 0);
					return {
						format: fmt,
						href: String(f.href || ''),
						bytes: Number(f.bytes || 0),
					};
				});
				const formats = [...new Set(bookFiles.map((f) => f.format))];

				books.push({
					id: raw.id,
					title: raw.title,
					authors: Array.isArray(raw.authors) ? raw.authors : [],
					description: raw.description || '',
					publisher: raw.publisher,
					language: raw.language,
					clcLetter: letter,
					clcClassName: clsName,
					clcCode,
					clcName,
					access: isProt ? 'protected' : 'public',
					cover: raw.cover,
					coverWidth: coverDims.width,
					coverHeight: coverDims.height,
					files: bookFiles,
					formats,
				});
			}
		}

		const sortedBooklists = [...booklistMap.values()]
			.filter((item) => item.count > 0)
			.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));

		if (clsPub + clsProt > 0) {
			classes.push({
				letter,
				name: clsName,
				count: clsPub + clsProt,
				publicCount: clsPub,
				protectedCount: clsProt,
				covers: clsCovers,
				coverAssets: clsCoverAssets,
				booklists: sortedBooklists,
			});
		}
	}

	classes.sort((a, b) => a.letter.localeCompare(b.letter));

	cachedCatalog = {
		totalBooks: books.length,
		publicBooks,
		protectedBooks,
		formatCounts,
		classes,
		books,
	};
	return cachedCatalog;
}

/** Format current date in Beijing Time (UTC+8, Asia/Shanghai) as YYYY-MM-DD */
export function getBeijingDateString(now = new Date()): string {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Asia/Shanghai',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	}).formatToParts(now);
	const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
	const m = parts.find((p) => p.type === 'month')?.value ?? '01';
	const d = parts.find((p) => p.type === 'day')?.value ?? '01';
	return `${y}-${m}-${d}`;
}

/** Deterministic PRNG seeded by Beijing date so all visitors see the exact same 3 picks on a given Beijing day */
function hashSeed(str: string): number {
	let h = 2166136261 >>> 0;
	for (let i = 0; i < str.length; i++) {
		h ^= str.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function getDailyRecommendedBooks(beijingDate = getBeijingDateString()): {
	beijingDate: string;
	books: LabBook[];
} {
	const catalog = getLibraryCatalogData();
	// Prefer public books with real covers and clear authors for a curated daily shelf
	const pool = catalog.books.filter((b) => b.access === 'public' && b.cover && b.title.length >= 2);
	const rand = mulberry32(hashSeed(`telysta-daily-books:${beijingDate}`));

	const picked: LabBook[] = [];
	const usedIndices = new Set<number>();
	const usedClasses = new Set<string>();

	// Try to diversify across CLC classes while staying 100% deterministic for the Beijing day
	let guard = 0;
	while (picked.length < 3 && guard < 120 && pool.length >= 3) {
		guard++;
		const idx = Math.floor(rand() * pool.length);
		if (usedIndices.has(idx)) continue;
		const candidate = pool[idx];
		if (guard < 40 && usedClasses.has(candidate.clcLetter)) continue;
		usedIndices.add(idx);
		usedClasses.add(candidate.clcLetter);
		picked.push(candidate);
	}

	return { beijingDate, books: picked };
}

export function formatBytes(bytes: number): string {
	if (!bytes || bytes <= 0) return '—';
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
