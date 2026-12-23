export function motionAllowed() {
	const { static: staticMode, naked } = document.documentElement.dataset;
	return staticMode !== '1' && naked !== '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function timing(element: HTMLElement, token: string) {
	const style = getComputedStyle(element);
	const time = style.getPropertyValue(token).trim();
	const value = Number.parseFloat(time) || 0;
	return {
		duration: time.endsWith('s') && !time.endsWith('ms') ? value * 1000 : value,
		easing: style.getPropertyValue('--ease-editorial').trim(),
	};
}

const reveals = new WeakMap<HTMLElement, Animation>();

export function reveal(element: HTMLElement | null, distance = 0) {
	if (!element || !motionAllowed() || typeof element.animate !== 'function') return;
	reveals.get(element)?.cancel();
	const animation = element.animate(
		[{ opacity: 0.84, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'none' }],
		timing(element, '--dur-crossfade'),
	);
	reveals.set(element, animation);
	animation.onfinish = () => {
		if (reveals.get(element) === animation) reveals.delete(element);
	};
}

const revealObservers = new WeakSet<Document>();

export function observeReveals() {
	if (revealObservers.has(document) || !motionAllowed() || !('IntersectionObserver' in window)) return;
	const fold = window.innerHeight * 0.96;
	const belowFold: HTMLElement[] = [];
	document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((element) => {
		// Never replay reveal animations on elements already visible after page load or transition.
		if (element.getBoundingClientRect().top > fold) belowFold.push(element);
	});
	if (belowFold.length === 0) return;
	revealObservers.add(document);
	const observer = new IntersectionObserver((entries) => {
		for (const { target, isIntersecting } of entries) {
			if (!isIntersecting || !(target instanceof HTMLElement)) continue;
			observer.unobserve(target);
			reveal(target, 6);
		}
	}, { threshold: 0.08 });
	belowFold.forEach((element) => observer.observe(element));
	document.addEventListener('astro:before-swap', () => {
		observer.disconnect();
		revealObservers.delete(document);
	}, { once: true });
}

export function bindDrawer(dialog: HTMLDialogElement | null, closeButton: Element | null | undefined, signal?: AbortSignal) {
	let motion: Animation | undefined;

	function cancelMotion() {
		motion?.cancel();
		motion = undefined;
		dialog?.removeAttribute('data-closing');
	}

	function dismiss() {
		cancelMotion();
		if (dialog?.open) dialog.close();
	}

	function close() {
		if (!dialog?.open || dialog.hasAttribute('data-closing')) return;
		if (!motionAllowed() || typeof dialog.animate !== 'function') {
			dismiss();
			return;
		}
		const { opacity, transform } = getComputedStyle(dialog);
		motion?.cancel();
		const distance = dialog.dataset.motionDrawer === 'start' ? '-16px' : '16px';
		dialog.setAttribute('data-closing', '');
		motion = dialog.animate(
			[{ opacity, transform }, { opacity: 0, transform: `translateX(${distance})` }],
			{ ...timing(dialog, '--dur-micro'), fill: 'forwards' },
		);
		motion.onfinish = dismiss;
	}

	closeButton?.addEventListener('click', close, { signal });
	dialog?.addEventListener('click', (event) => {
		if (event.target === dialog) close();
	}, { signal });
	dialog?.addEventListener('cancel', (event) => {
		event.preventDefault();
		close();
	}, { signal });
	dialog?.addEventListener('close', () => {
		if (!dialog.open) cancelMotion();
	}, { signal });

	return {
		open() {
			if (!dialog || dialog.open) return;
			cancelMotion();
			dialog.showModal();
			if (!motionAllowed() || typeof dialog.animate !== 'function') return;
			const distance = dialog.dataset.motionDrawer === 'start' ? '-22px' : '22px';
			motion = dialog.animate(
				[{ opacity: 0.35, transform: `translateX(${distance})` }, { opacity: 1, transform: 'none' }],
				timing(dialog, '--dur-crossfade'),
			);
		},
		close,
		dismiss,
	};
}
