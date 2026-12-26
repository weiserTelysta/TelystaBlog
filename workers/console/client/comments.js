import { ask, bind, button, el, icon, renderPagination, word } from './ui.js';
import { authError } from './auth-copy.js';

/** Community operations use named controls; no source JSON or database identifiers in the workspace. */
export async function comments(c) {
	const toolbar = el('div', '', 'users-toolbar');
	const filterRow = el('form', '', 'users-toolbar__row');
	const searchWrap = el('div', '', 'search-input-wrap');
	const searchGlyph = el('span', '', 'search-input-wrap__icon');
	searchGlyph.append(icon('search'));
	const search = el('input', '', 'search-input');
	search.type = 'search';
	bind(search, ['搜索评论或书名…', 'Search comments or titles…'], 'placeholder');
	bind(search, ['搜索评论或标题', 'Search comments or titles'], 'aria-label');
	searchWrap.append(searchGlyph, search);

	const state = el('select', '', 'compact-select');
	for (const [value, label] of [
		['all', ['全部状态', 'All states']],
		['visible', ['可见', 'Visible']],
		['hidden', ['已隐藏', 'Hidden']],
	]) {
		const option = el('option', label);
		option.value = value;
		state.append(option);
	}
	bind(state, ['评论状态', 'Comment status'], 'aria-label');

	const submit = button(['筛选', 'Filter'], null, 'secondary');
	submit.type = 'submit';
	const status = el('span', '', 'users-toolbar__count');
	status.setAttribute('role', 'status');
	filterRow.append(searchWrap, state, submit, status);
	toolbar.append(filterRow);

	const host = el('div');
	c.workspace.append(toolbar, host);

	let page = 1,
		version = 0;

	async function load(focus = false) {
		const run = ++version;
		submit.disabled = true;
		try {
			const data = await c.api(
				'comments/manage?' + new URLSearchParams({ q: search.value, state: state.value, page: String(page) }),
			);
			if (!c.current() || run !== version) return;
			bind(
				status,
				data.total
					? () => word(['共 ', '']) + data.total + word([' 条评论', data.total === 1 ? ' comment' : ' comments'])
					: ['暂无评论', 'No comments'],
			);

			const list = el('ul', '', 'records comment-review-list');
			if (!data.records.length) {
				list.append(el('li', ['没有符合条件的评论。', 'No matching comments.'], 'empty'));
			}
			for (const record of data.records) {
				const row = el('li'),
					copy = el('div'),
					head = el('div', '', 'user-row-head'),
					title = el('a', record.threadTitle, 'record-title'),
					body = el('p', record.body, 'comment-review-body'),
					actions = el('div', '', 'record-actions');
				title.href = (record.threadKind === 'ebook' ? '/ebooks/' : '/blog/') + encodeURIComponent(record.threadId) + '/#discussion';
				title.target = '_blank';
				title.rel = 'noopener noreferrer';
				head.append(
					title,
					el(
						'span',
						record.state === 'hidden' ? ['已隐藏', 'Hidden'] : ['可见', 'Visible'],
						record.state === 'hidden' ? 'status-badge status-badge--warn' : 'status-badge status-badge--ok',
					),
				);
				copy.append(head, el('p', record.authorName, 'record-meta'), body);
				row.append(copy, actions);
				const update = async (change) => {
					try {
						await c.api('comments/' + record.id, {
							method: change ? 'PATCH' : 'DELETE',
							...(change ? { body: JSON.stringify(change) } : {}),
						});
						c.tell(change ? ['评论状态已更新。', 'Comment updated.'] : ['评论已删除。', 'Comment deleted.'], 'success');
						await load(true);
					} catch (error) {
						c.tell(authError(error), 'error');
					}
				};
				actions.append(
					button(
						record.state === 'hidden' ? ['恢复显示', 'Restore'] : ['隐藏', 'Hide'],
						() => update({ state: record.state === 'hidden' ? 'visible' : 'hidden' }),
						'secondary',
					),
					button(
						['删除', 'Delete'],
						async () => {
							if (await ask(['删除这条评论？此操作会移除评论正文。', 'Delete this comment? Its text will be removed.']))
								await update();
						},
						'danger-button',
					),
				);
				list.append(row);
			}

			const pager = renderPagination({
				page,
				total: data.total || 0,
				pageSize: data.pageSize || 20,
				pageSizeOptions: [],
				ariaLabel: ['评论分页', 'Comment pages'],
				onChange: (next) => {
					page = next;
					void load(true);
				},
			});
			host.replaceChildren(...(pager ? [list, pager] : [list]));
			if (focus) {
				status.tabIndex = -1;
				status.focus();
			}
		} catch (error) {
			if (c.current()) c.tell(authError(error), 'error');
		} finally {
			if (run === version) submit.disabled = false;
		}
	}

	filterRow.addEventListener('submit', (event) => {
		event.preventDefault();
		page = 1;
		void load();
	});
	state.addEventListener('change', () => {
		page = 1;
		void load();
	});
	await load();
}
