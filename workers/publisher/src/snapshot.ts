import { createHash } from 'node:crypto';
import { fromMarkdown } from 'mdast-util-from-markdown';
import type { RootContent } from 'mdast';
import { parseDocument } from 'yaml';
import { isPublishedPostAuthor, normalizePublicationSource } from '../../../shared/contracts/postPublicationSource';

export const POST_ROOT = 'src/content/weiser-posts/';
export const AUTHORS_PATH = 'data/post-authors.json';
export const SITE_ORIGIN = 'https://telysta.com';
export const POST_ID = /^post_WEISER[a-f0-9]{12}$/;
export const COMMIT_SHA = /^[a-f0-9]{40}$/;
const SOURCE_HASH = /^[a-f0-9]{64}$/;
const MAX_SOURCE_BYTES = 1_000_000;
const FRONTMATTER = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;

export class PublicationError extends Error {
	constructor(readonly code: string, readonly state: 'failed' | 'conflict' | 'retry' = 'failed') {
		super(code);
	}
}

export type Snapshot = {
	document_id: string;
	revision: number;
	source_path: string;
	source: string;
	base_hash: string | null;
	source_hash: string;
	author_name: string;
	author_username: string | null;
};

export type GitArticle = {
	documentId: string;
	path: string;
	source: string;
	sha256: string;
	commitSha: string;
	publicationRevision: number | null;
};

export type AuthorEntry = { sha256: string; revision: number; author: { name: string; username: string | null } };
export type AuthorManifest = Record<string, AuthorEntry>;

export function sourceHash(source: string) {
	return createHash('sha256').update(normalizePublicationSource(source)).digest('hex');
}

export function isArticlePath(path: string) {
	return path.startsWith(POST_ROOT) && path.endsWith('.md') && Buffer.byteLength(path) <= 1024
		&& path.split('/').every(part => !!part && !part.startsWith('.') && !/[\\:%\u0000-\u001f\u007f]/u.test(part));
}

export function readArticle(source: string): { documentId: string; public: boolean; body: string } | null {
	if (Buffer.byteLength(source) > MAX_SOURCE_BYTES || source.includes('\0')) return null;
	const normalized = normalizePublicationSource(source);
	const match = FRONTMATTER.exec(normalized);
	if (!match) return null;
	try {
		const yaml = parseDocument(match[1]);
		if (yaml.errors.length || yaml.warnings.length) return null;
		const values: unknown = yaml.toJS({ maxAliasCount: 0 });
		if (!values || typeof values !== 'object' || Array.isArray(values)) return null;
		const { uuid, draft, access } = values as Record<string, unknown>;
		if (typeof uuid !== 'string' || !/^[a-f0-9]{12}$/.test(uuid)) return null;
		return {
			documentId: 'post_WEISER' + uuid,
			public: (draft === undefined || draft === false) && (access === undefined || access === 'public'),
			body: normalized.slice(match[0].length),
		};
	} catch {
		return null;
	}
}

function allowedUrl(url: string, image: boolean) {
	if (/[\u0000-\u001f\u007f]/u.test(url)) return false;
	try {
		const { protocol } = new URL(url, SITE_ORIGIN);
		return protocol === 'https:' || protocol === 'http:' || (!image && (protocol === 'mailto:' || protocol === 'tel:'));
	} catch {
		return false;
	}
}

function allowedHtml(value: string) {
	const html = value.trim();
	if (/^<br\s*\/?>$/i.test(html)) return true;
	const matched = /^<img((?:\s+[a-z]+=(?:"[^"<>]*"|'[^'<>]*'))*)\s*\/?>$/i.exec(html);
	if (!matched) return false;
	const attributes = new Map<string, string>();
	for (const [, name, doubleQuoted, singleQuoted] of matched[1].matchAll(/\s+([a-z]+)=(?:"([^"]*)"|'([^']*)')/gi)) {
		const key = name.toLowerCase();
		if (attributes.has(key) || !['src', 'alt', 'title', 'width', 'height', 'loading', 'decoding'].includes(key)) return false;
		attributes.set(key, doubleQuoted ?? singleQuoted);
	}
	const src = attributes.get('src');
	// Require a literal HTTP(S) or root-relative image URL. Entity-encoded schemes must not reach HTML.
	return Boolean(src && /^(?:https?:\/\/|\/(?!\/))/i.test(src) && allowedUrl(src, true));
}

function safeBody(body: string) {
	const nodes: RootContent[] = [...fromMarkdown(body).children];
	while (nodes.length) {
		const node = nodes.pop()!;
		if (node.type === 'html' && !allowedHtml(node.value)) return false;
		if ((node.type === 'link' || node.type === 'image' || node.type === 'definition') &&
			!allowedUrl(node.url, node.type !== 'link')) return false;
		if ('children' in node) nodes.push(...node.children);
	}
	return true;
}

export function validateSnapshot(snapshot: Snapshot): AuthorEntry {
	const article = readArticle(snapshot.source);
	if (!POST_ID.test(snapshot.document_id) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 1
		|| !isArticlePath(snapshot.source_path) || !article?.public || article.documentId !== snapshot.document_id
		|| (snapshot.base_hash !== null && !SOURCE_HASH.test(snapshot.base_hash))
		|| snapshot.source_hash !== sourceHash(snapshot.source)) throw new PublicationError('INVALID_SNAPSHOT');
	if (!safeBody(article.body)) throw new PublicationError('UNSAFE_MARKDOWN');
	// Use the same public attribution fallback as the Console download.
	const attribution = { name: snapshot.author_name, username: snapshot.author_username };
	const byUsername = { name: snapshot.author_username, username: snapshot.author_username };
	const author = isPublishedPostAuthor(attribution) ? attribution
		: isPublishedPostAuthor(byUsername) ? byUsername : { name: 'Weiser', username: null };
	return { sha256: snapshot.source_hash, revision: snapshot.revision, author };
}

export function parseAuthors(source: string): AuthorManifest {
	try {
		const authors: unknown = JSON.parse(source);
		if (!authors || typeof authors !== 'object' || Array.isArray(authors)) throw new Error();
		for (const [id, value] of Object.entries(authors)) {
			if (!/^WEISER[a-f0-9]{12}$/.test(id) || !value || typeof value.sha256 !== 'string' || !SOURCE_HASH.test(value.sha256)
				|| !Number.isSafeInteger(value.revision) || value.revision < 1 || !isPublishedPostAuthor(value.author)) throw new Error();
		}
		return authors as AuthorManifest;
	} catch {
		throw new PublicationError('INVALID_AUTHOR_MANIFEST');
	}
}

export function withAuthor(authors: AuthorManifest, id: string, author: AuthorEntry) {
	return JSON.stringify(Object.fromEntries(Object.entries({ ...authors, [id]: author }).sort(([left], [right]) => left.localeCompare(right))), null, 2) + '\n';
}
