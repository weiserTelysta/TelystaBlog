import { PATTERNS, SECTION_PATTERN_MAP, type SectionId } from '../data/directions';

const patternById = new Map<string, (typeof PATTERNS)[number]>(PATTERNS.map((pattern) => [pattern.id, pattern]));

export function mountEditorialBackground(root: HTMLElement, signal?: AbortSignal) {
	const layers = Array.from(document.querySelectorAll<HTMLElement>('[data-pat-layer]'));
	if (layers.length !== 2) return;
	let active = layers[0];
	let current: string | undefined;
	let pendingFrame = 0;

	function render(immediate = false) {
		const mode = root.dataset.pattern || 'auto';
		const key = mode === 'auto' ? SECTION_PATTERN_MAP[root.dataset.section as SectionId] || 'rococo-filigree' : mode;
		if (current === key) return;
		current = key;
		root.dataset.activePattern = key;
		cancelAnimationFrame(pendingFrame);

		const pattern = patternById.get(key);
		if (!pattern) {
			for (const layer of layers) layer.dataset.active = '0';
			root.style.setProperty('--current-pattern-url', 'none');
			return;
		}

		const url = "url('" + pattern.file + "')";
		const size = pattern.tilePx + 'px';
		const incoming = immediate ? layers[0] : layers.find((layer) => layer !== active)!;
		root.style.setProperty('--current-pattern-url', url);
		root.style.setProperty('--current-pattern-size', size);
		incoming.style.setProperty('--layer-url', url);
		incoming.style.setProperty('--layer-size', size);

		function showLayer() {
			for (const layer of layers) layer.dataset.active = layer === incoming ? '1' : '0';
			active = incoming;
		}

		if (immediate) showLayer();
		else pendingFrame = requestAnimationFrame(showLayer);
	}

	render(true);
	const observer = new MutationObserver(() => render());
	signal?.addEventListener('abort', () => { observer.disconnect(); cancelAnimationFrame(pendingFrame); });
	observer.observe(root, { attributeFilter: ['data-pattern', 'data-section'] });
}
