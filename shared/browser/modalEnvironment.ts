type OriginalIsolation = { inert: boolean; ariaHidden: string | null };
type ModalEnvironment = {
	owners: HTMLElement[];
	isolated: Map<HTMLElement, OriginalIsolation>;
	overflow: string;
	hadScrollLock: boolean;
	compensation: string;
};

const environments = new WeakMap<Document, ModalEnvironment>();

export function ownsModalEnvironment(root: HTMLElement) {
	return environments.get(root.ownerDocument)?.owners.at(-1) === root;
}

function updateIsolation(body: HTMLElement, environment: ModalEnvironment) {
	for (const [element, original] of environment.isolated) {
		element.inert = original.inert;
		if (original.ariaHidden === null) element.removeAttribute('aria-hidden');
		else element.setAttribute('aria-hidden', original.ariaHidden);
	}
	environment.isolated.clear();
	const top = environment.owners.at(-1);
	if (!top) {
		body.style.overflow = environment.overflow;
		const docEl = body.ownerDocument.documentElement;
		if (!environment.hadScrollLock) {
			docEl.classList.remove('is-modal-scroll-locked');
			if (environment.compensation) docEl.style.setProperty('--scrollbar-compensation', environment.compensation);
			else docEl.style.removeProperty('--scrollbar-compensation');
		}
		environments.delete(body.ownerDocument);
		return;
	}
	for (const element of Array.from(body.children)) {
		if (!(element instanceof body.ownerDocument.defaultView!.HTMLElement) || element.contains(top)) continue;
		environment.isolated.set(element, { inert: element.inert, ariaHidden: element.getAttribute('aria-hidden') });
		element.inert = true;
		element.setAttribute('aria-hidden', 'true');
	}
}

export function acquireModalEnvironment(root: HTMLElement) {
	const { ownerDocument: doc } = root;
	const { body, documentElement: docEl } = doc;
	const existing = environments.get(doc);
	const environment: ModalEnvironment = existing ?? {
		owners: [],
		isolated: new Map<HTMLElement, OriginalIsolation>(),
		overflow: body.style.overflow,
		hadScrollLock: docEl.classList.contains('is-page-scroll-locked') || docEl.classList.contains('is-modal-scroll-locked'),
		compensation: docEl.style.getPropertyValue('--scrollbar-compensation'),
	};
	environments.set(doc, environment);
	if (!existing) {
		const beforeWidth = docEl.clientWidth;
		if (!environment.hadScrollLock) docEl.classList.add('is-modal-scroll-locked');
		body.style.overflow = 'hidden';
		if (!environment.hadScrollLock) {
			const delta = Math.max(0, docEl.clientWidth - beforeWidth);
			if (delta > 0) docEl.style.setProperty('--scrollbar-compensation', `${delta}px`);
		}
	} else {
		body.style.overflow = 'hidden';
	}
	environment.owners.push(root);
	updateIsolation(body, environment);

	let released = false;
	return () => {
		if (released) return;
		released = true;
		const index = environment.owners.lastIndexOf(root);
		const wasTop = index === environment.owners.length - 1;
		environment.owners.splice(index, 1);
		if (wasTop) updateIsolation(body, environment);
	};
}

export function bindModalFocus(root: HTMLElement, selector: string, signal: AbortSignal) {
	const doc = root.ownerDocument;
	const win = doc.defaultView;
	if (!win) return;
	const focusables = () => Array.from(root.querySelectorAll<HTMLElement>(selector))
		.filter((el) => el.getClientRects().length > 0 && win.getComputedStyle(el).visibility !== 'hidden');

	doc.addEventListener('focusin', ({ target }) => {
		if (ownsModalEnvironment(root) && target instanceof win.Node && !root.contains(target)) {
			(focusables()[0] ?? root).focus({ preventScroll: true });
		}
	}, { capture: true, signal });
	doc.addEventListener('keydown', (event) => {
		if (!ownsModalEnvironment(root) || event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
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
