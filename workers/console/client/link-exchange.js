import { LINK_EXCHANGE_RESOURCE } from '../../../shared/contracts/linkExchange';
import { authError } from './auth-copy.js';
import { bind, button, buttonWithIcon, el, field, icon, renderPagination, word } from './ui.js';

const STATUS_BADGE = {
	pending: { label: ['待处理', 'Pending'], cls: 'status-badge status-badge--warn' },
	accepted: { label: ['已通过', 'Accepted'], cls: 'status-badge status-badge--ok' },
	rejected: { label: ['已拒绝', 'Rejected'], cls: 'status-badge status-badge--danger' },
};

function promptRejectNote(siteName) {
	return new Promise((resolve) => {
		const dialog = el('dialog', '', 'console-confirm');
		const heading = el('h2', ['拒绝友链申请', 'Reject link request']);
		heading.id = 'reject-link-heading';
		dialog.setAttribute('aria-labelledby', heading.id);
		const form = el('form');
		const noteInput = el('textarea');
		noteInput.rows = 3;
		noteInput.maxLength = 300;
		bind(noteInput, ['可选填写拒绝原因或内部备注（仅后台可见）…', 'Optional internal note or reason…'], 'placeholder');
		const actions = el('div', '', 'dialog-actions');
		const finish = (value) => {
			if (dialog.open) dialog.close();
			dialog.remove();
			resolve(value);
		};
		const cancel = button(['取消', 'Cancel'], () => finish(null), 'secondary');
		const confirmBtn = button(['确认拒绝', 'Confirm reject'], null, 'danger-button');
		confirmBtn.type = 'submit';
		actions.append(cancel, confirmBtn);
		form.append(
			el('p', [`确定拒绝「${siteName}」的友链申请吗？`, `Reject the link exchange request from "${siteName}"?`], 'field-help'),
			field(['备注（选填）', 'Note (optional)'], noteInput),
			actions,
		);
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			finish(noteInput.value.trim());
		});
		dialog.addEventListener('cancel', (event) => {
			event.preventDefault();
			finish(null);
		});
		dialog.append(heading, form);
		document.body.append(dialog);
		dialog.showModal();
		noteInput.focus();
	});
}

export async function renderLinkExchange(context) {
	const { api, workspace, current, tell } = context;

	const toolbar = el('div', '', 'users-toolbar');
	const barRow = el('div', '', 'users-toolbar__row');
	const filterPills = el('div', '', 'filter-pills');
	bind(filterPills, ['按处理状态筛选', 'Filter by decision'], 'aria-label');
	const summary = el('span', '', 'users-toolbar__count');

	let selectedStatus = 'all';
	let currentPage = 1;
	let pageSize = 10;
	let reqSeq = 0;

	const pillButtons = [];
	for (const [value, label] of [
		['all', ['全部', 'All']],
		['pending', ['待处理', 'Pending']],
		['accepted', ['已通过', 'Accepted']],
		['rejected', ['已拒绝', 'Rejected']],
	]) {
		const pill = button(
			label,
			() => {
				if (selectedStatus === value) return;
				selectedStatus = value;
				for (const { btn, key } of pillButtons) {
					btn.classList.toggle('is-active', key === selectedStatus);
					btn.setAttribute('aria-pressed', String(key === selectedStatus));
				}
				void showPage(1);
			},
			'filter-pill' + (value === 'all' ? ' is-active' : ''),
		);
		pill.setAttribute('aria-pressed', String(value === 'all'));
		pillButtons.push({ btn: pill, key: value });
		filterPills.append(pill);
	}
	barRow.append(filterPills, summary);
	toolbar.append(barRow);

	const host = el('div');
	workspace.append(toolbar, host);

	async function showPage(page = 1) {
		currentPage = page;
		const seq = ++reqSeq;
		const params = new URLSearchParams({
			page: String(page),
			pageSize: String(pageSize),
		});
		if (selectedStatus !== 'all') params.set('status', selectedStatus);
		const data = await api(`${LINK_EXCHANGE_RESOURCE}?${params}`);
		if (!current() || seq !== reqSeq) return;

		const requests = data.requests || [];
		const total = Number(data.total ?? requests.length);
		bind(summary, [`共 ${total} 条申请`, `${total} request(s)`]);

		const list = el('ul', '', 'records link-exchange-records');
		for (const record of requests) list.append(renderRequest(record));
		if (!requests.length) {
			list.append(el('li', ['暂无符合条件的友链申请。', 'No matching link exchange requests.'], 'empty'));
		}

		const pager = renderPagination({
			page: currentPage,
			total,
			pageSize,
			pageSizeOptions: [10, 20, 50],
			ariaLabel: ['友链申请分页', 'Link exchange pagination'],
			onChange: (next) => void showPage(next),
			onPageSizeChange: (nextSize) => {
				pageSize = nextSize;
				void showPage(1);
			},
		});
		host.replaceChildren(...(pager ? [list, pager] : [list]));
	}

	function renderRequest(record) {
		const row = el('li', '', 'link-exchange-card');
		const content = el('div', '', 'link-exchange-card__body');
		const head = el('div', '', 'link-exchange-card__head');
		const title = externalLink(record.siteName, record.siteUrl, 'record-title');

		let decision = record.decision || (record.handledAt ? 'accepted' : 'pending');
		let decisionNote = record.decisionNote || null;

		const badge = el('span', '', 'status-badge');
		const dateEl = el(
			'span',
			new Date(record.createdAt).toLocaleString(word(['zh-CN', 'en']), { dateStyle: 'medium', timeStyle: 'short' }),
			'small muted',
		);
		head.append(title, badge, dateEl);

		const metaRow = el('div', '', 'link-exchange-card__meta-row');
		const urlItem = el('span', '', 'link-exchange-card__meta-item');
		urlItem.append(icon('globe'), externalLink(record.siteUrl, record.siteUrl, ''));
		metaRow.append(urlItem);
		if (record.email) {
			const mailItem = el('span', '', 'link-exchange-card__meta-item');
			const contact = el('a', record.email);
			contact.href = 'mailto:' + encodeURIComponent(record.email).replace('%40', '@');
			mailItem.append(icon('mail'), contact);
			metaRow.append(mailItem);
		} else {
			const noMail = el('span', '', 'link-exchange-card__meta-item');
			noMail.append(icon('mail'), el('span', ['未留邮箱（历史提交）', 'No email (legacy)']));
			metaRow.append(noMail);
		}
		if (record.avatarUrl) {
			const avatarItem = el('span', '', 'link-exchange-card__meta-item');
			avatarItem.append(icon('image'), externalLink(['头像链接', 'Avatar'], record.avatarUrl, ''));
			metaRow.append(avatarItem);
		}

		const description = el('p', record.description, 'comment-review-body');
		const noteBox = el('p', '', 'link-exchange-card__note');
		content.append(head, metaRow, description, noteBox);

		const actions = el('div', '', 'link-exchange-card__actions');

		async function applyDecision(nextDecision, note) {
			const btns = [...actions.querySelectorAll('button')];
			for (const b of btns) b.disabled = true;
			try {
				const result = await api(`${LINK_EXCHANGE_RESOURCE}/${record.id}`, {
					method: 'PATCH',
					body: JSON.stringify({ decision: nextDecision, note }),
				});
				if (!current()) return;
				decision = result.decision;
				decisionNote = result.decisionNote || null;
				tell(
					decision === 'accepted'
						? ['已通过该友链申请。', 'Link request accepted.']
						: decision === 'rejected'
							? ['已拒绝该友链申请。', 'Link request rejected.']
							: ['已恢复为待处理。', 'Link request marked pending.'],
					'success',
				);
				if (selectedStatus !== 'all' && selectedStatus !== decision) {
					await showPage(currentPage);
					return;
				}
				syncCard();
			} catch (error) {
				tell(authError(error), 'error');
				for (const b of btns) b.disabled = false;
			}
		}

		function syncCard() {
			const meta = STATUS_BADGE[decision] || STATUS_BADGE.pending;
			badge.className = meta.cls;
			bind(badge, meta.label);

			if (decisionNote) {
				noteBox.hidden = false;
				bind(noteBox, () => `${word(['备注：', 'Note: '])}${decisionNote}`);
			} else {
				noteBox.hidden = true;
			}

			actions.replaceChildren();
			if (record.email) {
				const reply = el('a', '', 'button-link');
				const subject =
					decision === 'rejected'
						? `关于「${record.siteName}」的友链申请回复`
						: `关于「${record.siteName}」的友链申请已收到 / 已通过`;
				const body = `你好，\n\n已收到你在 Telysta 提交的「${record.siteName}」（${record.siteUrl}）友链申请。`;
				reply.href = `mailto:${encodeURIComponent(record.email).replace('%40', '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
				reply.append(icon('mail'), el('span', ['邮件回复', 'Reply']));
				actions.append(reply);
			}

			if (decision === 'pending') {
				actions.append(
					buttonWithIcon('check', ['通过', 'Accept'], () => void applyDecision('accepted', null), 'primary'),
					buttonWithIcon(
						'close',
						['拒绝', 'Reject'],
						async () => {
							const note = await promptRejectNote(record.siteName);
							if (note === null) return;
							await applyDecision('rejected', note);
						},
						'danger-button',
					),
				);
			} else {
				actions.append(
					button(['恢复待处理', 'Mark pending'], () => void applyDecision('pending', null), 'secondary'),
					decision === 'accepted'
						? button(
								['改为拒绝', 'Reject'],
								async () => {
									const note = await promptRejectNote(record.siteName);
									if (note === null) return;
									await applyDecision('rejected', note);
								},
								'danger-button',
							)
						: button(['改为通过', 'Accept'], () => void applyDecision('accepted', null), 'secondary'),
				);
			}
		}

		syncCard();
		row.append(content, actions);
		return row;
	}

	await showPage(1);
}

function externalLink(label, url, className) {
	const link = el('a', label, className);
	link.href = url;
	link.target = '_blank';
	link.rel = 'noopener noreferrer';
	return link;
}
