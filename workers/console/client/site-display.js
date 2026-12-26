import {
	MAX_MESSAGES,
	SITE_SECTIONS,
	remainingUpdates,
	shortDate,
	validDestination,
} from '../../../shared/contracts/siteDisplay';
import { ask, bind, button, buttonWithIcon, el, field, iconButton, word } from './ui.js';
import { createVerification, copyError, errors } from './publication-verification.js';

const endpoint = 'management/site-display';
const section = (id) => SITE_SECTIONS.find((item) => item.id === id);
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());

function editAnnouncement(original, apply) {
	const dialog = el('dialog', '', 'console-confirm display-editor');
	const heading = el('h2', original ? ['编辑消息', 'Edit update'] : ['新增消息', 'New update']);
	heading.id = 'announcement-heading';
	dialog.setAttribute('aria-labelledby', heading.id);
	const form = el('form');
	const title = el('input'),
		href = el('input'),
		date = el('input');
	title.maxLength = 72;
	title.value = original?.title ?? '';
	href.value = original?.href ?? '';
	href.maxLength = 320;
	href.placeholder = '/gallery/';
	date.type = 'date';
	date.value = original?.date ?? today();
	title.required = href.required = date.required = true;
	for (const input of [title, href]) input.oninput = () => input.setCustomValidity('');
	const actions = el('div', '', 'dialog-actions');
	const submit = el('button', ['应用', 'Apply'], 'primary');
	submit.type = 'submit';
	actions.append(
		button(['取消', 'Cancel'], () => dialog.close(), 'secondary'),
		submit,
	);
	form.append(
		field(['消息标题', 'Title'], title),
		field(['站内地址', 'On-site path'], href),
		field(['显示日期', 'Display date'], date),
		actions,
	);
	form.onsubmit = (event) => {
		event.preventDefault();
		if (!title.value.trim()) title.setCustomValidity(word(['请填写标题。', 'Enter a title.']));
		if (!validDestination(href.value.trim()))
			href.setCustomValidity(
				word(['请填写以 / 开头的公开栏目或文章地址。', 'Use a public section or article path starting with /.']),
			);
		if (!form.reportValidity()) return;
		dialog.close();
		apply({ title: title.value.trim(), href: href.value.trim(), date: date.value });
	};
	dialog.append(heading, form);
	dialog.onclose = () => dialog.remove();
	document.body.append(dialog);
	dialog.showModal();
}

function publication(context, state, draft, saved) {
	const { current, api } = context;
	const dialog = el('dialog', '', 'console-confirm publication-dialog');
	const title = el('h2', ['发布首页消息与导航', 'Publish updates and navigation']);
	title.id = 'display-publish';
	dialog.setAttribute('aria-labelledby', title.id);
	const summary = el('p');
	const notice = el('p', '', 'publication-notice');
	notice.setAttribute('role', 'status');
	const announce = (copy) => bind(notice, copy);
	const actions = el('div', '', 'dialog-actions');
	const close = button(['取消', 'Cancel'], () => dialog.close(), 'secondary');
	const publish = button(['确认发布', 'Publish changes'], () => run(save), 'primary');
	const mounted = () => current() && dialog.isConnected;
	const isOpen = () => mounted() && dialog.open;
	let running = false;
	const proof = createVerification({
		post: (path, data) => api(path, { method: 'POST', body: JSON.stringify(data) }),
		mounted,
		isOpen,
		announce,
		update,
		run,
		verified(until) {
			state.verifiedUntil = until;
			requestAnimationFrame(() => {
				if (isOpen()) publish.focus();
			});
		},
	});
	function update() {
		if (!isOpen()) return;
		const verified = state.verifiedUntil > Date.now() / 1000;
		publish.hidden = !state.enabled || !verified;
		publish.disabled = close.disabled = running;
		proof.sync(state.enabled && !verified, running);
	}
	async function run(action) {
		if (!isOpen() || running) return;
		running = true;
		announce('');
		update();
		try {
			await action();
		} catch (error) {
			if (!isOpen()) return;
			if (error.code === 'PUBLICATION_VERIFICATION_REQUIRED') {
				state.verifiedUntil = null;
				update();
				await proof.openChallenge(state.siteKey).catch(() => announce(errors.PUBLICATION_TURNSTILE_UNAVAILABLE));
			} else if (error.code === 'VERSION_CONFLICT') {
				announce([
					'其他窗口已发布新配置。请先记下修改，再关闭弹窗并重新读取。',
					'Changes were published elsewhere. Note your edits, close this dialog and reload.',
				]);
			} else announce(copyError(error));
		} finally {
			running = false;
			update();
		}
	}
	async function save() {
		const result = await api(endpoint, { method: 'PUT', body: JSON.stringify({ revision: state.revision }) });
		if (!isOpen()) return;
		Object.assign(state, result);
		dialog.close();
		saved();
	}
	dialog.oncancel = (event) => {
		if (running) event.preventDefault();
	};
	dialog.onclose = proof.reset;
	actions.append(close, publish);
	dialog.append(
		title,
		summary,
		el(
			'p',
			['提交公开配置，检查通过并完成部署后生效。', 'Public changes go live after checks and deployment.'],
			'field-help',
		),
		notice,
		proof.element,
		actions,
	);
	return {
		dialog,
		open() {
			const count = draft.announcements.length;
			bind(summary, [
				`${count} 条手动消息 · ${draft.sections.map((id) => section(id).name).join('、')}`,
				`${count} custom updates · ${draft.sections.map((id) => section(id).label).join(', ')}`,
			]);
			dialog.showModal();
			announce(state.enabled ? '' : errors.PUBLICATION_PAUSED);
			update();
			if (!proof.element.hidden) void run(() => proof.openChallenge(state.siteKey));
		},
	};
}

export async function renderDisplay(context) {
	const { current, api, workspace, dirty, navigate } = context;
	const state = await api(endpoint);
	if (!current()) return;
	const draft = structuredClone(state.display);
	const view = el('div', '', 'display-manager');
	const head = el('div', '', 'workspace-heading');
	const titleGroup = el('div', '', 'display-manager__title-group');
	const status = el('span', '', 'status-badge');
	status.setAttribute('role', 'status');
	titleGroup.append(el('h1', context.names.display), status);

	const release = publication(context, state, draft, () => {
		update();
		void poll();
	});
	const activeJob = () => ['queued', 'checking', 'deploying'].includes(state.job?.state);
	async function poll() {
		if (!current() || !activeJob()) return;
		await new Promise((resolve) => setTimeout(resolve, 12000));
		if (!current()) return;
		try {
			const { job, liveRevision } = await api(endpoint);
			if (!current()) return;
			Object.assign(state, { job, liveRevision });
			renderState();
			void poll();
		} catch {
			if (current()) bind(status, ['暂时无法核对，请重新读取', 'Reload to check']);
		}
	}
	let saving = false;
	async function saveDraft() {
		if (saving) return false;
		saving = true;
		renderState();
		try {
			const result = await api(endpoint, {
				method: 'PATCH',
				body: JSON.stringify({ revision: state.revision, display: draft }),
			});
			if (current()) Object.assign(state, result);
			context.tell(['草稿已保存。', 'Draft saved.'], 'success');
			return true;
		} catch (error) {
			context.tell(
				error.code === 'VERSION_CONFLICT'
					? ['版本已改变，请核对后重新读取。', 'Version conflict. Check and reload.']
					: copyError(error),
				'error',
			);
			return false;
		} finally {
			saving = false;
			if (current()) renderState();
		}
	}
	const reloadBtn = buttonWithIcon('refresh', ['重新读取', 'Reload'], () => navigate('display'), 'secondary');
	const save = button(['保存草稿', 'Save draft'], () => void saveDraft(), 'secondary');
	const publish = button(
		['发布更改', 'Publish changes'],
		async () => {
			const changed = JSON.stringify(state.display) !== JSON.stringify(draft);
			if (changed) {
				const ok = await saveDraft();
				if (!ok || !current()) return;
			}
			release.open();
		},
		'primary',
	);
	const headActions = el('div', '', 'workspace-heading__actions');
	headActions.append(reloadBtn, save, publish);
	head.append(titleGroup, headActions);

	const columns = el('div', '', 'display-columns');
	const messages = el('section', '', 'display-card'),
		navigation = el('section', '', 'display-card');

	const msgHead = el('div', '', 'display-card__head');
	const add = buttonWithIcon(
		'plus',
		['新增消息', 'New update'],
		() =>
			editAnnouncement(null, (item) => {
				draft.announcements.unshift(item);
				update();
			}),
		'secondary',
	);
	msgHead.append(el('h2', ['首页消息', 'Updates']), add);

	const fill = el('input');
	fill.type = 'checkbox';
	fill.checked = draft.autoFill;
	fill.onchange = () => {
		draft.autoFill = fill.checked;
		update();
	};
	const fillWrap = el('div', '', 'display-card__sub');
	const label = el('label', '', 'display-check');
	label.append(fill, el('span', ['用最新动态补足五条', 'Fill remaining slots with recent updates']));
	fillWrap.append(label);

	const navHead = el('div', '', 'display-card__head');
	navHead.append(el('h2', ['全站导航', 'Navigation']));
	const navSub = el('div', '', 'display-card__sub');
	navSub.append(
		el(
			'p',
			['取消勾选可隐藏入口，原地址仍可访问。', 'Unchecking a section hides its link. Its URL stays accessible.'],
			'field-help',
		),
	);

	const feed = el('ol', '', 'display-list');
	const nav = el('ol', '', 'display-list');
	messages.append(msgHead, fillWrap, feed);
	navigation.append(navHead, navSub, nav);
	columns.append(messages, navigation);
	view.append(head, columns, release.dialog);
	workspace.replaceChildren(view);
	let automatic = [];

	function controls(items, index, name, list, start = 0) {
		const actions = el('div', '', 'display-actions');
		for (const delta of [-1, 1]) {
			const target = index + delta;
			const move = iconButton(
				delta < 0 ? 'arrowUp' : 'arrowDown',
				() => word(delta < 0 ? ['上移', 'Move up'] : ['下移', 'Move down']) + ' ' + word(name),
				() => {
					items.splice(target, 0, ...items.splice(index, 1));
					update();
					const row = list.children[target];
					(row.querySelector(`button[data-move="${delta}"]:enabled`) ?? row.querySelector('button:enabled'))?.focus();
				},
			);
			move.dataset.move = delta;
			move.disabled = target < start || target >= items.length;
			actions.append(move);
		}
		return actions;
	}
	function renderState() {
		const changed = JSON.stringify(state.display) !== JSON.stringify(draft);
		dirty(changed);
		save.disabled = saving || !changed;
		publish.disabled = saving || activeJob() || (!changed && state.revision <= state.liveRevision);
		const phase = {
			queued: ['已排队', 'Queued'],
			checking: ['检查中', 'Checking'],
			deploying: ['等待部署', 'Deploying'],
			conflict: ['版本冲突', 'Conflict'],
			failed: ['发布失败', 'Failed'],
		}[state.job?.state];
		const text = changed
			? ['尚未保存', 'Unsaved']
			: state.liveRevision === state.revision
				? ['与线上一致', 'Up to date']
				: ['草稿已保存', 'Draft saved'];
		status.className = changed
			? 'status-badge status-badge--warn'
			: state.liveRevision === state.revision
				? 'status-badge status-badge--ok'
				: 'status-badge';
		bind(
			status,
			() =>
				word(text) +
				(phase
					? ' · ' +
						word(phase) +
						(state.job.pr_number ? ' · PR #' + state.job.pr_number : '') +
						(state.job.error_code ? ' · ' + state.job.error_code : '')
					: ''),
		);
	}
	function update() {
		renderState();
		add.disabled = draft.announcements.length >= MAX_MESSAGES;
		feed.replaceChildren();
		const items = draft.announcements;
		items.forEach((item, index) => {
			const row = el('li');
			const edit = button(
				item.title,
				() =>
					editAnnouncement(item, (next) => {
						items[index] = next;
						update();
						feed.children[index].querySelector('button').focus();
					}),
				'record-link',
			);
			const copy = el('div');
			copy.append(edit, el('p', item.date + ' · ' + item.href, 'field-help'));
			const actions = controls(items, index, item.title, feed);
			actions.append(
				iconButton(
					'trash',
					['移除', 'Remove'],
					async () => {
						if (!(await ask(['从首页移除这条消息？', 'Remove this update from the homepage?']))) return;
						items.splice(index, 1);
						update();
						add.focus();
					},
					'icon-btn icon-btn--danger',
				),
			);
			row.append(copy, actions);
			feed.append(row);
		});
		if (draft.autoFill) {
			for (const item of remainingUpdates(draft, automatic)) {
				const row = el('li', '', 'display-auto');
				row.append(el('span', item.title), el('span', shortDate(item.date), 'display-auto__badge'));
				feed.append(row);
			}
		}
		if (!feed.childElementCount)
			feed.append(
				el(
					'li',
					draft.autoFill
						? ['首页将显示自动动态。', 'Recent updates will appear here.']
						: ['首页将隐藏消息栏。', 'The updates section will be hidden.'],
					'field-help',
				),
			);
		nav.replaceChildren();
		const visible = draft.sections;
		const order = [...visible, ...SITE_SECTIONS.map((item) => item.id).filter((id) => !visible.includes(id))];
		order.forEach((id, index) => {
			const item = section(id);
			const row = el('li', '', 'display-nav-row');
			const checkLabel = el('label', '', 'display-check');
			const check = el('input');
			check.type = 'checkbox';
			check.checked = visible.includes(id);
			check.disabled = id === 'prologue';
			check.onchange = () => {
				if (check.checked) visible.push(id);
				else visible.splice(index, 1);
				update();
				nav.querySelector(`[data-section="${id}"]`).focus();
			};
			check.dataset.section = id;
			checkLabel.append(check, el('span', [item.name, item.label]));
			const name = el('input');
			name.maxLength = 14;
			name.value = draft.labels?.[id] ?? item.label;
			name.disabled = !check.checked;
			bind(name, [item.name + '显示名称', item.label + ' display name'], 'aria-label');
			name.oninput = () => {
				draft.labels ??= {};
				draft.labels[id] = name.value;
				renderState();
			};
			row.append(checkLabel, name);
			if (index && check.checked) row.append(controls(visible, index, [item.name, item.label], nav, 1));
			else if (!index) row.append(el('span', ['固定', 'Fixed'], 'status-badge'));
			else row.append(el('span', ['隐藏', 'Hidden'], 'status-badge'));
			nav.append(row);
		});
	}
	update();
	void poll();
	// Preview only. Publication does not depend on the static origin being available.
	try {
		const response = await fetch('/api/site-bulletin.json', { credentials: 'omit' });
		if (!current() || !response.ok) return;
		const data = await response.json();
		if (current() && Array.isArray(data.items) && !view.contains(document.activeElement)) {
			automatic = data.items;
			update();
		}
	} catch {
		/* Retain the automatic feed placeholder. */
	}
}
