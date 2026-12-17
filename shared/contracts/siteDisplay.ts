/** Single source for the static shell, publication snapshots and owner controls. */
export const SITE_SECTIONS = [
	{ id: 'prologue', label: 'Prologue', name: '序章', shortCode: 'Pr', href: '/prologue/' },
	{ id: 'essays', label: 'Essays', name: '手记', shortCode: 'Es', href: '/essays/' },
	{ id: 'gallery', label: 'Gallery', name: '画廊', shortCode: 'Ga', href: '/gallery/' },
	{ id: 'library', label: 'Library', name: '书室', shortCode: 'Li', href: '/library/' },
	{ id: 'resources', label: 'Resources', name: '资源', shortCode: 'Re', href: '/resources/' },
	{ id: 'links', label: 'Links', name: '友链', shortCode: 'Ln', href: '/links/' },
] as const;

export type SectionKey = (typeof SITE_SECTIONS)[number]['id'];
export type Announcement = { title: string; href: string; date: string };
export type SiteDisplay = {
	labels?: Partial<Record<SectionKey, string>>;
	sections: SectionKey[];
	announcements: Announcement[];
	autoFill: boolean;
};
export const MAX_MESSAGES = 5;
export const defaultDisplay: SiteDisplay = {
	sections: SITE_SECTIONS.map(({ id }) => id),
	announcements: [],
	autoFill: true,
};

export function shortDate(date: string) {
	const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
	return `${months[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
}

// Only local content destinations. Exclude private paths, schemes and encoded separators.
export function validDestination(value: string) {
	if (value.length > 320 || /[\s\\\u0000-\u001f\u007f]|%(?:2f|5c|2e|25)|\.\./i.test(value)) return false;
	if (
		!/^\/(?:(?:prologue|essays|series|gallery|library|resources|links|about|blog|ebooks)\/[^?#]*)?(?:[?#].*)?$/.test(value)
	)
		return false;
	try {
		const url = new URL(value, 'https://telysta.com');
		return url.origin === 'https://telysta.com' && !url.pathname.startsWith('/library/invited/');
	} catch {
		return false;
	}
}

function parseAnnouncement(raw: unknown): Announcement | null {
	if (!raw || typeof raw !== 'object') return null;
	const { title, href, date } = raw as Record<string, unknown>;
	if (typeof title !== 'string' || !title.trim() || title.length > 72 || /[\u0000-\u001f\u007f]/.test(title))
		return null;
	if (typeof href !== 'string' || !validDestination(href)) return null;
	if (
		typeof date !== 'string' ||
		!/^\d{4}-\d\d-\d\d$/.test(date) ||
		!Number.isFinite(Date.parse(date)) ||
		new Date(date).toISOString().slice(0, 10) !== date
	)
		return null;
	return { title: title.trim(), href, date };
}

/** Reconstruct only the public fields. Invalid or newer schemas fall back as a unit. */
export function parseDisplay(raw: unknown): SiteDisplay | null {
	if (!raw || typeof raw !== 'object') return null;
	const { sections, announcements, autoFill } = raw as Record<string, unknown>;
	if (
		!Array.isArray(sections) ||
		sections[0] !== 'prologue' ||
		sections.length > SITE_SECTIONS.length ||
		new Set(sections).size !== sections.length ||
		sections.some((id) => !SITE_SECTIONS.some((item) => item.id === id))
	)
		return null;
	if (typeof autoFill !== 'boolean' || !Array.isArray(announcements) || announcements.length > MAX_MESSAGES)
		return null;
	const items = announcements.map(parseAnnouncement);
	if (!items.every((item): item is Announcement => item !== null)) return null;
	const labels = (raw as Record<string, unknown>).labels;
	if (labels === undefined) return { sections, announcements: items, autoFill };
	if (!labels || typeof labels !== 'object' || Array.isArray(labels)) return null;
	const accepted: Partial<Record<SectionKey, string>> = {};
	for (const [id, label] of Object.entries(labels)) {
		if (
			!SITE_SECTIONS.some((item) => item.id === id) ||
			typeof label !== 'string' ||
			!/^[\p{L}\p{N} &·-]{1,14}$/u.test(label) ||
			!label.trim()
		)
			return null;
		accepted[id as SectionKey] = label.trim();
	}
	return { sections, announcements: items, autoFill, labels: accepted };
}

export function remainingUpdates<T extends { href: string }>(display: SiteDisplay, generated: readonly T[]) {
	if (!display.autoFill) return [];
	const selected = new Set(display.announcements.map((item) => item.href));
	return generated.filter((item) => !selected.has(item.href)).slice(0, MAX_MESSAGES - display.announcements.length);
}

export const DISPLAY_PATH = 'data/site-display.json';
export const DISPLAY_ID = 'site_DISPLAY';
export function displaySource(revision: number, display: SiteDisplay) {
	const canonical = parseDisplay(display);
	if (!canonical) throw new Error('Invalid site display');
	return JSON.stringify({ revision, ...canonical }, null, 2) + '\n';
}
