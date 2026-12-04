import createDOMPurify from 'dompurify';
import { marked } from 'marked';

const purifier = createDOMPurify(window);
purifier.addHook('uponSanitizeAttribute', (node, attribute) => {
	if (node.nodeName === 'IMG' && attribute.attrName === 'src') {
		try {
			const url = new URL(attribute.attrValue, location.origin);
			if (
				!['https:', 'data:'].includes(url.protocol) ||
				(url.protocol === 'https:' &&
					![
						location.hostname,
						'assets.telysta.com',
						'library-files.telysta.com'
					].includes(url.hostname)) ||
				(url.protocol === 'data:' &&
					!/^data:image\/(png|jpeg|webp|gif);/i.test(attribute.attrValue))
			)
				attribute.keepAttr = false;
		} catch {
			attribute.keepAttr = false;
		}
	}
});

function render(source, target) {
	target.innerHTML = purifier.sanitize(
		marked.parse(source, { async: false }),
		{
			FORBID_TAGS: [
				'style',
				'script',
				'iframe',
				'object',
				'embed',
				'form',
				'input',
				'button',
				'select',
				'textarea',
				'base',
				'meta',
				'link'
			],
			FORBID_ATTR: ['style', 'id', 'name', 'srcset', 'class'],
			ALLOW_DATA_ATTR: false,
			ALLOW_ARIA_ATTR: false
		}
	);
	for (const a of target.querySelectorAll('a')) {
		a.target = '_blank';
		a.rel = 'noopener noreferrer';
	}
}

export function mountMarkdownPreview(input, target, trigger) {
	let frame = 0;
	target.id = 'editor-markdown-preview';
	trigger.setAttribute('aria-controls', target.id);
	trigger.setAttribute('aria-expanded', 'false');
	trigger.addEventListener('click', () => {
		target.hidden = !target.hidden;
		trigger.setAttribute('aria-expanded', String(!target.hidden));
		cancelAnimationFrame(frame);
		if (!target.hidden) render(input.value, target);
	});
	input.addEventListener('input', () => {
		if (target.hidden) return;
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => {
			if (target.isConnected && !target.hidden) render(input.value, target);
		});
	});
}
