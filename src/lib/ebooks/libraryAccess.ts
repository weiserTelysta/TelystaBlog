import { LIBRARY_FILE_ORIGIN } from '../../config/library';
import type { Ebook } from './ebooks';
import { subscribeAuthEvent } from '../../../shared/authBroadcast';
import { ensureSiteSession } from '../../../shared/sessionClient';

export type LibraryBook = Pick<Ebook, 'id' | 'title' | 'authors' | 'authorStatus' | 'clcCode' | 'clcName' | 'categoryOnly' | 'access' | 'cover' | 'files' | 'href'> & Partial<Pick<Ebook, 'translator' | 'publisher' | 'publicationYear' | 'description' | 'notes'>>;
let unlocked = false;
let libraryAuthorized = false;
let signedIn = false;
let checked = false;
let lastVerifiedAt = 0;
let lastRenew = false;
let initialized = false;
let statusPromise: Promise<boolean> | undefined;
let catalogPromise: Promise<LibraryBook[]> | undefined;
export function isLibraryUnlocked() { return unlocked; }
export function canReadLibraryBooks() { return libraryAuthorized || unlocked; }
export function isLibrarySignedIn() { return signedIn; }
export function isLibrarySessionFresh(maxAgeMs = 10 * 60_000) {
	return canReadLibraryBooks() && !lastRenew && lastVerifiedAt > 0 && (Date.now() - lastVerifiedAt) < maxAgeMs;
}
export function getLibraryAccessState() {
	return { authenticated: unlocked, library: libraryAuthorized || unlocked, signedIn, checked };
}
function applyAccessState(nextUnlocked: boolean, nextLibrary: boolean, nextSignedIn: boolean) {
	const resolvedLibrary = nextLibrary || nextUnlocked;
	const changed = unlocked !== nextUnlocked || libraryAuthorized !== resolvedLibrary || signedIn !== nextSignedIn;
	if (unlocked !== nextUnlocked) catalogPromise = undefined;
	unlocked = nextUnlocked;
	libraryAuthorized = resolvedLibrary;
	signedIn = nextSignedIn;
	checked = true;
	if (changed) {
		window.dispatchEvent(new CustomEvent('library-access-change', {
			detail: { authenticated: unlocked, library: libraryAuthorized, signedIn },
		}));
	}
	try { localStorage.setItem('telysta.library.state', unlocked ? 'unlocked' : 'locked'); } catch { /* State hint only, never a credential. */ }
}
type LibraryStatus = { authenticated: boolean; library?: boolean; signedIn?: boolean; renew?: boolean };
async function readLibraryStatus(): Promise<LibraryStatus> {
	const response = await fetch(`${LIBRARY_FILE_ORIGIN}/api/session`, { credentials: 'include', cache: 'no-store' });
	if (!response.ok) throw new Error('无法读取书室授权。');
	return response.json();
}

async function reconcileLibrarySession(): Promise<LibraryStatus> {
	const initial = await readLibraryStatus();
	if ((initial.authenticated || initial.library || initial.signedIn) && !initial.renew) return initial;
	try {
		if ((await ensureSiteSession()).user) return await readLibraryStatus();
	} catch {
		// Preserve the gateway's authorization while its current token remains valid.
	}
	return initial;
}

export function checkLibrarySession(refresh = false) {
	if (statusPromise && !refresh) return statusPromise;
	const request: Promise<boolean> = reconcileLibrarySession()
		.catch((): LibraryStatus => ({ authenticated: false, library: false, signedIn: false }))
		.then(value => {
			if (statusPromise !== request) return statusPromise ?? unlocked;
			lastRenew = value.renew === true;
			lastVerifiedAt = (value.authenticated === true || value.library === true) ? Date.now() : 0;
			applyAccessState(value.authenticated === true, value.library === true, value.signedIn === true);
			return unlocked;
		})
		.finally(() => { if (statusPromise === request) statusPromise = undefined; });
	statusPromise = request;
	return request;
}
export function getLibraryCatalog() {
	if (catalogPromise) return catalogPromise;
	const request = fetch(unlocked ? `${LIBRARY_FILE_ORIGIN}/api/catalog` : '/ebooks/search-index.json', { credentials: unlocked ? 'include' : 'same-origin', cache: unlocked ? 'no-store' : 'default' }).then(async response => {
		if (!response.ok) throw new Error('书目暂时无法加载。');
		return await response.json() as LibraryBook[];
	}).catch(error => {
		if (catalogPromise === request) catalogPromise = undefined;
		throw error;
	});
	catalogPromise = request;
	return request;
}
export function initLibraryAccess() {
	if (initialized) return;
	initialized = true;
	subscribeAuthEvent(() => { void checkLibrarySession(true); });
	window.setInterval(() => { if ((unlocked || signedIn) && !document.hidden) void checkLibrarySession(); }, 30_000);
	window.addEventListener('pageshow', event => { if (event.persisted) void checkLibrarySession(); });
	document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkLibrarySession(); });
}
