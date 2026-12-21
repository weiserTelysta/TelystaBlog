const DAY_MS = 86_400_000;
const MIDNIGHT_SAFETY_BUFFER_MS = 50;

export interface FirstStarAgeResult {
	nights: number;
	untilNextMidnightMs: number;
}

/**
 * Compute how many nights have elapsed since `startDate` (YYYY-MM-DD),
 * anchored strictly to Beijing time (+08:00) so visitors across timezones
 * always observe consistent calendar boundaries.
 */
export function computeFirstStarAge(
	startDate: string,
	nowMs = Date.now(),
	inclusive = true,
): FirstStarAgeResult {
	const originMs = Date.parse(`${startDate}T00:00:00+08:00`);
	if (!Number.isFinite(originMs)) {
		return { nights: inclusive ? 1 : 0, untilNextMidnightMs: DAY_MS };
	}
	const elapsed = Math.max(0, nowMs - originMs);
	const baseDays = Math.floor(elapsed / DAY_MS);
	const nights = inclusive ? baseDays + 1 : baseDays;
	const remainder = elapsed % DAY_MS;
	const untilNextMidnightMs = DAY_MS - remainder + MIDNIGHT_SAFETY_BUFFER_MS;
	return { nights, untilNextMidnightMs };
}

const mountedRoots = new WeakSet<Document | HTMLElement>();

export function mountFirstStarAge(root: Document | HTMLElement = document) {
	if (mountedRoots.has(root)) return;
	const elements = Array.from(root.querySelectorAll<HTMLTimeElement>('time[data-first-star-age]'));
	if (elements.length === 0) return;
	mountedRoots.add(root);

	let timerId: number | undefined;
	const lifecycle = new AbortController();
	const options = { signal: lifecycle.signal };

	function refresh() {
		window.clearTimeout(timerId);
		let nextDelay = DAY_MS;
		const now = Date.now();
		for (const el of elements) {
			const startDate = el.dataset.startDate;
			if (!startDate) continue;
			const inclusive = el.dataset.inclusive !== 'false';
			const { nights, untilNextMidnightMs } = computeFirstStarAge(startDate, now, inclusive);
			el.textContent = String(nights);
			el.setAttribute('datetime', `P${nights}D`);
			if (untilNextMidnightMs < nextDelay) nextDelay = untilNextMidnightMs;
		}
		timerId = window.setTimeout(refresh, Math.min(nextDelay, DAY_MS + MIDNIGHT_SAFETY_BUFFER_MS));
	}

	document.addEventListener('astro:before-swap', () => {
		window.clearTimeout(timerId);
		lifecycle.abort();
		mountedRoots.delete(root);
	}, {once: true, ...options});
	window.addEventListener('pageshow', refresh, options);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') refresh();
	}, options);
	window.addEventListener('pagehide', (event) => {
		window.clearTimeout(timerId);
		if (!event.persisted) {
			lifecycle.abort();
			mountedRoots.delete(root);
		}
	}, options);

	refresh();
}
