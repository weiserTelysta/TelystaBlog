export interface SectionFilterConfig {
	paramName: string;
	defaultValue?: string;
	buttons: HTMLButtonElement[];
	getButtonValue: (button: HTMLButtonElement) => string;
	searchInput?: HTMLInputElement | null;
	resetButtons?: Array<HTMLButtonElement | null | undefined>;
	onChange: (state: { value: string; query: string; source: 'init' | 'filter' | 'search' | 'popstate' | 'reset' }) => void;
}

export interface SectionFilterController {
	getState: () => { value: string; query: string };
	setValue: (value: string, mode?: 'push' | 'replace' | 'none') => void;
	reset: (focusSearch?: boolean) => void;
	destroy: () => void;
}

export function createSectionFilter(config: SectionFilterConfig): SectionFilterController {
	const defaultValue = config.defaultValue ?? 'all';
	const validValues = new Set(config.buttons.map(config.getButtonValue));
	validValues.add(defaultValue);

	let activeValue = defaultValue;
	const lifecycle = new AbortController();
	const options = { signal: lifecycle.signal };

	function readQuery() {
		return config.searchInput?.value.trim() ?? '';
	}

	function syncButtons() {
		for (const btn of config.buttons) {
			btn.setAttribute('aria-pressed', String(config.getButtonValue(btn) === activeValue));
		}
	}

	function syncUrl(mode: 'push' | 'replace') {
		const url = new URL(window.location.href);
		if (activeValue === defaultValue) url.searchParams.delete(config.paramName);
		else url.searchParams.set(config.paramName, activeValue);

		if (config.searchInput) {
			const q = readQuery();
			if (q) url.searchParams.set('q', q);
			else url.searchParams.delete('q');
		}
		if (url.href !== window.location.href) {
			window.history[mode === 'push' ? 'pushState' : 'replaceState'](window.history.state, '', url);
		}
	}

	function emit(source: 'init' | 'filter' | 'search' | 'popstate' | 'reset') {
		syncButtons();
		config.onChange({ value: activeValue, query: readQuery(), source });
	}

	function restoreFromUrl(source: 'init' | 'popstate') {
		const params = new URLSearchParams(window.location.search);
		const urlVal = params.get(config.paramName);
		activeValue = urlVal && validValues.has(urlVal) ? urlVal : defaultValue;
		if (config.searchInput) {
			config.searchInput.value = params.get('q') ?? '';
		}
		emit(source);
	}

	function setValue(next: string, mode: 'push' | 'replace' | 'none' = 'push') {
		const resolved = validValues.has(next) ? next : defaultValue;
		activeValue = resolved;
		if (mode !== 'none') syncUrl(mode);
		emit('filter');
	}

	function reset(focusSearch = false) {
		activeValue = defaultValue;
		if (config.searchInput) config.searchInput.value = '';
		syncUrl('push');
		emit('reset');
		if (focusSearch) config.searchInput?.focus({ preventScroll: true });
	}

	for (const btn of config.buttons) {
		btn.addEventListener('click', () => {
			const val = config.getButtonValue(btn);
			if (val === activeValue) {
				if (activeValue !== defaultValue) setValue(defaultValue, 'push');
				return;
			}
			setValue(val, 'push');
		}, options);
	}

	config.searchInput?.addEventListener('input', () => {
		syncUrl('replace');
		emit('search');
	}, options);

	for (const resetBtn of config.resetButtons ?? []) {
		resetBtn?.addEventListener('click', () => reset(Boolean(config.searchInput)), options);
	}

	window.addEventListener('popstate', () => restoreFromUrl('popstate'), options);
	window.addEventListener('pagehide', (event) => {
		if (!event.persisted) lifecycle.abort();
	}, options);

	restoreFromUrl('init');

	return {
		getState: () => ({ value: activeValue, query: readQuery() }),
		setValue,
		reset,
		destroy: () => lifecycle.abort(),
	};
}
