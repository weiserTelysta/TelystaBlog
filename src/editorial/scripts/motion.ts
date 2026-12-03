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
	reveals.set(element, element.animate(
		[{ opacity: 0.72, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'none' }],
		timing(element, '--dur-crossfade'),
	));
}

export function observeReveals() {
	if (!motionAllowed() || !('IntersectionObserver' in window)) return;
	const observer = new IntersectionObserver((entries) => {
		for (const { target, isIntersecting } of entries) {
			if (!isIntersecting || !(target instanceof HTMLElement)) continue;
			observer.unobserve(target);
			reveal(target, 5);
		}
	}, { threshold: 0.08 });
	document.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
}

export function bindDrawer(dialog: HTMLDialogElement | null, closeButton: Element | null | undefined) {
	let motion: Animation | undefined;

	function close() {
		if (!dialog?.open || dialog.hasAttribute('data-closing')) return;
		if (!motionAllowed() || typeof dialog.animate !== 'function') {
			dialog.close();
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
		motion.onfinish = () => dialog.close();
	}

	closeButton?.addEventListener('click', close);
	dialog?.addEventListener('click', (event) => {
		if (event.target === dialog) close();
	});
	dialog?.addEventListener('cancel', (event) => {
		event.preventDefault();
		close();
	});
	dialog?.addEventListener('close', () => {
		motion?.cancel();
		dialog.removeAttribute('data-closing');
	});

	return {
		open() {
			if (!dialog || dialog.open) return;
			dialog.showModal();
			if (!motionAllowed() || typeof dialog.animate !== 'function') return;
			const distance = dialog.dataset.motionDrawer === 'start' ? '-22px' : '22px';
			motion = dialog.animate(
				[{ opacity: 0.35, transform: `translateX(${distance})` }, { opacity: 1, transform: 'none' }],
				timing(dialog, '--dur-crossfade'),
			);
		},
		close,
	};
}
