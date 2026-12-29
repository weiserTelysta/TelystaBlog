import { comments } from './comments.js';
import {
	ask,
	bind,
	button,
	buttonWithIcon,
	el,
	field,
	icon,
	openDrawer,
	renderPagination,
	toggleSwitch,
	word,
} from './ui.js';
import { authError } from './auth-copy.js';

const roles = {
	viewer: ['普通用户', 'Reader'],
	member: ['正式用户', 'Contributor'],
	superuser: ['超级用户', 'Moderator'],
	admin: ['超级管理员', 'Site owner'],
};
const roleTiers = [
	['viewer', ['普通用户', 'Reader'], ['自行注册获得。可浏览公开页面、参与评论与文段称赞；不可在线阅读或下载电子书原文件。', 'Default on registration. Can browse public pages and join discussions; cannot read online or download ebook files.']],
	['member', ['正式用户', 'Member'], ['由站主授予。开通全站公开书室在线阅读与原文件下载；不可上传资料。', 'Granted by owner. Unlocks online reading & file downloads across the public library; cannot upload files.']],
	['superuser', ['超级用户', 'Moderator'], ['由站主授予。拥有正式用户全部权限，并可上传资料、审核上传与管理社区评论。', 'Granted by owner. Includes full member library access plus file uploads, upload review & comment moderation.']],
	['restricted', ['受邀私密内容（独立开关）', 'Invited private content (separate switch)'], ['额外开放受保护私密书目（/library/invited/）与受保护文章；提升角色不会自动授予。', 'Separately unlocks protected private books (/library/invited/) and protected posts; never granted automatically by role.']],
];

const AUDIT_LABELS = {
	'documents.save': ['保存内容草稿', 'Content draft saved'],
	'documents.create': ['新建文章', 'Article created'],
	'documents.publish': ['发布文章', 'Article published'],
	'documents.restore': ['恢复历史版本', 'Revision restored'],
	'series.update': ['更新文章系列', 'Series updated'],
	'site_display.update': ['更新首页消息与导航', 'Homepage display updated'],
	'site_display.publish': ['发布首页消息与导航', 'Homepage display published'],
	'auth.owner.initialize': ['完成站主设置', 'Owner setup completed'],
	'auth.login': ['登录账户', 'Signed in'],
	'auth.login.password': ['密码登录', 'Signed in with password'],
	'auth.login.totp': ['两步验证登录', 'Signed in with 2FA'],
	'auth.login.recovery': ['恢复码登录', 'Signed in with recovery code'],
	'auth.register': ['注册新账户', 'Account registered'],
	'auth.password.change': ['修改密码', 'Password changed'],
	'auth.password.reset': ['重置密码', 'Password reset'],
	'auth.2fa.enabled': ['开启两步验证', 'Enabled 2FA'],
	'auth.2fa.disabled': ['关闭两步验证', 'Disabled 2FA'],
	'auth.2fa.recovery.regenerated': ['重置两步验证恢复码', 'Regenerated 2FA recovery codes'],
	'auth.logout': ['退出登录', 'Signed out'],
	'profile.update': ['更新个人资料', 'Profile updated'],
	'profile.avatar.update': ['更新头像', 'Avatar updated'],
	'profile.avatar.delete': ['移除头像', 'Avatar removed'],
	'users.update': ['更新用户权限', 'User access updated'],
	'sessions.revoke': ['注销登录设备', 'Session revoked'],
	'uploads.create': ['上传资料', 'File uploaded'],
	'uploads.review': ['审核上传资料', 'Upload reviewed'],
	'comments.update': ['管理评论状态', 'Comment moderated'],
	'comments.delete': ['删除评论', 'Comment deleted'],
	'link_exchange.accepted': ['通过友链申请', 'Link exchange accepted'],
	'link_exchange.rejected': ['拒绝友链申请', 'Link exchange rejected'],
	'link_exchange.pending': ['友链申请恢复待处理', 'Link exchange reopened'],
};

function describeAuditAction(action) {
	if (AUDIT_LABELS[action]) return AUDIT_LABELS[action];
	if (action?.startsWith('backup.')) {
		const scope = action.slice('backup.'.length);
		return [`导出数据备份（${scope}）`, `Exported backup (${scope})`];
	}
	return [action || '管理操作', action || 'Management action'];
}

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
		['suspended', ['停用', 'Suspended']],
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
		const pill = button(
			label,
			() => {
				if (selectedRole === value) return;
				selectedRole = value;
				for (const { btn, key } of pillButtons) {
					btn.classList.toggle('is-active', key === selectedRole);
					btn.setAttribute('aria-pressed', String(key === selectedRole));
				}
				void load(1);
			},
			'filter-pill' + (value === '' ? ' is-active' : ''),
		);
		pill.setAttribute('aria-pressed', String(value === ''));
		pillButtons.push({ btn: pill, key: value });
		rolePills.append(pill);
	}

	toolbar.append(searchRow, rolePills);
	const listHost = el('div', '', 'users-list-host');
	c.workspace.append(guide, toolbar, listHost);

	let currentPage = 1;
	let pageSize = 10;
	let requestSeq = 0;
	let searchDebounce;

	async function patchUser(targetUser, patch, onSuccess) {
		const res = await c.api('users/' + targetUser.id, {
			method: 'PATCH',
			body: JSON.stringify(patch),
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
					el('dt', ['最近登录', 'Last sign-in']), el('dd', formatTimestamp(userState.lastLoginAt)),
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
									`Suspend "${userState.displayName || userState.email}" and sign them out of all devices?`,
								]);
								if (!ok) return;
							}
							toggleStatusBtn.disabled = true;
							try {
								await patchUser(userState, { status: nextStatus }, (res) => {
									syncRow();
									bind(statusVal, userState.status === 'suspended' ? ['已停用', 'Suspended'] : ['正常', 'Active']);
									bind(
										toggleStatusBtn,
										userState.status === 'suspended' ? ['恢复账号', 'Reactivate account'] : ['停用账号', 'Suspend account'],
									);
									toggleStatusBtn.className = userState.status === 'suspended' ? 'secondary' : 'danger-button';
									const mailZh = res.notified ? '，已邮件通知对方。' : '。';
									const mailEn = res.notified ? ' Email notice sent.' : '';
									c.tell(
										userState.status === 'suspended'
											? [`已停用该账户并撤销全部会话${mailZh}`, `Account suspended and sessions revoked.${mailEn}`]
											: [`已恢复该账户${mailZh}`, `Account reactivated.${mailEn}`],
										'success',
									);
								});
								if (userState.status === 'suspended') await loadDevices();
							} catch (error) {
								c.tell(authError(error), 'error');
							} finally {
								toggleStatusBtn.disabled = false;
							}
						},
						userState.status === 'suspended' ? 'secondary' : 'danger-button',
					);
					statusActions.append(toggleStatusBtn);
					metaCard.append(statusActions);
				}

				const devicesSection = el('section', '', 'drawer-section');
				const devicesHead = el('div', '', 'drawer-section__head');
				devicesHead.append(el('h3', ['登录设备', 'Active devices'], 'drawer-section__title'));
				const revokeAllBtn = button(
					['全部下线', 'Sign out all'],
					async () => {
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
					},
					'danger-button',
				);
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
								: ['保持登录', 'Persistent'];
							info.append(
								el('span', record.user_agent || ['未知设备', 'Unknown device'], 'drawer-device-item__ua'),
								el('span', () => `${word(kindLabel)} · ${word(['有效期至', 'Expires'])} ${expiry}`, 'small muted'),
							);
							const kick = button(
								['下线', 'Revoke'],
								async () => {
									kick.disabled = true;
									try {
										await c.api('sessions/' + record.id, { method: 'DELETE' });
										c.tell(['已退出该设备。', 'Device signed out.'], 'success');
										await loadDevices();
									} catch (error) {
										c.tell(authError(error), 'error');
										kick.disabled = false;
									}
								},
								'secondary',
							);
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
			},
		});
	}

	function renderUserTr(user) {
		const tr = el('tr');

		const tdUser = el('td');
		const userCell = el('div', '', 'user-cell');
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
		const metaBox = el('div', '', 'user-cell__meta');
		const subParts = [user.email];
		if (user.username) subParts.push(`@${user.username}`);
		metaBox.append(
			el('span', user.displayName || user.username || user.email, 'user-cell__name'),
			el('span', subParts.join(' · '), 'user-cell__sub'),
		);
		userCell.append(avatar, metaBox);
		tdUser.append(userCell);

		const tdRole = el('td');
		const tdPerm = el('td');
		const permCell = el('div', '', 'perm-cell');
		const statusPill = el('span', '', 'status-badge');
		const tdActions = el('td', '', 'col-actions');

		let roleSelect = null;
		let restrictedToggle = null;

		function syncRow() {
			tr.classList.toggle('is-suspended', user.status === 'suspended');
			if (user.status === 'suspended') {
				bind(statusPill, ['已停用', 'Suspended']);
				statusPill.className = 'status-badge status-badge--danger';
			} else if (user.libraryAccess || user.restrictedAccess || user.role !== 'viewer') {
				bind(statusPill, ['公开书室', 'Library access']);
				statusPill.className = 'status-badge status-badge--ok';
			} else {
				bind(statusPill, ['仅评论', 'Comments only']);
				statusPill.className = 'status-badge';
			}
			if (roleSelect) roleSelect.value = user.role;
			if (restrictedToggle) restrictedToggle.input.checked = user.restrictedAccess === true;
		}

		if (user.role === 'admin') {
			tdRole.append(el('span', ['超级管理员', 'Site owner'], 'status-badge status-badge--ok'));
			permCell.append(statusPill, el('span', ['全权限（固定）', 'Owner (fixed)'], 'status-badge'));
			tdActions.append(el('span', '—', 'small muted'));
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
					const mailZh = res.notified ? '，已邮件通知对方。' : '。';
					const mailEn = res.notified ? ' Email notice sent.' : '';
					c.tell(
						res.sessionsRevoked
							? [`已将 ${user.displayName || user.email} 调整为「${roleLabel}」并退出其现有登录${mailZh}`, `Updated to ${roleLabel} and revoked sessions.${mailEn}`]
							: [`已将 ${user.displayName || user.email} 升级为「${roleLabel}」，立即生效${mailZh}`, `Upgraded to ${roleLabel}. Effective immediately.${mailEn}`],
						'success',
					);
				} catch (error) {
					roleSelect.value = previous;
					c.tell(authError(error), 'error');
				} finally {
					roleSelect.disabled = false;
				}
			});
			tdRole.append(roleSelect);

			restrictedToggle = toggleSwitch({
				label: ['受邀私密', 'Private'],
				checked: user.restrictedAccess === true,
				onChange: async (checked, input) => {
					input.disabled = true;
					try {
						const res = await patchUser(user, { restrictedAccess: checked }, syncRow);
						const mailZh = res.notified ? '，已邮件通知对方。' : '。';
						const mailEn = res.notified ? ' Email notice sent.' : '';
						c.tell(
							checked
								? [`已开通受邀私密藏书访问，立即生效${mailZh}`, `Invited private access enabled.${mailEn}`]
								: res.sessionsRevoked
									? [`已收回受邀私密权限并退出对方登录${mailZh}`, `Private access revoked and sessions cleared.${mailEn}`]
									: [`已收回受邀私密权限${mailZh}`, `Private access revoked.${mailEn}`],
							'success',
						);
					} catch (error) {
						input.checked = !checked;
						c.tell(authError(error), 'error');
					} finally {
						input.disabled = false;
					}
				},
			});
			permCell.append(statusPill, restrictedToggle.root);

			const detailsBtn = buttonWithIcon('sliders', ['详情与设备', 'Details'], () => openUserDrawer(user, syncRow), 'secondary');
			tdActions.append(detailsBtn);
		}

		tdPerm.append(permCell);
		syncRow();
		tr.append(tdUser, tdRole, tdPerm, tdActions);
		return tr;
	}

	async function load(page = 1) {
		currentPage = page;
		const seq = ++requestSeq;
		const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
		if (queryInput.value.trim()) params.set('q', queryInput.value.trim());
		if (selectedRole) params.set('role', selectedRole);
		if (statusFilter.value) params.set('status', statusFilter.value);
		const data = await c.api(`users?${params}`);
		if (!c.current() || seq !== requestSeq) return;
		bind(summary, [`共 ${data.total} 位账户`, `${data.total} account(s)`]);
		if (!data.records.length) {
			listHost.replaceChildren(el('p', ['没有符合条件的账户。', 'No matching accounts.'], 'empty'));
			return;
		}
		const tableWrap = el('div', '', 'console-table-wrap');
		const table = el('table', '', 'console-table');
		const thead = el('thead');
		const headRow = el('tr');
		for (const [label, cls] of [
			[['用户', 'User'], ''],
			[['角色', 'Role'], ''],
			[['书室与私密权限', 'Library & private access'], ''],
			[['操作', 'Actions'], 'col-actions'],
		]) {
			const th = el('th', label, cls);
			th.scope = 'col';
			headRow.append(th);
		}
		thead.append(headRow);
		const tbody = el('tbody');
		for (const user of data.records) tbody.append(renderUserTr(user));
		table.append(thead, tbody);
		tableWrap.append(table);

		const pager = renderPagination({
			page: currentPage,
			total: data.total || 0,
			pageSize: data.pageSize || pageSize,
			pageSizeOptions: [10, 20, 50],
			ariaLabel: ['用户分页', 'Users pagination'],
			onChange: (nextPage) => void load(nextPage),
			onPageSizeChange: (nextSize) => {
				pageSize = nextSize;
				void load(1);
			},
		});
		listHost.replaceChildren(...(pager ? [tableWrap, pager] : [tableWrap]));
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
	const records = await c.api(target ? 'users/' + target + '/sessions' : 'sessions');
	if (!c.current()) return;
	if (target) {
		const bar = el('div', '', 'workspace-actions');
		bar.append(
			buttonWithIcon('chevronLeft', ['返回用户列表', 'Back to users'], () => c.navigate('users'), 'secondary'),
			button(
				['退出该用户全部登录', 'Sign out all devices'],
				async () => {
					if (await ask(['确定退出该用户的全部登录？', 'Sign this user out of every device?']))
						await run(c, () => c.api('users/' + target + '/sessions', { method: 'DELETE' }), 'users');
				},
				'danger-button',
			),
		);
		c.workspace.append(bar);
	} else if (records.length > 1) {
		const bar = el('div', '', 'workspace-actions');
		bar.append(
			button(
				['退出其他全部设备', 'Sign out all other devices'],
				async () => {
					if (await ask(['确定退出除当前设备外的全部登录？', 'Sign out of every other device?']))
						await run(c, () => c.api('sessions', { method: 'DELETE' }), 'sessions');
				},
				'danger-button',
			),
		);
		c.workspace.append(bar);
	}

	const host = el('div');
	c.workspace.append(host);
	let page = 1;
	const pageSize = 10;

	function renderPage() {
		const list = el('ul', '', 'records');
		const slice = records.slice((page - 1) * pageSize, page * pageSize);
		for (const record of slice) {
			const row = el('li'),
				copy = el('div');
			const expiry = record.expires_at ? new Date(record.expires_at * 1000).toLocaleDateString() : '';
			const kindLabel = record.persistent === false
				? ['本次会话', 'Browser session']
				: ['保持登录', 'Persistent session'];
			const titleRow = el('div', '', 'user-row-head');
			titleRow.append(
				el('span', record.current ? ['当前设备', 'This device'] : ['其他设备', 'Other device'], 'record-title'),
				el('span', kindLabel, record.current ? 'status-badge status-badge--ok' : 'status-badge'),
			);
			copy.append(
				titleRow,
				el('span', () => `${record.user_agent || ''} · ${word(['有效期至', 'Expires'])} ${expiry}`, 'record-meta'),
			);
			row.append(
				copy,
				button(
					['退出此登录', 'Sign out device'],
					async () => {
						if (!(await ask(['确定退出这台设备的登录？', 'Sign out this device?']))) return;
						await run(
							c,
							async () => {
								await c.api('sessions/' + record.id, { method: 'DELETE' });
								if (record.current) location.reload();
							},
							target ? 'users' : 'sessions',
						);
					},
					'danger-button',
				),
			);
			list.append(row);
		}
		if (!records.length) list.append(el('li', ['没有活动登录。', 'No active devices.'], 'empty'));
		const pager = records.length > pageSize
			? renderPagination({
					page,
					total: records.length,
					pageSize,
					pageSizeOptions: [],
					ariaLabel: ['登录设备分页', 'Devices pagination'],
					onChange: (next) => {
						page = next;
						renderPage();
					},
				})
			: null;
		host.replaceChildren(...(pager ? [list, pager] : [list]));
	}
	renderPage();
}

async function uploads(c) {
	const records = await c.api('uploads');
	if (!c.current()) return;
	const file = el('input');
	file.type = 'file';
	file.accept = '.epub,.pdf,.mobi,.azw3,.png,.jpg,.jpeg,.webp';
	const form = el('form', '', 'upload-form'),
		send = buttonWithIcon('upload', ['上传文件', 'Upload file'], null, 'primary');
	send.type = 'submit';
	form.append(
		field(['选择电子书或图片', 'Choose a book or image'], file, [
			'电子书最大90 MB，图片最大16 MB。上传先进入私人待审核区。',
			'Books up to 90 MB; images up to 16 MB. Uploads enter private review first.',
		]),
		send,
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
				await c.api('uploads?filename=' + encodeURIComponent(selected.name), {
					method: 'PUT',
					headers: { 'Content-Type': selected.type || 'application/octet-stream' },
					body: selected,
				});
			},
			'uploads',
		);
		send.disabled = false;
	});
	c.workspace.append(form);
	const states = {
		pending: ['待审核', 'Awaiting review'],
		approved: ['已通过', 'Approved'],
		rejected: ['已退回', 'Returned'],
	};
	const list = el('ul', '', 'records');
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
				() => `${(record.bytes / 1048576).toFixed(1)} MB · ${word(states[record.review_state] || states.pending)}`,
				'record-meta',
			),
		);
		const controls = el('div', '', 'record-actions'),
			download = el('a', '', 'button-link');
		download.href = './api/uploads/' + record.id + '/content';
		download.append(icon('download'), el('span', ['下载', 'Download']));
		controls.append(download);
		if (record.owner_id === c.user.id || c.user.role === 'admin')
			controls.append(button(['编辑资料', 'Edit details'], () => editUpload(c, record, metadata), 'secondary'));
		if (c.user.role === 'admin' || (c.user.role === 'superuser' && record.owner_id !== c.user.id))
			for (const [state, label, cls] of [
				['approved', ['通过', 'Approve'], 'secondary'],
				['rejected', ['退回', 'Return'], 'danger-button'],
			])
				controls.append(
					button(
						label,
						async () => {
							const self = record.owner_id === c.user.id;
							if (
								!(await ask(
									self
										? ['确认审核自己的上传？此操作会单独记录。', 'Review your own upload? This action is recorded separately.']
										: ['更新审核结果？通过不会直接公开文件。', 'Update the review result? Approval does not publish the file.'],
								))
							)
								return;
							await run(
								c,
								() =>
									c.api('uploads/' + record.id, {
										method: 'PATCH',
										body: JSON.stringify({ review: state, overrideSelfReview: self }),
									}),
								'uploads',
							);
						},
						cls,
					),
				);
		row.append(copy, controls);
		list.append(row);
	}
	if (!records.length)
		list.append(el('li', ['还没有上传资料。请选择文件开始。', 'No uploads yet. Choose a file to begin.'], 'empty'));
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
		[['简介', 'Description'], description],
	]) {
		node.addEventListener('input', () => c.dirty(true));
		form.append(field(label, node));
	}
	const save = button(['保存资料', 'Save details'], null, 'primary');
	save.type = 'submit';
	const uploadActions = el('div', '', 'form-actions');
	uploadActions.append(save, button(['返回列表', 'Back to uploads'], () => c.navigate('uploads'), 'secondary'));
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
							authors: authors.value.split('、').map((value) => value.trim()).filter(Boolean),
							description: description.value,
						},
					}),
				});
				c.dirty(false);
			},
			'uploads',
		);
		save.disabled = false;
	});
	c.workspace.append(form);
}

async function activity(c) {
	const toolbar = el('div', '', 'users-toolbar');
	const filterRow = el('form', '', 'users-toolbar__row');
	const searchWrap = el('div', '', 'search-input-wrap');
	const searchGlyph = el('span', '', 'search-input-wrap__icon');
	searchGlyph.append(icon('search'));
	const queryInput = el('input', '', 'search-input');
	queryInput.type = 'search';
	queryInput.maxLength = 100;
	bind(queryInput, ['按事件、对象编号或操作人搜索…', 'Search action, target ID, or actor…'], 'placeholder');
	bind(queryInput, ['搜索操作记录', 'Search activity'], 'aria-label');
	searchWrap.append(searchGlyph, queryInput);

	const categorySelect = el('select', '', 'compact-select');
	bind(categorySelect, ['按类型筛选', 'Filter by category'], 'aria-label');
	for (const [value, label] of [
		['', ['全部类型', 'All actions']],
		['auth', ['登录与安全', 'Auth & 2FA']],
		['documents', ['内容与文章', 'Content & articles']],
		['users', ['用户与权限', 'Users & access']],
		['link_exchange', ['友链申请', 'Link exchange']],
		['site_display', ['首页与导航', 'Homepage & nav']],
		['backup', ['数据备份', 'Backups']],
		['uploads', ['上传资料', 'Uploads']],
	]) {
		const opt = el('option', label);
		opt.value = value;
		categorySelect.append(opt);
	}

	const summary = el('span', '', 'users-toolbar__count');
	filterRow.append(searchWrap, categorySelect, summary);
	toolbar.append(filterRow);

	const host = el('div', '', 'audit-list-host');
	c.workspace.append(toolbar, host);

	let currentPage = 1;
	let pageSize = 15;
	let reqSeq = 0;
	let debounce;

	function openAuditDrawer(record) {
		const actionLabel = describeAuditAction(record.action);
		openDrawer({
			title: actionLabel,
			subtitle: formatTimestamp(record.created_at),
			render(body) {
				const sec = el('section', '', 'drawer-section');
				sec.append(el('h3', ['审计记录详情', 'Audit event details'], 'drawer-section__title'));
				const dl = el('dl', '', 'drawer-meta');
				const actor = record.display_name
					? `${record.display_name}${record.email ? ` (${record.email})` : ''}`
					: record.email || record.username || word(['系统', 'System']);
				dl.append(
					el('dt', ['事件名称', 'Event']), el('dd', actionLabel),
					el('dt', ['事件代码', 'Action code']), el('dd', el('code', record.action || '—', 'sync-mono')),
					el('dt', ['操作人', 'Actor']), el('dd', actor),
					el('dt', ['目标对象', 'Target ID']), el('dd', el('code', record.target_id || '—', 'sync-mono')),
					el('dt', ['发生时间', 'Timestamp']), el('dd', formatTimestamp(record.created_at)),
				);
				sec.append(dl);
				body.append(sec);
			},
		});
	}

	async function load(page = 1) {
		currentPage = page;
		const seq = ++reqSeq;
		const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
		if (categorySelect.value) params.set('action', categorySelect.value);
		if (queryInput.value.trim()) params.set('q', queryInput.value.trim());
		const data = await c.api(`audit?${params}`);
		if (!c.current() || seq !== reqSeq) return;

		const records = Array.isArray(data) ? data : data.records || [];
		const total = Array.isArray(data) ? records.length : Number(data.total || 0);
		bind(summary, [`共 ${total} 条记录`, `${total} event(s)`]);

		if (!records.length) {
			host.replaceChildren(el('p', ['还没有符合条件的操作记录。', 'No matching activity records.'], 'empty'));
			return;
		}

		const wrap = el('div', '', 'console-table-wrap');
		const table = el('table', '', 'console-table');
		const thead = el('thead');
		const headRow = el('tr');
		for (const [label, cls] of [
			[['操作事件', 'Event'], ''],
			[['操作人', 'Actor'], ''],
			[['对象编号', 'Target'], ''],
			[['时间', 'Time'], ''],
			[['操作', 'Details'], 'col-actions'],
		]) {
			const th = el('th', label, cls);
			th.scope = 'col';
			headRow.append(th);
		}
		thead.append(headRow);

		const tbody = el('tbody');
		for (const record of records) {
			const tr = el('tr');
			const tdAction = el('td');
			const actionCell = el('div', '', 'audit-action-cell');
			actionCell.append(
				el('span', describeAuditAction(record.action), 'user-cell__name'),
				el('span', record.action || '', 'audit-action-code'),
			);
			tdAction.append(actionCell);

			const actorText = record.display_name || record.username || record.email || '—';
			const tdActor = el('td', actorText);
			const tdTarget = el('td');
			tdTarget.append(el('span', record.target_id || '—', 'audit-target-code'));
			const tdTime = el('td', formatTimestamp(record.created_at), 'audit-time');
			const tdOps = el('td', '', 'col-actions');
			tdOps.append(buttonWithIcon('info', ['详情', 'Details'], () => openAuditDrawer(record), 'secondary'));

			tr.append(tdAction, tdActor, tdTarget, tdTime, tdOps);
			tbody.append(tr);
		}
		table.append(thead, tbody);
		wrap.append(table);

		const pager = renderPagination({
			page: currentPage,
			total,
			pageSize,
			pageSizeOptions: [15, 30, 50],
			ariaLabel: ['操作记录分页', 'Activity pagination'],
			onChange: (next) => void load(next),
			onPageSizeChange: (nextSize) => {
				pageSize = nextSize;
				void load(1);
			},
		});
		host.replaceChildren(...(pager ? [wrap, pager] : [wrap]));
	}

	filterRow.addEventListener('submit', (event) => {
		event.preventDefault();
		clearTimeout(debounce);
		void load(1);
	});
	queryInput.addEventListener('input', () => {
		clearTimeout(debounce);
		debounce = setTimeout(() => { void load(1); }, 300);
	});
	categorySelect.addEventListener('change', () => { void load(1); });
	await load(1);
}

function backups(c) {
	c.workspace.append(
		el(
			'p',
			[
				'下载所选类型的内容、历史版本及清单。电子书与图片原文件需从对象存储另行备份；请将下载的数据保存在私人位置。',
				'Download content, history and manifests by type. Back up original book and image files separately from storage. Keep downloaded data private.',
			],
			'backup-help',
		),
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
		['audit', ['操作记录', 'Activity']],
	]) {
		const row = el('li');
		const link = el('a', '', 'button-link');
		link.href = './api/export?type=' + type;
		link.append(icon('download'), el('span', ['下载备份', 'Download backup']));
		row.append(el('span', label, 'record-title'), link);
		list.append(row);
	}
	c.workspace.append(list);
}

async function syncStatus(c) {
	const data = await c.api('management/sync');
	if (!c.current()) return;

	const existingH1 = c.workspace.querySelector('h1');
	const head = el('div', '', 'workspace-heading');
	const refreshBtn = buttonWithIcon('refresh', ['重新核对', 'Check again'], () => c.navigate('sync', true), 'secondary');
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
	for (const [label, value] of cards) {
		const card = el('div', '', 'sync-card');
		card.append(el('span', label, 'sync-card__label'), value);
		grid.append(card);
	}
	c.workspace.append(grid);
}
