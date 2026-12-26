import { LINK_EXCHANGE_RESOURCE } from '../../../shared/contracts/linkExchange';
import { authError } from './auth-copy.js';
import { bind, button, el, word } from './ui.js';

export async function renderLinkExchange(context) {
	const { api, workspace, current, tell } = context;
	const list = el('ul', '', 'records link-exchange-records');
	const pagination = el('nav', '', 'pagination');
	bind(pagination, ['友链申请分页', 'Link exchange pages'], 'aria-label');
	workspace.append(list, pagination);
	const cursors = [null];

	async function showPage(index) {
		const cursor = cursors[index];
		const query = cursor ? '?' + new URLSearchParams({ before: cursor }) : '';
		const { requests, next } = await api(LINK_EXCHANGE_RESOURCE + query);
		if (!current()) return;
		cursors.splice(index + 1);
		if (next) cursors.push(next);
		list.replaceChildren(...requests.map(renderRequest));
		if (!requests.length) list.append(el('li', ['暂无友链申请。', 'No link exchange requests yet.'], 'empty'));
		pagination.replaceChildren();
		if (index === 0 && !next) return;
		const previous = button(['上一页', 'Previous'], () => turnPage(index - 1));
		const following = button(['下一页', 'Next'], () => turnPage(index + 1));
		previous.disabled = index === 0;
		following.disabled = !next;
		pagination.append(previous, following);
	}

	async function turnPage(index) {
		const controls = [...pagination.querySelectorAll('button:not(:disabled)')];
		for (const control of controls) control.disabled = true;
		try {
			await showPage(index);
			if (current()) pagination.querySelector('button:not(:disabled)')?.focus();
		} catch (error) {
			for (const control of controls) control.disabled = false;
			tell(authError(error), 'error');
		}
	}

	function renderRequest(record) {
		const row = el('li');
		const content = el('div');
		const title = externalLink(record.siteName, record.siteUrl, 'record-title');
		const address = el('p', record.siteUrl, 'record-meta');
		const description = el('p', record.description, 'comment-review-body');
		const meta = el('p', '', 'record-meta');
		const actions = el('div', '', 'record-actions');
		let handledAt = record.handledAt;
		const statusLabel = () => [
			word(handledAt ? ['已处理', 'Handled'] : ['待处理', 'Pending']),
			new Date(record.createdAt).toLocaleString(word(['zh-CN', 'en']), { dateStyle: 'medium', timeStyle: 'short' }),
		].join(' · ');
		const toggleLabel = () => word(handledAt ? ['恢复待处理', 'Mark pending'] : ['标记已处理', 'Mark handled']);
		bind(meta, statusLabel);
		const toggle = button(toggleLabel, async () => {
			toggle.disabled = true;
			try {
				const result = await api(`${LINK_EXCHANGE_RESOURCE}/${record.id}`, {
					method: 'PATCH', body: JSON.stringify({ handled: !handledAt }),
				});
				if (!current()) return;
				handledAt = result.handledAt;
				bind(meta, statusLabel);
				bind(toggle, toggleLabel);
			} catch (error) {
				tell(authError(error), 'error');
			} finally {
				if (current()) { toggle.disabled = false; toggle.focus({ preventScroll: true }); }
			}
		});
		content.append(title, address, meta, description);
		if (record.avatarUrl) content.append(externalLink(['查看头像链接', 'Open avatar link'], record.avatarUrl, 'record-meta'));
		if (record.email) {
			const contact = el('a', record.email);
			contact.href = 'mailto:' + encodeURIComponent(record.email).replace('%40', '@');
			const contactLine = el('p', '', 'record-meta');
			contactLine.append(contact);
			content.append(contactLine);
		}
		actions.append(toggle);
		row.append(content, actions);
		return row;
	}

	await showPage(0);
}

function externalLink(label, url, className) {
	const link = el('a', label, className);
	link.href = url;
	link.target = '_blank';
	link.rel = 'noopener noreferrer';
	return link;
}
