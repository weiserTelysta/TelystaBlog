type Isolation = { count: number; inert: boolean; ariaHidden: string | null };

const isolation = new WeakMap<HTMLElement, Isolation>();
let scrollLocks = 0;
let savedOverflow = '';

export function acquireModalEnvironment(root: HTMLElement) {
	const body = root.ownerDocument.body;
	if (scrollLocks++ === 0) {
		savedOverflow = body.style.overflow;
		body.style.overflow = 'hidden';
	}
	const siblings = Array.from(body.children).filter(
		(element): element is HTMLElement => element instanceof HTMLElement && element !== root && !element.contains(root),
	);
	for (const element of siblings) {
		const state = isolation.get(element) ?? { count: 0, inert: element.inert, ariaHidden: element.getAttribute('aria-hidden') };
		state.count++;
		isolation.set(element, state);
		element.inert = true;
		element.setAttribute('aria-hidden', 'true');
	}

	let released = false;
	return () => {
		if (released) return;
		released = true;
		for (const element of siblings) {
			const state = isolation.get(element)!;
			if (--state.count > 0) continue;
			isolation.delete(element);
			element.inert = state.inert;
			if (state.ariaHidden === null) element.removeAttribute('aria-hidden');
			else element.setAttribute('aria-hidden', state.ariaHidden);
		}
		if (--scrollLocks === 0) body.style.overflow = savedOverflow;
	};
}

export function bindModalFocus(root: HTMLElement, selector: string, signal: AbortSignal) {
	const doc = root.ownerDocument;
	const focusables = () => Array.from(root.querySelectorAll<HTMLElement>(selector))
		.filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');

	doc.addEventListener('focusin', ({ target }) => {
		if (target instanceof Node && !root.contains(target)) {
			(focusables()[0] ?? root).focus({ preventScroll: true });
		}
	}, { capture: true, signal });
	doc.addEventListener('keydown', (event) => {
		if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
		event.preventDefault();
		event.stopImmediatePropagation();
		const controls = focusables();
		const current = controls.findIndex((control) => control === doc.activeElement);
		const direction = event.shiftKey ? -1 : 1;
		const next = current < 0 ? (event.shiftKey ? controls.length - 1 : 0)
			: (current + direction + controls.length) % controls.length;
		(controls[next] ?? root).focus({ preventScroll: true });
	}, { capture: true, signal });
}
