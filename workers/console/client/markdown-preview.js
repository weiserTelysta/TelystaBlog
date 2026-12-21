import createDOMPurify from 'dompurify';
import { marked } from 'marked';
import { button, el } from './ui.js';

const purifier = createDOMPurify(window);
purifier.addHook('uponSanitizeAttribute', (node, attribute) => {
	if (node.nodeName === 'IMG' && attribute.attrName === 'src') {
		try {
			const image = /^\/blog_imgs\/(WEISER[a-f0-9]{12})\/([a-f0-9]{64}\.(?:jpg|png|webp))$/.exec(attribute.attrValue);
			if (image) {
				attribute.attrValue = './api/documents/post_' + image[1] + '/images/' + image[2];
				return;
			}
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

export function mountMarkdownPreview(input, container) {
	const label = ['预览正文', 'Preview content'];
	const dialog = el('dialog', '', 'console-confirm markdown-preview-dialog');
	const heading = el('h2', label);
	const close = button(['关闭', 'Close'], () => dialog.close(), 'quiet-button');
	const header = el('div', '', 'markdown-preview-header');
	const content = el('div', '', 'content-preview');
	const trigger = button(label, () => {
		if (input.value.trim()) render(input.value, content);
		else content.replaceChildren(el('p', ['正文为空。', 'The content is empty.'], 'empty'));
		dialog.showModal();
		close.focus({ preventScroll: true });
		content.scrollTop = 0;
	});
	heading.id = 'editor-preview-heading';
	dialog.id = 'editor-markdown-preview';
	dialog.setAttribute('aria-labelledby', heading.id);
	content.setAttribute('role', 'region');
	content.setAttribute('aria-labelledby', heading.id);
	content.tabIndex = 0;
	trigger.setAttribute('aria-haspopup', 'dialog');
	trigger.setAttribute('aria-controls', dialog.id);
	dialog.addEventListener('close', () => {
		if (trigger.isConnected) trigger.focus({ preventScroll: true });
	});
	header.append(heading, close);
	dialog.append(header, content);
	container.append(dialog);
	return trigger;
}
