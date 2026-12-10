type SiteSession = {
	user: { id: string; role: string } | null;
	restricted: boolean;
	refreshAvailable?: boolean;
};

const endpoint = '/console/api/auth/';
const options = { credentials: 'same-origin', cache: 'no-store' } as const;
const overlapDelay = 250;
let pending: Promise<SiteSession> | undefined;

async function readSession(): Promise<SiteSession> {
	const response = await fetch(endpoint + 'session', options);
	if (!response.ok) throw new Error('Unable to check the current session.');
	return response.json();
}

async function resumeSession(): Promise<SiteSession> {
	const initial = await readSession();
	if (!initial.refreshAvailable) return initial;

	const response = await fetch(endpoint + 'refresh', { ...options, method: 'POST' });
	if (response.ok) return response.json();
	if (response.status === 401) return { user: null, restricted: false };

	if (response.status === 409) {
		// A tab without Web Locks may already be applying the new cookies.
		await new Promise(resolve => setTimeout(resolve, overlapDelay));
		const current = await readSession();
		if (!current.user && current.refreshAvailable) throw new Error('Session renewal is already in progress.');
		return current;
	}
	throw new Error('Unable to refresh the current session.');
}

/** Share one renewal per origin where Web Locks exist and one per tab otherwise. */
export function ensureSiteSession(): Promise<SiteSession> {
	pending ??= (navigator.locks
		? navigator.locks.request('telysta-session-refresh', resumeSession)
		: resumeSession()).finally(() => { pending = undefined; });
	return pending;
}
