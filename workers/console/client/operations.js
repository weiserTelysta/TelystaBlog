import { comments } from './comments.js';
import { bind, el, button, field, word, ask, icon, toggleSwitch, openDrawer } from './ui.js';
import { authError } from './auth-copy.js';
const roles = {
	viewer: ['普通用户', 'Reader'],
	member: ['正式用户', 'Contributor'],
	superuser: ['超级用户', 'Moderator'],
	admin: ['超级管理员', 'Site owner']
};
const roleTiers = [
	['viewer', ['普通用户', 'Reader'], ['自行注册获得。可浏览公开页面、参与评论与文段称赞；不可在线阅读或下载电子书原文件。', 'Default on registration. Can browse public pages and join discussions; cannot read online or download ebook files.']],
	['member', ['正式用户', 'Member'], ['由站主授予。开通全站公开书室在线阅读与原文件下载；不可上传资料。', 'Granted by owner. Unlocks online reading & file downloads across the public library; cannot upload files.']],
	['superuser', ['超级用户', 'Moderator'], ['由站主授予。拥有正式用户全部权限，并可上传资料、审核上传与管理社区评论。', 'Granted by owner. Includes full member library access plus file uploads, upload review & comment moderation.']],
	['restricted', ['受邀私密内容（独立开关）', 'Invited private content (separate switch)'], ['额外开放受保护私密书目（/library/invited/）与受保护文章；提升角色不会自动授予。', 'Separately unlocks protected private books (/library/invited/) and protected posts; never granted automatically by role.']],
];
export async function operations(key, c) {
	if (key === 'sync') return syncStatus(c);
	if (key === 'comments') return comments(c);
	if (key === 'users') return users(c);
	if (key === 'sessions') return devices(c);
	if (key === 'uploads') return uploads(c);
	if (key === 'audit') return activity(c);
	if (key === 'backup') return backups(c);
}
async function run(c, task, refresh) {
	try {
		await task();
		if (c.current() && refresh) await c.navigate(refresh, true);
	} catch (error) {
		c.tell(authError(error), 'error');
	}
}
function formatTimestamp(seconds) {
	if (!seconds) return '—';
	try {
		return new Date(seconds * 1000).toLocaleString();
	} catch {
		return '—';
	}
}
async function users(c) {
	const guide = el('details', '', 'role-tiers-collapse');
	const guideSummary = el('summary', '', 'role-tiers-collapse__summary');
	guideSummary.append(icon('info'), el('span', ['用户分级与书室权限说明', 'User tiers & library access guide']));
	const tierGrid = el('dl', '', 'role-tiers-grid');
	for (const [, name, desc] of roleTiers) {
		const item = el('div', '', 'role-tier-item');
		item.append(el('dt', name), el('dd', desc));
		tierGrid.append(item);
	}
	guide.append(guideSummary, tierGrid);

	const toolbar = el('div', '', 'users-toolbar');
	const searchRow = el('form', '', 'users-toolbar__row');
	const searchWrap = el('div', '', 'search-input-wrap');
	const searchGlyph = el('span', '', 'search-input-wrap__icon');
	searchGlyph.append(icon('search'));
	const queryInput = el('input', '', 'search-input');
	queryInput.type = 'search';
	queryInput.maxLength = 100;
	bind(queryInput, ['按邮箱、用户名或昵称实时搜索…', 'Search email, username, or display name…'], 'placeholder');
	bind(queryInput, ['搜索用户', 'Search users'], 'aria-label');
	searchWrap.append(searchGlyph, queryInput);

	const statusFilter = el('select', '', 'compact-select');
	bind(statusFilter, ['按状态筛选', 'Filter by status'], 'aria-label');
	for (const [value, label] of [
		['', ['全部状态', 'All statuses']],
		['active', ['正常', 'Active']],
		['suspended', ['停用', 'Suspended']]
	]) {
		const opt = el('option', label);
		opt.value = value;
		statusFilter.append(opt);
	}

	const summary = el('span', '', 'users-toolbar__count');
	searchRow.append(searchWrap, statusFilter, summary);

	const rolePills = el('div', '', 'filter-pills');
	bind(rolePills, ['按角色筛选', 'Filter by role'], 'aria-label');
	let selectedRole = '';
	const pillButtons = [];
	for (const [value, label] of [['', ['全部角色', 'All']], ...Object.entries(roles)]) {
		const pill = button(label, () => {
			if (selectedRole === value) return;
			selectedRole = value;
			for (const { btn, key } of pillButtons) {
				btn.classList.toggle('is-active', key === selectedRole);
				btn.setAttribute('aria-pressed', String(key === selectedRole));
			}
			void load(1);
		}, 'filter-pill' + (value === '' ? ' is-active' : ''));
		pill.setAttribute('aria-pressed', String(value === ''));
		pillButtons.push({ btn: pill, key: value });
		rolePills.append(pill);
	}

	toolbar.append(searchRow, rolePills);
	const listHost = el('div', '', 'users-list-host');
	c.workspace.append(guide, toolbar, listHost);

	let currentPage = 1;
	let requestSeq = 0;
	let searchDebounce;

	async function patchUser(targetUser, patch, onSuccess) {
		const res = await c.api('users/' + targetUser.id, {
			method: 'PATCH',
			body: JSON.stringify(patch)
		});
		const merged = res.user ? { ...targetUser, ...res.user } : { ...targetUser, ...patch };
		Object.assign(targetUser, merged);
		onSuccess(res);
		return res;
	}

	function openUserDrawer(userState, syncRow) {
		openDrawer({
			title: userState.displayName || userState.username || userState.email,
			subtitle: userState.username ? `${userState.email} · @${userState.username}` : userState.email,
			render(body, { close }) {
				const metaCard = el('section', '', 'drawer-section');
				metaCard.append(el('h3', ['账户概览', 'Account overview'], 'drawer-section__title'));
				const dl = el('dl', '', 'drawer-meta');
				const roleVal = el('dd', roles[userState.role] || userState.role);
				const statusVal = el('dd', userState.status === 'suspended' ? ['已停用', 'Suspended'] : ['正常', 'Active']);
				dl.append(
					el('dt', ['角色', 'Role']), roleVal,
					el('dt', ['状态', 'Status']), statusVal,
					el('dt', ['注册时间', 'Joined']), el('dd', formatTimestamp(userState.createdAt)),
					el('dt', ['最近登录', 'Last sign-in']), el('dd', formatTimestamp(userState.lastLoginAt))
				);
				metaCard.append(dl);

				if (userState.role !== 'admin') {
					const statusActions = el('div', '', 'drawer-actions');
					const toggleStatusBtn = button(
						userState.status === 'suspended' ? ['恢复账号', 'Reactivate account'] : ['停用账号', 'Suspend account'],
						async () => {
							const nextStatus = userState.status === 'suspended' ? 'active' : 'suspended';
							if (nextStatus === 'suspended') {
								const ok = await ask([
									`确定停用「${userState.displayName || userState.email}」并立即退出其全部登录设备？`,
									`Suspend "${userState.displayName || userState.email}" and sign them out of all devices?`
								]);
								if (!ok) return;
							}
							toggleStatusBtn.disabled = true;
							try {
								await patchUser(userState, { status: nextStatus }, () => {
									syncRow();
									bind(statusVal, userState.status === 'suspended' ? ['已停用', 'Suspended'] : ['正常', 'Active']);
									bind(
										toggleStatusBtn,
										userState.status === 'suspended' ? ['恢复账号', 'Reactivate account'] : ['停用账号', 'Suspend account']
									);
									toggleStatusBtn.className = userState.status === 'suspended' ? 'secondary' : 'danger-button';
									c.tell(
										userState.status === 'suspended'
											? ['已停用该账户并撤销全部会话。', 'Account suspended and sessions revoked.']
											: ['已恢复该账户。', 'Account reactivated.'],
										'success'
									);
								});
								if (userState.status === 'suspended') await loadDevices();
							} catch (error) {
								c.tell(authError(error), 'error');
							} finally {
								toggleStatusBtn.disabled = false;
							}
						},
						userState.status === 'suspended' ? 'secondary' : 'danger-button'
					);
					statusActions.append(toggleStatusBtn);
					metaCard.append(statusActions);
				}

				const devicesSection = el('section', '', 'drawer-section');
				const devicesHead = el('div', '', 'drawer-section__head');
				devicesHead.append(el('h3', ['登录设备', 'Active devices'], 'drawer-section__title'));
				const revokeAllBtn = button(['全部下线', 'Sign out all'], async () => {
					if (!(await ask(['确定退出该用户的全部登录设备？', 'Sign this user out of all devices?']))) return;
					revokeAllBtn.disabled = true;
					try {
						await c.api('users/' + userState.id + '/sessions', { method: 'DELETE' });
						c.tell(['已退出该用户的全部登录设备。', 'Signed out all devices.'], 'success');
						await loadDevices();
					} catch (error) {
						c.tell(authError(error), 'error');
					} finally {
						revokeAllBtn.disabled = false;
					}
				}, 'ghost-button');
				revokeAllBtn.hidden = true;
				devicesHead.append(revokeAllBtn);
				const devicesList = el('div', '', 'drawer-devices');
				devicesSection.append(devicesHead, devicesList);
				body.append(metaCard, devicesSection);

				async function loadDevices() {
					devicesList.replaceChildren(el('p', ['正在加载设备…', 'Loading devices…'], 'small muted'));
					try {
						const records = await c.api('users/' + userState.id + '/sessions');
						revokeAllBtn.hidden = !records.length;
						if (!records.length) {
							devicesList.replaceChildren(el('p', ['暂无活动登录设备。', 'No active sessions.'], 'small muted'));
							return;
						}
						const ul = el('ul', '', 'drawer-device-list');
						for (const record of records) {
							const li = el('li', '', 'drawer-device-item');
							const info = el('div', '', 'drawer-device-item__info');
							const expiry = record.expires_at ? new Date(record.expires_at * 1000).toLocaleDateString() : '';
							const kindLabel = record.persistent === false
								? ['本次会话', 'Session']
								: ['保持登录', '30-day'];
							info.append(
								el('span', record.user_agent || ['未知设备', 'Unknown device'], 'drawer-device-item__ua'),
								el('span', () => `${word(kindLabel)} · ${word(['有效期至', 'Expires'])} ${expiry}`, 'small muted')
							);
							const kick = button(['下线', 'Revoke'], async () => {
								kick.disabled = true;
								try {
									await c.api('sessions/' + record.id, { method: 'DELETE' });
									c.tell(['已退出该设备。', 'Device signed out.'], 'success');
									await loadDevices();
								} catch (error) {
									c.tell(authError(error), 'error');
									kick.disabled = false;
								}
							}, 'ghost-button');
							li.append(info, kick);
							ul.append(li);
						}
						devicesList.replaceChildren(ul);
					} catch (error) {
						devicesList.replaceChildren(el('p', authError(error), 'field-error'));
					}
				}
				void loadDevices();
				void close;
			}
		});
	}

	function renderUserRow(user) {
		const row = el('li', '', 'user-card');
		const left = el('div', '', 'user-card__identity');
		const avatar = el('div', '', 'user-card__avatar');
		avatar.setAttribute('aria-hidden', 'true');
		if (user.avatarUrl) {
			const img = document.createElement('img');
			img.src = user.avatarUrl;
			img.alt = '';
			avatar.append(img);
		} else {
			const initial = [...(user.displayName || user.username || user.email || '·').trim()][0] || '·';
			avatar.append(el('span', initial.toUpperCase()));
		}

		const info = el('div', '', 'user-card__info');
		const head = el('div', '', 'user-row-head');
		const titleEl = el('span', user.displayName || user.username || user.email, 'record-title');
		const roleBadge = el('span', '', 'user-badge');
		head.append(titleEl, roleBadge);

		const metaParts = [user.email];
		if (user.username) metaParts.push(`@${user.username}`);
		const metaEl = el('span', metaParts.join(' · '), 'record-meta');
		const badges = el('div', '', 'user-badges');
		info.append(head, metaEl, badges);
		left.append(avatar, info);

		const right = el('div', '', 'user-card__controls');
		let roleSelect = null;
		let restrictedToggle = null;

		function syncRow() {
			row.classList.toggle('is-suspended', user.status === 'suspended');
			bind(roleBadge, roles[user.role] || user.role);
			roleBadge.className = `user-badge user-badge--role-${user.role}`;
			badges.replaceChildren();
			if (user.status === 'suspended') {
				badges.append(el('span', ['已停用', 'Suspended'], 'user-badge user-badge--muted'));
			} else if (user.libraryAccess || user.restrictedAccess || user.role !== 'viewer') {
				badges.append(el('span', ['公开书室阅读与下载', 'Library read & download'], 'user-badge user-badge--granted'));
			} else {
				badges.append(el('span', ['仅评论 · 无书室阅读下载权', 'Comments only'], 'user-badge user-badge--locked'));
			}
			if (user.restrictedAccess && user.status !== 'suspended') {
				badges.append(el('span', ['受邀私密内容', 'Invited private'], 'user-badge user-badge--private'));
			}
			if (roleSelect) roleSelect.value = user.role;
			if (restrictedToggle) restrictedToggle.input.checked = user.restrictedAccess === true;
		}

		if (user.role === 'admin') {
			right.append(el('span', ['站主全权限（固定）', 'Owner (fixed)'], 'user-owner-tag'));
		} else {
			roleSelect = el('select', '', 'compact-select user-role-select');
			bind(roleSelect, ['角色', 'Role'], 'aria-label');
			for (const [value, label] of Object.entries(roles)) {
				if (value === 'admin') continue;
				const option = el('option', label);
				option.value = value;
				roleSelect.append(option);
			}
			roleSelect.value = user.role;
			roleSelect.addEventListener('change', async () => {
				const previous = user.role;
				const nextRole = roleSelect.value;
				roleSelect.disabled = true;
				try {
					const res = await patchUser(user, { role: nextRole }, syncRow);
					const roleLabel = word(roles[nextRole]);
					c.tell(
						res.sessionsRevoked
							? [`已将 ${user.displayName || user.email} 调整为「${roleLabel}」并退出其现有登录。`, `Updated to ${roleLabel} and revoked sessions.`]
							: [`已将 ${user.displayName || user.email} 升级为「${roleLabel}」，立即生效。`, `Upgraded to ${roleLabel}. Effective immediately.`],
						'success'
					);
				} catch (error) {
					roleSelect.value = previous;
					c.tell(authError(error), 'error');
				} finally {
					roleSelect.disabled = false;
				}
			});

			restrictedToggle = toggleSwitch({
				label: ['受邀私密', 'Private'],
				checked: user.restrictedAccess === true,
				onChange: async (checked, input) => {
					input.disabled = true;
					try {
						const res = await patchUser(user, { restrictedAccess: checked }, syncRow);
						c.tell(
							checked
								? ['已开通受邀私密藏书访问，立即生效。', 'Invited private access enabled.']
								: res.sessionsRevoked
									? ['已收回受邀私密权限并退出对方登录。', 'Private access revoked and sessions cleared.']
									: ['已收回受邀私密权限。', 'Private access revoked.'],
							'success'
						);
					} catch (error) {
						input.checked = !checked;
						c.tell(authError(error), 'error');
					} finally {
						input.disabled = false;
					}
				}
			});

			const detailsBtn = button(['详情与设备', 'Details'], () => openUserDrawer(user, syncRow), 'ghost-button');
			right.append(roleSelect, restrictedToggle.root, detailsBtn);
		}

		syncRow();
		row.append(left, right);
		return row;
	}

	async function load(page = 1) {
		currentPage = page;
		const seq = ++requestSeq;
		const params = new URLSearchParams({ page: String(page) });
		if (queryInput.value.trim()) params.set('q', queryInput.value.trim());
		if (selectedRole) params.set('role', selectedRole);
		if (statusFilter.value) params.set('status', statusFilter.value);
		const data = await c.api(`users?${params}`);
		if (!c.current() || seq !== requestSeq) return;
		bind(summary, [
			`共 ${data.total} 位账户`,
			`${data.total} account(s)`
		]);
		if (!data.records.length) {
			listHost.replaceChildren(el('p', ['没有符合条件的账户。', 'No matching accounts.'], 'empty'));
			return;
		}
		const list = el('ul', '', 'records user-card-list');
		for (const user of data.records) {
			list.append(renderUserRow(user));
		}
		const pageCount = Math.max(1, Math.ceil((data.total || 0) / (data.pageSize || 25)));
		if (pageCount > 1) {
			const pager = el('nav', '', 'pagination');
			const prev = button(['上一页', 'Previous'], () => void load(currentPage - 1), 'secondary');
			prev.disabled = currentPage <= 1;
			const next = button(['下一页', 'Next'], () => void load(currentPage + 1), 'secondary');
			next.disabled = currentPage >= pageCount;
			pager.append(prev, el('span', `${currentPage} / ${pageCount}`, 'small muted'), next);
			listHost.replaceChildren(list, pager);
		} else {
			listHost.replaceChildren(list);
		}
	}

	searchRow.addEventListener('submit', (event) => {
		event.preventDefault();
		clearTimeout(searchDebounce);
		void load(1);
	});
	queryInput.addEventListener('input', () => {
		clearTimeout(searchDebounce);
		searchDebounce = setTimeout(() => { void load(1); }, 300);
	});
	statusFilter.addEventListener('change', () => { void load(1); });
	await load(1);
}
async function devices(c, target) {
	const records = await c.api(
		target ? 'users/' + target + '/sessions' : 'sessions'
	);
	if (!c.current()) return;
	if (target) {
		const bar = el('div', '', 'workspace-actions');
		bar.append(
			button(['返回用户列表', 'Back to users'], () => c.navigate('users')),
			button(['退出该用户全部登录', 'Sign out all devices'], async () => {
				if (
					await ask([
						'确定退出该用户的全部登录？',
						'Sign this user out of every device?'
					])
				)
					await run(
						c,
						() => c.api('users/' + target + '/sessions', { method: 'DELETE' }),
						'users'
					);
			})
		);
		c.workspace.append(bar);
	} else if (records.length > 1) {
		const bar = el('div', '', 'workspace-actions');
		bar.append(
			button(['退出其他全部设备', 'Sign out all other devices'], async () => {
				if (
					await ask([
						'确定退出除当前设备外的全部登录？',
						'Sign out of every other device?'
					])
				)
					await run(
						c,
						() => c.api('sessions', { method: 'DELETE' }),
						'sessions'
					);
			})
		);
		c.workspace.append(bar);
	}
	const list = el('ul', '', 'records');
	for (const record of records) {
		const row = el('li'),
			copy = el('div');
		const expiry = record.expires_at
			? new Date(record.expires_at * 1000).toLocaleDateString()
			: '';
		const kindLabel = record.persistent === false
			? ['本次会话', 'Browser session']
			: ['保持登录', '30-day session'];
		copy.append(
			el(
				'span',
				record.current
					? ['当前设备', 'This device']
					: ['其他设备', 'Other device'],
				'record-title'
			),
			el(
				'span',
				() =>
					`${record.user_agent || ''} · ${word(kindLabel)} · ${word(['有效期至', 'Expires'])} ${expiry}`,
				'record-meta'
			)
		);
		row.append(
			copy,
			button(['退出此登录', 'Sign out device'], async () => {
				if (!(await ask(['确定退出这台设备的登录？', 'Sign out this device?'])))
					return;
				await run(
					c,
					async () => {
						await c.api('sessions/' + record.id, { method: 'DELETE' });
						if (record.current) location.reload();
					},
					target ? 'users' : 'sessions'
				);
			})
		);
		list.append(row);
	}
	if (!records.length)
		list.append(el('li', ['没有活动登录。', 'No active devices.'], 'empty'));
	c.workspace.append(list);
}
async function uploads(c) {
	const records = await c.api('uploads');
	if (!c.current()) return;
	const file = el('input');
	file.type = 'file';
	file.accept = '.epub,.pdf,.mobi,.azw3,.png,.jpg,.jpeg,.webp';
	const form = el('form', '', 'upload-form'),
		send = button(['上传文件', 'Upload file'], () => {}, 'primary');
	send.type = 'submit';
	form.append(
		field(['选择电子书或图片', 'Choose a book or image'], file, [
			'电子书最大90 MB，图片最大16 MB。上传先进入私人待审核区。',
			'Books up to 90 MB; images up to 16 MB. Uploads enter private review first.'
		]),
		send
	);
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (!file.files?.[0]) {
			file.focus();
			return;
		}
		send.disabled = true;
		await run(
			c,
			async () => {
				const selected = file.files[0];
				await c.api(
					'uploads?filename=' + encodeURIComponent(selected.name),
					{
						method: 'PUT',
						headers: {
							'Content-Type': selected.type || 'application/octet-stream'
						},
						body: selected
					}
				);
			},
			'uploads'
		);
		send.disabled = false;
	});
	c.workspace.append(form);
	const states = {
			pending: ['待审核', 'Awaiting review'],
			approved: ['已通过', 'Approved'],
			rejected: ['已退回', 'Returned']
		},
		list = el('ul', '', 'records');
	for (const record of records) {
		const row = el('li'),
			copy = el('div');
		let metadata = {};
		try {
			metadata = JSON.parse(record.metadata || '{}');
		} catch {}
		copy.append(
			el('span', metadata.title || record.filename, 'record-title'),
			el(
				'span',
				() =>
					`${(record.bytes / 1048576).toFixed(1)} MB · ${word(states[record.review_state] || states.pending)}`,
				'record-meta'
			)
		);
		const controls = el('div', '', 'record-actions'),
			download = el('a', ['下载', 'Download']);
		download.href = './api/uploads/' + record.id + '/content';
		controls.append(download);
		if (record.owner_id === c.user.id || c.user.role === 'admin')
			controls.append(
				button(['编辑资料', 'Edit details'], () =>
					editUpload(c, record, metadata)
				)
			);
		if (
			c.user.role === 'admin' ||
			(c.user.role === 'superuser' && record.owner_id !== c.user.id)
		)
			for (const [state, label] of [
				['approved', ['通过', 'Approve']],
				['rejected', ['退回', 'Return']]
			])
				controls.append(
					button(label, async () => {
						const self = record.owner_id === c.user.id;
						if (
							!(await ask(
								self
									? [
											'确认审核自己的上传？此操作会单独记录。',
											'Review your own upload? This action is recorded separately.'
										]
									: [
											'更新审核结果？通过不会直接公开文件。',
											'Update the review result? Approval does not publish the file.'
										]
							))
						)
							return;
						await run(
							c,
							() =>
								c.api('uploads/' + record.id, {
									method: 'PATCH',
									body: JSON.stringify({
										review: state,
										overrideSelfReview: self
									})
								}),
							'uploads'
						);
					})
				);
		row.append(copy, controls);
		list.append(row);
	}
	if (!records.length)
		list.append(
			el(
				'li',
				[
					'还没有上传资料。请选择文件开始。',
					'No uploads yet. Choose a file to begin.'
				],
				'empty'
			)
		);
	c.workspace.append(list);
}
function editUpload(c, record, metadata) {
	c.workspace.replaceChildren(el('h1', ['上传资料', 'Upload details']));
	const form = el('form', '', 'upload-details'),
		title = el('input'),
		authors = el('input'),
		description = el('textarea');
	title.value = metadata.title || record.filename;
	title.required = true;
	title.maxLength = 300;
	authors.value = (metadata.authors || []).join('、');
	description.value = metadata.description || '';
	description.maxLength = 4000;
	for (const [label, node] of [
		[['标题', 'Title'], title],
		[['作者，用顿号分隔', 'Authors, separated by 、'], authors],
		[['简介', 'Description'], description]
	]) {
		node.addEventListener('input', () => c.dirty(true));
		form.append(field(label, node));
	}
	const save = button(['保存资料', 'Save details'], () => {}, 'primary');
	save.type = 'submit';
	const uploadActions = el('div', '', 'form-actions');
	uploadActions.append(
		save,
		button(['返回列表', 'Back to uploads'], () => c.navigate('uploads'))
	);
	form.append(uploadActions);
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		save.disabled = true;
		await run(
			c,
			async () => {
				await c.api('uploads/' + record.id, {
					method: 'PATCH',
					body: JSON.stringify({
						metadata: {
							title: title.value,
							authors: authors.value
								.split('、')
								.map((value) => value.trim())
								.filter(Boolean),
							description: description.value
						}
					})
				});
				c.dirty(false);
			},
			'uploads'
		);
		save.disabled = false;
	});
	c.workspace.append(form);
}
async function activity(c) {
	const records = await c.api('audit');
	if (!c.current()) return;
	const names = {
		'documents.save': ['保存内容草稿', 'Content draft saved'],
		'documents.create': ['新建文章', 'Article created'],
		'auth.owner.initialize': ['完成站主设置', 'Owner setup completed'],
		'auth.login': ['登录账户', 'Signed in'],
		'auth.login.password': ['密码登录', 'Signed in with password'],
		'auth.login.totp': ['两步验证登录', 'Signed in with 2FA'],
		'auth.login.recovery': ['恢复码登录', 'Signed in with recovery code'],
		'auth.2fa.enabled': ['开启两步验证', 'Enabled 2FA'],
		'auth.2fa.disabled': ['关闭两步验证', 'Disabled 2FA'],
		'auth.2fa.recovery.regenerated': ['重置两步验证恢复码', 'Regenerated 2FA recovery codes'],
		'auth.logout': ['退出登录', 'Signed out'],
		'users.update': ['更新用户权限', 'User access updated']
	};
	const list = el('ul', '', 'records');
	for (const record of records) {
		const row = el('li'),
			copy = el('div');
		copy.append(
			el(
				'span',
				names[record.action] || ['管理操作', 'Management action'],
				'record-title'
			),
			el(
				'span',
				new Date(record.created_at * 1000).toLocaleString(),
				'record-meta'
			)
		);
		const details = el('details'),
			summary = el('summary', ['查看详情', 'Details']);
		details.append(
			summary,
			el('p', `${record.action} · ${record.target_id || ''}`, 'record-meta')
		);
		row.append(copy, details);
		list.append(row);
	}
	if (!records.length)
		list.append(el('li', ['还没有操作记录。', 'No activity yet.'], 'empty'));
	c.workspace.append(list);
}
function backups(c) {
	c.workspace.append(
		el(
			'p',
			[
				'下载所选类型的内容、历史版本及清单。电子书与图片原文件需从对象存储另行备份；请将下载的数据保存在私人位置。',
				'Download content, history and manifests by type. Back up original book and image files separately from storage. Keep downloaded data private.'
			],
			'backup-help'
		)
	);
	const list = el('ul', '', 'records backup-list');
	for (const [type, label] of [
		['all', ['全部管理数据', 'All management data']],
		['post', ['文章与版本', 'Articles & versions']],
		['ebook', ['藏书目录', 'Library catalog']],
		['config', ['站点设置', 'Site settings']],
		['comments', ['评论与回复', 'Comments & replies']],
		['users', ['账户与权限', 'Accounts & access']],
		['uploads', ['上传资料清单', 'Upload manifests']],
		['audit', ['操作记录', 'Activity']]
	]) {
		const row = el('li'),
			link = el('a', ['下载备份', 'Download backup']);
		link.href = './api/export?type=' + type;
		row.append(el('span', label), link);
		list.append(row);
	}
	c.workspace.append(list);
}

async function syncStatus(c) {
	const data = await c.api('management/sync');
	if (!c.current()) return;

	const existingH1 = c.workspace.querySelector('h1');
	const head = el('div', '', 'workspace-heading');
	const refreshBtn = button(['重新核对', 'Check again'], () => c.navigate('sync', true), 'secondary');
	if (existingH1) {
		head.append(existingH1, refreshBtn);
		c.workspace.prepend(head);
	} else {
		head.append(el('h1', ['发布与同步', 'Publishing & sync']), refreshBtn);
		c.workspace.append(head);
	}

	const unknown = ['待核对', 'Unknown'];
	const pill = (text, tone = 'neutral') => el('span', text, `sync-pill sync-pill--${tone}`);
	const flag = (v) =>
		v == null ? pill(unknown, 'neutral') : v ? pill(['已开启', 'Enabled'], 'ok') : pill(['未开启', 'Disabled'], 'warn');
	const match = (v) =>
		v == null ? pill(unknown, 'neutral') : v ? pill(['一致', 'Match'], 'ok') : pill(['有差异', 'Different'], 'warn');
	const mono = (v) => el('code', v || unknown, 'sync-mono');

	const cards = [
		[['GitHub 主分支', 'GitHub main'], mono(data.main?.slice(0, 12))],
		[['Cloudflare 正式首页', 'Cloudflare homepage'], mono(data.production?.slice(0, 12))],
		[['文章同步至', 'Article sync cursor'], mono(data.cursor?.slice(0, 12))],
		[['首页配置 · Git / 正式站 / D1', 'Homepage · Git / live / D1'], match(data.displayMatch)],
		[['配置版本 · 工作稿 / 上线记录', 'Settings · draft / live'], el('strong', `${data.draft} / ${data.live}`, 'sync-num')],
		[['发布进行中', 'Active releases'], el('strong', String(data.active), 'sync-num')],
		[
			['文章待核对 / 冲突', 'Pending / conflicts'],
			el('strong', `${data.pending} / ${data.conflicts}`, data.conflicts > 0 ? 'sync-num sync-num--warn' : 'sync-num'),
		],
		[['网页发布', 'Console publishing'], flag(data.sitePublication)],
		[['发布服务', 'Publisher worker'], flag(data.publisherEnabled)],
		[['Console 版本', 'Console deployment'], mono(data.consoleVersion?.slice(0, 18))],
		[['Publisher 版本', 'Publisher deployment'], mono(data.publisherVersion?.slice(0, 18))],
	];

	const grid = el('div', '', 'sync-grid');
	for (const [label, valueNode] of cards) {
		const card = el('div', '', 'sync-card');
		card.append(el('span', label, 'sync-card__label'), valueNode);
		grid.append(card);
	}
	c.workspace.append(grid);
}
