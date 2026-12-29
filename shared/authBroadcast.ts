export type AuthBroadcastKind = 'login' | 'logout' | 'profile';

type AuthBroadcastPayload = {
	kind: AuthBroadcastKind;
	at: number;
	sender: string;
};

const CHANNEL_NAME = 'telysta-auth';
const STORAGE_KEY = 'telysta.account.event';
const TAB_ID = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
	? crypto.randomUUID()
	: Math.random().toString(36).slice(2);

function parseKind(raw: unknown): AuthBroadcastKind {
	if (raw === 'login' || raw === 'logout' || raw === 'profile') return raw;
	if (raw && typeof raw === 'object' && 'kind' in raw) {
		const k = (raw as { kind?: unknown }).kind;
		if (k === 'login' || k === 'logout' || k === 'profile') return k;
	}
	return 'login';
}

function parseAt(raw: unknown): number {
	if (raw && typeof raw === 'object' && 'at' in raw && typeof (raw as { at?: unknown }).at === 'number') {
		return (raw as { at: number }).at;
	}
	if (typeof raw === 'string' && /^\d+$/.test(raw)) return Number(raw);
	return Date.now();
}

export function broadcastAuthEvent(kind: AuthBroadcastKind = 'login'): void {
	const payload: AuthBroadcastPayload = { kind, at: Date.now(), sender: TAB_ID };
	try {
		if (typeof BroadcastChannel !== 'undefined') {
			const channel = new BroadcastChannel(CHANNEL_NAME);
			channel.postMessage(payload);
			channel.close();
		}
	} catch {
		// BroadcastChannel may be unavailable in restricted contexts.
	}
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
	} catch {
		// localStorage may be unavailable in private browsing modes.
	}
}

export function subscribeAuthEvent(
	handler: (kind: AuthBroadcastKind) => void,
	signal?: AbortSignal,
): () => void {
	let lastHandledAt = 0;
	let lastHandledKind: AuthBroadcastKind | null = null;
	const dispatch = (kind: AuthBroadcastKind, at: number) => {
		if (signal?.aborted) return;
		if (at === lastHandledAt && kind === lastHandledKind) return;
		lastHandledAt = at;
		lastHandledKind = kind;
		handler(kind);
	};

	let channel: BroadcastChannel | null = null;
	try {
		if (typeof BroadcastChannel !== 'undefined') {
			channel = new BroadcastChannel(CHANNEL_NAME);
			channel.addEventListener('message', (event) => {
				if (event.data && typeof event.data === 'object' && (event.data as { sender?: unknown }).sender === TAB_ID) return;
				dispatch(parseKind(event.data), parseAt(event.data));
			});
		}
	} catch {
		channel = null;
	}

	const onStorage = (event: StorageEvent) => {
		if (event.key !== STORAGE_KEY) return;
		let parsed: unknown = event.newValue;
		if (typeof event.newValue === 'string') {
			try {
				parsed = JSON.parse(event.newValue);
			} catch {
				// Legacy timestamp string fallback
			}
		}
		dispatch(parseKind(parsed), parseAt(parsed));
	};
	window.addEventListener('storage', onStorage, signal ? { signal } : undefined);

	const cleanup = () => {
		window.removeEventListener('storage', onStorage);
		try {
			channel?.close();
		} catch {
			// Ignore close errors
		}
		channel = null;
	};
	signal?.addEventListener('abort', cleanup, { once: true });
	return cleanup;
}
