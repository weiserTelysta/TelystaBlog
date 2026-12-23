import { comments } from './comments.js';
import { bind, el, button, field, word, ask } from './ui.js';
import { authError } from './auth-copy.js';
const roles = {
	viewer: ['普通用户', 'Reader'],
	member: ['正式用户', 'Contributor'],
	superuser: ['超级用户', 'Moderator'],
	admin: ['超级管理员', 'Site owner']
};
const roleTiers = [
	['viewer', ['普通用户', 'Reader'], ['自行注册获得。可浏览公开页面、参与评论与文段称赞；不可在线阅读或下载电子书原文件。', 'Default on registration. Can browse public pages and join discussions; cannot read online or download ebook files.']],
	['member', ['正式用户', 'Contributor'], ['由站主授予。开通全站公开书室在线阅读与原文件下载，并可上传维护个人资料。', 'Granted by owner. Unlocks online reading & file downloads across the public library, plus uploads.']],
	['superuser', ['超级用户', 'Moderator'], ['由站主授予。拥有正式用户全部权限，并可审核他人上传与管理社区评论。', 'Granted by owner. Includes full member library access plus upload & comment moderation.']],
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
		c.tell(authError(error));
	}
}
async function users(c) {
	const guide = el('section', '', 'console-panel role-tiers-panel');
	guide.append(el('h2', ['用户分级与书室权限说明', 'User Tiers & Library Access']));
	const tierGrid = el('dl', '', 'role-tiers-grid');
	for (const [, name, desc] of roleTiers) {
		const item = el('div', '', 'role-tier-item');
		item.append(el('dt', name), el('dd', desc));
		tierGrid.append(item);
	}
	guide.append(tierGrid);

	const filterForm = el('form', '', 'list-toolbar user-filter-bar');
	const queryInput = el('input');
	queryInput.type = 'search';
	queryInput.maxLength = 100;
	bind(queryInput, ['按邮箱、用户名或昵称查找', 'Search email, username, or name'], 'placeholder');
	bind(queryInput, ['搜索用户', 'Search users'], 'aria-label');
	const roleFilter = el('select');
	bind(roleFilter, ['按角色筛选', 'Filter by role'], 'aria-label');
	for (const [value, label] of [['', ['全部角色', 'All roles']], ...Object.entries(roles)]) {
		const opt = el('option', label);
		opt.value = value;
		roleFilter.append(opt);
	}
	const statusFilter = el('select');
	bind(statusFilter, ['按状态筛选', 'Filter by status'], 'aria-label');
	for (const [value, label] of [['', ['全部状态', 'All statuses']], ['active', ['正常', 'Active']], ['suspended', ['停用', 'Suspended']]]) {
		const opt = el('option', label);
		opt.value = value;
		statusFilter.append(opt);
	}
	const searchBtn = button(['筛选', 'Filter'], () => {});
	searchBtn.type = 'submit';
	filterForm.append(queryInput, roleFilter, statusFilter, searchBtn);

	const summary = el('p', '', 'user-list-summary small muted');
	const listHost = el('div');
	c.workspace.append(guide, filterForm, summary, listHost);

	let currentPage = 1;
	async function load(page = 1) {
		currentPage = page;
		const params = new URLSearchParams({ page: String(page) });
		if (queryInput.value.trim()) params.set('q', queryInput.value.trim());
		if (roleFilter.value) params.set('role', roleFilter.value);
		if (statusFilter.value) params.set('status', statusFilter.value);
		const data = await c.api(`users?${params}`);
		if (!c.current()) return;
		bind(summary, [
			`共 ${data.total} 位账户 · 第 ${data.page} 页`,
			`${data.total} account(s) · Page ${data.page}`
		]);
		const list = el('ul', '', 'records user-list');
		if (!data.records.length) {
			listHost.replaceChildren(el('p', ['没有符合条件的账户。', 'No matching accounts.'], 'empty'));
			return;
		}
		for (const user of data.records) {
			const row = el('li'),
				copy = el('div');
			const head = el('div', '', 'user-row-head');
			head.append(
				el(
					'span',
					user.displayName || user.username || user.email,
					'record-title'
				),
				el('span', roles[user.role] || user.role, `user-badge user-badge--role-${user.role}`)
			);
			const metaParts = [user.email];
			if (user.username) metaParts.push(`@${user.username}`);
			copy.append(head, el('span', metaParts.join(' · '), 'record-meta'));

			const badges = el('div', '', 'user-badges');
			if (user.status === 'suspended') {
				badges.append(el('span', ['已停用', 'Suspended'], 'user-badge user-badge--muted'));
			} else if (user.libraryAccess || user.restrictedAccess || user.role !== 'viewer') {
				badges.append(el('span', ['公开书室阅读与下载', 'Library read & download'], 'user-badge user-badge--granted'));
			} else {
				badges.append(el('span', ['仅评论 · 无书室阅读下载权', 'Comments only · No library access'], 'user-badge user-badge--locked'));
			}
			if (user.restrictedAccess && user.status !== 'suspended') {
				badges.append(el('span', ['受邀私密内容', 'Invited private content'], 'user-badge user-badge--private'));
			}
			copy.append(badges);
			row.append(copy);

			if (user.role === 'admin')
				row.append(el('span', ['站主全权限（固定）', 'Owner full access (fixed)'], 'small muted'));
			else {
				const form = el('form', '', 'record-actions'),
					role = el('select'),
					status = el('select'),
					grant = el('input');
				grant.type = 'checkbox';
				grant.checked = user.restrictedAccess === true;
				for (const [value, label] of Object.entries(roles)) {
					if (value === 'admin') continue;
					const option = el('option', label);
					option.value = value;
					role.append(option);
				}
				role.value = user.role;
				for (const [value, label] of [
					['active', ['正常', 'Active']],
					['suspended', ['停用', 'Suspended']]
				]) {
					const option = el('option', label);
					option.value = value;
					status.append(option);
				}
				status.value = user.status;
				const save = button(['保存权限', 'Save access'], () => {});
				save.type = 'submit';
				form.append(
					field(['角色（正式及以上可阅读/下载公开书室）', 'Role (Contributor+ unlocks library)'], role),
					field(['状态', 'Status'], status),
					field(['允许受邀私密内容', 'Allow invited private content'], grant),
					button(['登录设备', 'Login devices'], () => {
						c.workspace.replaceChildren(el('h1', ['登录设备', 'Login devices']));
						void devices(c, user.id);
					}),
					save
				);
				form.addEventListener('submit', async (event) => {
					event.preventDefault();
					if (
						!(await ask([
							'更新权限并退出该用户的现有登录？',
							'Update access and sign this user out of all devices?'
						]))
					)
						return;
					save.disabled = true;
					await run(
						c,
						async () => {
							await c.api('users/' + user.id, {
								method: 'PATCH',
								body: JSON.stringify({
									role: role.value,
									status: status.value,
									restrictedAccess: grant.checked
								})
							});
							await load(currentPage);
							c.tell(['已更新用户权限，对方重新登录后生效。', 'Access updated. Takes effect on next sign-in.']);
						}
					);
					save.disabled = false;
				});
				row.append(form);
			}
			list.append(row);
		}
		const pageCount = Math.max(1, Math.ceil((data.total || 0) / (data.pageSize || 25)));
		if (pageCount > 1) {
			const pager = el('nav', '', 'pagination');
			const prev = button(['上一页', 'Previous'], () => void load(currentPage - 1));
			prev.disabled = currentPage <= 1;
			const next = button(['下一页', 'Next'], () => void load(currentPage + 1));
			next.disabled = currentPage >= pageCount;
			pager.append(prev, el('span', `${currentPage} / ${pageCount}`), next);
			listHost.replaceChildren(list, pager);
		} else {
			listHost.replaceChildren(list);
		}
	}

	filterForm.addEventListener('submit', (event) => { event.preventDefault(); void load(1); });
	roleFilter.addEventListener('change', () => { void load(1); });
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
		['gallery', ['画廊资料', 'Gallery entries']],
		['score', ['简谱', 'Scores']],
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

async function syncStatus(c){
 const data=await c.api('management/sync');
 if(!c.current())return;
 const list=el('ul','','records');
 const unknown=['待核对','Unknown'];
 const flag=v=>v==null?unknown:v?['已开启','Enabled']:['未开启','Disabled'];
 const match=v=>v==null?unknown:v?['一致','Match']:['有差异','Different'];
 const rows=[
  [['GitHub 主分支','GitHub main'],data.main?.slice(0,12)],
  [['Cloudflare 正式首页','Cloudflare homepage'],data.production?.slice(0,12)],
  [['文章同步至','Article sync cursor'],data.cursor?.slice(0,12)],
  [['首页配置 · Git / 正式站 / D1','Homepage · Git / production / D1'],match(data.displayMatch)],
  [['配置版本 · 工作稿 / 上线记录','Settings · draft / last verified'],data.draft+' / '+data.live],
  [['发布进行中','Active releases'],String(data.active)],
  [['文章待核对 / 冲突','Pending articles / conflicts'],data.pending+' / '+data.conflicts],
  [['Console 版本','Console version'],data.consoleVersion],
  [['Publisher 版本','Publisher version'],data.publisherVersion],
  [['网页发布','Console publishing'],flag(data.sitePublication)],
  [['发布服务','Publisher'],flag(data.publisherEnabled)],
  [['个人电脑','Personal checkout'],['本机未报告','Not reported']]
 ];
 for(const [label,value] of rows){
  const item=el('li');
  item.append(el('span',label),el('strong',value||unknown));
  list.append(item);
 }
 c.workspace.append(button(['重新核对','Check again'],()=>c.navigate('sync',true)),list);
}
