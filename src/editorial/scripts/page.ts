// Bundled scripts execute once. Scope each mount (and global listeners) to one body.
export function onPage(selector: string, mount: (signal: AbortSignal) => void | (() => void)) {
	let mounted: HTMLElement | undefined;
	function run() {
		if (mounted === document.body || !document.querySelector(selector)) return;
		mounted = document.body;
		const controller = new AbortController();
		const dispose = mount(controller.signal);
		document.addEventListener('astro:before-swap', () => {
			controller.abort();
			dispose?.();
			mounted = undefined;
		}, { once: true });
	}
	document.addEventListener('astro:page-load', run);
	run();
}
