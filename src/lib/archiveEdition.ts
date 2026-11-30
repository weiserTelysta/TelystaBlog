import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'astro/zod';

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const blockId = z.string().regex(/^(?:p\d{4}(?:-r\d+-c\d+-p\d+)*|note-\d+-p\d+)$/);
const image = z.string().regex(/^[a-f0-9]{64}\.(?:png|jpe?g|gif|webp|avif|bmp)$/);
const span = z.union([
	z.object({ text: z.string(), marks: z.array(z.enum(['bold', 'italic', 'strike', 'underline'])).optional() }),
	z.object({ image, alt: z.string() }),
	z.object({ marker: z.string().regex(/^\d+$/), role: z.enum(['reference', 'start', 'end']) }),
]);
const paragraph = z.object({ id: blockId, type: z.literal('paragraph'), spans: z.array(span), editorNote: z.boolean().optional() });
const heading = z.object({ id: blockId, type: z.literal('heading'), level: z.number().int().min(1).max(5), text: z.string(), spans: z.array(span) });
const textBlock = z.union([paragraph, heading]);
const table = z.object({ id: blockId, type: z.literal('table'), rows: z.array(z.array(z.array(textBlock))) });
const note = z.object({
	id: z.string().regex(/^\d+$/),
	author: z.string().nullable(),
	date: z.string().nullable(),
	repliesTo: z.string().regex(/^\d+$/).nullable(),
	locations: z.object({ reference: z.array(z.object({ block: blockId })).optional() }),
	blocks: z.array(textBlock),
});
const editionSchema = z.object({
	schema: z.literal(1),
	source: z.object({ volume: z.string(), edition: z.string().regex(/^\d{8}$/), sha256: digest }),
	blocks: z.array(z.union([textBlock, table])).min(1),
	comments: z.array(note).default([]),
});

export type ArchiveEdition = z.infer<typeof editionSchema>;
export type EditionBlock = ArchiveEdition['blocks'][number];
export type EditionRelease = {
	url: string;
	sha256: string;
	mediaBase?: string;
	includeSourceNotes?: true;
};

const maxEditionBytes = 4 * 1024 * 1024;

function publicUrl(address: string) {
	const url = new URL(address);
	if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash) {
		throw new Error('Archive edition URLs must be plain public HTTPS URLs.');
	}
	return url;
}

export async function loadArchiveEdition(volume: string, release?: EditionRelease): Promise<ArchiveEdition | undefined> {
	if (!release) return undefined;
	const url = publicUrl(release.url);
	digest.parse(release.sha256);
	if (release.mediaBase && !publicUrl(release.mediaBase).pathname.endsWith('/')) {
		throw new Error('Archive edition media base must end in a slash.');
	}
	const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
	if (!response.ok || !response.body) throw new Error(`Archive edition ${volume}: HTTP ${response.status}`);
	const reader = response.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const chunk = await reader.read();
		if (chunk.done) break;
		size += chunk.value.byteLength;
		if (size > maxEditionBytes) {
			await reader.cancel();
			throw new Error(`Archive edition ${volume} exceeds its import limit.`);
		}
		chunks.push(chunk.value);
	}
	const bytes = Buffer.concat(chunks);
	if (createHash('sha256').update(bytes).digest('hex') !== release.sha256) {
		throw new Error(`Archive edition ${volume} differs from the pinned release.`);
	}
	return parseEdition(bytes, volume, release.includeSourceNotes === true);
}

export async function loadLocalArchiveEdition(archiveId: string, volume: string) {
	const directory = process.env.TELYSTA_LOCAL_ARCHIVE_DIR;
	if (!import.meta.env?.DEV || !directory || archiveId !== 'quintessence' || !/^(?:1|1-5|2|2-5)$/.test(volume)) {
		return undefined;
	}
	const bytes = await readFile(join(directory, `volume-${volume}.json`));
	return parseEdition(bytes, volume, true);
}

function parseEdition(bytes: Buffer, volume: string, withNotes: boolean) {
	if (bytes.byteLength > maxEditionBytes) throw new Error(`Archive edition ${volume} exceeds its import limit.`);
	const edition = editionSchema.parse(JSON.parse(bytes.toString('utf8')));
	if (edition.source.volume !== volume) throw new Error(`Archive edition ${volume} declares a different volume.`);
	if (!withNotes) edition.comments = [];
	const ids = new Set(edition.blocks.map(block => block.id));
	if (ids.size !== edition.blocks.length) throw new Error(`Archive edition ${volume} contains duplicate block IDs.`);
	return edition;
}
