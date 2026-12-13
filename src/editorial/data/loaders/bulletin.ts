import { publishedDisplay } from '../siteDisplay';
import { remainingUpdates } from '../../../../shared/contracts/siteDisplay';
import fs from 'node:fs';
import path from 'node:path';
import { repositoryRoot } from '../repository';
import { getPublishedEssays, getLatestUpdatedEssay } from './essays';
import { getAllGalleryItems } from './gallery';
import { getAllResources } from './resources';
import { essayHref } from '../publication';

const libraryDataDir = path.join(repositoryRoot, 'data/library');

const MONTHS_AP = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

function toShortDate(isoDate: string): string {
	const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
	if (!m) return isoDate;
	const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
	return `${MONTHS_AP[monthIdx]} ${Number(m[3])}`;
}

function daysBetween(aIso: string, bIso: string): number {
	const tA = Date.parse(`${aIso}T00:00:00Z`);
	const tB = Date.parse(`${bIso}T00:00:00Z`);
	if (Number.isNaN(tA) || Number.isNaN(tB)) return 999;
	return Math.abs(tA - tB) / 86_400_000;
}

export type BulletinKind = 'manual' | 'library' | 'essay' | 'gallery' | 'resource';

export interface BulletinItem {
	id: string;
	kind: BulletinKind;
	title: string;
	href: string;
	date: string;
	shortDate: string;
}

interface IngestLogBatch {
	date: string;
	count: number;
}

/**
 * Reads real `data/library/ingest-YYYY-MM-DD.json` audit logs (read-only)
 * and coalesces adjacent batches within a 72-hour window so back-to-back
 * uploads become a single crisp milestone instead of flooding the queue.
 */
function loadCoalescedLibraryMilestones(): BulletinItem[] {
	if (!fs.existsSync(libraryDataDir)) return [];

	const rawBatches: IngestLogBatch[] = [];
	for (const name of fs.readdirSync(libraryDataDir)) {
		const m = name.match(/^ingest-(\d{4}-\d{2}-\d{2})\.json$/);
		if (!m) continue;
		try {
			const parsed = JSON.parse(fs.readFileSync(path.join(libraryDataDir, name), 'utf8')) as {
				reviewedAt?: string;
				records?: unknown[];
			};
			const count = Array.isArray(parsed.records) ? parsed.records.length : 0;
			if (count <= 0) continue;
			const date = String(parsed.reviewedAt || m[1]).slice(0, 10);
			rawBatches.push({ date, count });
		} catch {}
	}

	rawBatches.sort((a, b) => a.date.localeCompare(b.date));

	const merged: IngestLogBatch[] = [];
	for (const batch of rawBatches) {
		const prev = merged[merged.length - 1];
		if (prev && daysBetween(prev.date, batch.date) <= 3) {
			prev.count += batch.count;
			if (batch.date > prev.date) prev.date = batch.date;
		} else {
			merged.push({ ...batch });
		}
	}

	// Only surface meaningful batch milestones (>= 10 books, or standalone batch if no essay already announces the module launch)
	return merged
		.filter((b) => b.count >= 10)
		.map((b) => ({
			id: `lib-${b.date}`,
			kind: 'library' as const,
			title: `书室新增收录 ${b.count} 册藏书`,
			href: '/library/',
			date: b.date,
			shortDate: toShortDate(b.date),
		}));
}

/**
 * Coalesces gallery artworks added within a 48-hour window into a single
 * milestone ("画廊新增《…》" for 1 work, or "画廊新增《…》等 N 幅作品" for a batch).
 */
function loadCoalescedGalleryMilestones(): BulletinItem[] {
	const allArt = [...getAllGalleryItems()].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
	const groups: Array<{ date: string; leadTitle: string; leadId: string; count: number }> = [];

	for (const art of allArt) {
		const prev = groups[groups.length - 1];
		if (prev && daysBetween(prev.date, art.updatedAt) <= 2) {
			prev.count += 1;
			if (art.updatedAt >= prev.date) {
				prev.date = art.updatedAt;
				prev.leadTitle = art.title;
				prev.leadId = art.id;
			}
		} else {
			groups.push({
				date: art.updatedAt,
				leadTitle: art.title,
				leadId: art.id,
				count: 1,
			});
		}
	}

	return groups.map((g) => ({
		id: `gal-${g.date}`,
		kind: 'gallery' as const,
		title: g.count === 1 ? `画廊新增《${g.leadTitle}》` : `画廊新增《${g.leadTitle}》等 ${g.count} 幅作品`,
		href: g.count === 1 ? `/gallery/#${g.leadId}` : '/gallery/',
		date: g.date,
		shortDate: toShortDate(g.date),
	}));
}

function loadResourceMilestones(): BulletinItem[] {
	return getAllResources()
		.filter((r) => !r.slug.includes('vocaloid'))
		.map((r) => ({
			id: `res-${r.slug}`,
			kind: 'resource' as const,
			title: `资源库归档《${r.title}》`,
			href: `/resources/${r.slug}/`,
			date: '2026-09-01',
			shortDate: 'Sept. 1',
		}));
}

/**
 * Builds the bounded Major Updates Message Queue for Prologue (`/`):
 * - Excludes the single essay already spotlighted on the left column (zero duplication).
 * - Coalesces batch book ingests & multi-artwork uploads (zero micro-spam).
 * - Caps single-essay items at 3 slots when recent Library/Gallery/Resource
 *   milestones exist within 90 days so cross-site milestones stay visible,
 *   then orders the final queue strictly chronologically (newest -> oldest).
 */
export function getMajorSiteBulletins(limit = 5): BulletinItem[] {
	const spotlightEssay = getLatestUpdatedEssay();

	const essayMilestones: BulletinItem[] = getPublishedEssays()
		.filter((e) => e.slug !== spotlightEssay.slug)
		.map((e) => ({
			id: `post-${e.slug}`,
			kind: 'essay' as const,
			title: e.title,
		href: essayHref(e.slug),
			date: e.publishedAt,
			shortDate: e.shortDate,
		}));

	const nonEssayMilestones: BulletinItem[] = [
		...loadCoalescedLibraryMilestones(),
		...loadCoalescedGalleryMilestones(),
		...loadResourceMilestones(),
	].sort((a, b) => b.date.localeCompare(a.date));

	const anchorDate = spotlightEssay.updatedAt || spotlightEssay.publishedAt;
	const recentNonEssay = nonEssayMilestones.filter((m) => daysBetween(anchorDate, m.date) <= 90);

	// Reserve up to 2 slots for recent non-essay milestones (e.g. Library batch, Gallery addition)
	// so a burst of essays never drowns out major cross-channel updates.
	const reservedNonEssay = recentNonEssay.slice(0, 2);
	const essayQuota = Math.max(0, limit - reservedNonEssay.length);
	const chosenEssays = essayMilestones.slice(0, essayQuota);

	const combined = [...reservedNonEssay, ...chosenEssays];

	// Backfill if fewer than `limit`
	if (combined.length < limit) {
		const usedIds = new Set(combined.map((c) => c.id));
		const pool = [...nonEssayMilestones, ...essayMilestones].sort((a, b) => b.date.localeCompare(a.date));
		for (const candidate of pool) {
			if (combined.length >= limit) break;
			if (!usedIds.has(candidate.id)) {
				usedIds.add(candidate.id);
				combined.push(candidate);
			}
		}
	}

	return combined.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
}

export function homeUpdates(): BulletinItem[] {
	const pinned = publishedDisplay.announcements.map((item,i) => ({
		...item, kind:'manual' as const, id:'manual-'+i, shortDate:toShortDate(item.date)
	}));
	return [...pinned, ...remainingUpdates(publishedDisplay, getMajorSiteBulletins())];
}
