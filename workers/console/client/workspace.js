import { commentReturnTo } from './returnTo.js';
import { initAuthentication } from './auth.js';
import { authError } from './auth-copy.js';
import {
	el,
	button,
	buttonWithIcon,
	bind,
	word,
	locale,
	setLocale,
	field,
	ask,
	icon,
	renderPagination,
	toast
} from './ui.js';
import { createConsoleApi } from './console-api.js';
import { mountAccountMenu } from './account-menu.js';
import { DISCUSSION_AUTH_PARAM, DISCUSSION_AUTH_COMPLETE, DISCUSSION_AUTH_CANCEL } from '../../../shared/contracts/discussionAuth';
import { broadcastAuthEvent, subscribeAuthEvent } from '../../../shared/authBroadcast';
const $ = (selector) => document.querySelector(selector),
	embeddedAuth = window.parent !== window && new URLSearchParams(location.search).get(DISCUSSION_AUTH_PARAM) === '1';

function readBootstrap() {
	const node = document.getElementById('console-bootstrap');
	if (!node?.textContent) return null;
	try {
		const parsed = JSON.parse(node.textContent);
		return parsed && typeof parsed === 'object' ? parsed : null;
	} catch {
		return null;
	}
}
const bootstrap = readBootstrap();

if (embeddedAuth) {
	document.documentElement.dataset.discussionAuth = '';
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape') window.parent.postMessage(DISCUSSION_AUTH_CANCEL, location.origin);
	});
}
const names = {
	post: ['文章', 'Articles'],
	series: ['文章系列', 'Series'],
	ebook: ['书室', 'Library'],
	gallery: ['画廊', 'Gallery'],
	score: ['简谱', 'Scores'],
	sync: ['发布与同步','Publishing & sync'],
	display: ['首页消息与导航', 'Updates & navigation'],
	config: ['站点设置', 'Site settings'],
	profile: ['账户设置', 'Account'],
	sessions: ['登录设备', 'Login devices'],
	users: ['用户与权限', 'Users & access'],
	uploads: ['上传资料', 'Uploads'],
	audit: ['操作记录', 'Activity'],
	backup: ['数据备份', 'Backups'],
	comments: ['评论管理', 'Comments'],
	'link-exchange': ['友链申请', 'Link exchange requests'],
};
const roleNames = {
	viewer: ['普通用户', 'Reader'],
	member: ['正式用户', 'Contributor'],
	superuser: ['超级用户', 'Moderator'],
	admin: ['超级管理员', 'Site owner']
};
const navIcons = {
	post: 'file',
	series: 'layers',
	ebook: 'book',
	gallery: 'image',
	score: 'music',
	uploads: 'upload',
	display: 'home',
	sync: 'sync',
	config: 'settings',
	users: 'users',
	audit: 'history',
	backup: 'shield',
	comments: 'comment',
	'link-exchange': 'link',
	profile: 'user',
	sessions: 'device'
};
let user = null,
	active = 'profile',
	dirty = false,
	generation = 0;
const workspace = $('#workspace');
const accountMenu = mountAccountMenu($('#account'));
let viewRequests;

function tell(message, tone = 'info') {
	toast(message, tone);
}

const api = createConsoleApi({ session: () => user, expired: () => endSession(true) });

function endSession(expired = false) {
	user = null;
	generation++;
	viewRequests?.abort();
	dirty = false;
	display();
	authentication.show('login');
	if (expired) {
		$('#login-status').textContent = word(['登录已过期，请重新登录。', 'Your session expired. Sign in again.']);
		$('#identifier').focus();
	}
}

function startView() {
	viewRequests?.abort();
	viewRequests = new AbortController();
	const { signal } = viewRequests;
	const version = ++generation;
	const current = () => version === generation && !!user;
	return {
		current,
		api: (path, options = {}) => api(path,
			!options.method || options.method === 'GET' ? { signal, ...options } : options),
		tell: (message, tone) => { if (current()) tell(message, tone); },
		dirty: (value) => { if (current()) dirty = value; },
	};
}
function display() {
	document.body.removeAttribute('data-boot');
	$('#loading').hidden = true;
	$('#login').hidden = !!user;
	$('#account').hidden = !user;
	document.body.toggleAttribute('data-authenticated', !!user);
	if (!user) {
		accountMenu.close({ focus: false });
		bind($('#identity'), '');
		workspace.replaceChildren();
		$('#navigation').replaceChildren();
		return;
	}
	const identityBox = $('#identity');
	if (identityBox) {
		const existingAvatar = identityBox.previousElementSibling?.classList.contains('sidebar-avatar')
			? identityBox.previousElementSibling
			: null;
		if (existingAvatar) existingAvatar.remove();
		const avatarWrap = el('span', '', 'sidebar-avatar');
		avatarWrap.setAttribute('aria-hidden', 'true');
		if (user.avatarUrl) {
			const img = document.createElement('img');
			img.src = user.avatarUrl;
			img.alt = '';
			avatarWrap.append(img);
		} else {
			const initial = [...(user.displayName || user.username || '·').trim()][0] || '·';
			avatarWrap.append(el('span', initial.toUpperCase()));
		}
		identityBox.before(avatarWrap);
	}
	bind(
		$('#identity'),
		() =>
			`${user.displayName || user.username || ''} · ${word(roleNames[user.role])}`
	);
	const groups = [];
	if (user.role === 'admin')
		groups.push([
			['内容管理', 'Content'],
			['post', 'series', 'ebook']
		]);
	else if (user.role === 'superuser')
		groups.push([['内容管理', 'Content'], ['ebook']]);
	if (user.role === 'admin')
		groups.push([
			['站点管理', 'Site management'],
			['display', 'sync', 'config', 'users', 'audit', 'backup']
		]);
	if (['admin','superuser'].includes(user.role)) {
		groups.push([['社区', 'Community'], user.role === 'admin' ? ['comments', 'link-exchange'] : ['comments']]);
	}
	groups.push([
		['个人账户', 'Account'],
		['profile', 'sessions']
	]);
	$('#navigation').replaceChildren();
	for (const [title, links] of groups) {
		const group = el('div', '', 'nav-group');
		group.append(el('p', title, 'nav-group-title'));
		for (const key of links) {
			const link = el('a', '', 'nav-item');
			link.href = '#' + key;
			const glyph = el('span', '', 'nav-item__icon');
			glyph.append(icon(navIcons[key] || 'file'));
			link.append(glyph, el('span', names[key], 'nav-item__label'));
			if (key === active) link.setAttribute('aria-current', 'page');
			link.addEventListener('click', (event) => {
				event.preventDefault();
				void navigate(key, false, true);
			});
			group.append(link);
		}
		$('#navigation').append(group);
	}
	bind($('#current-task'), groups.find(([, links]) => links.includes(active))?.[0] || '');
	const currentView = $('#current-view');
	if (currentView) bind(currentView, names[active] || '');
	const returnSite = $('#return-site');
	if (returnSite) {
		returnSite.replaceChildren(icon('externalLink'), el('span', ['返回站点', 'Back to site']));
	}
	const langToggle = $('#console-language');
	if (langToggle) {
		langToggle.replaceChildren(icon('globe'), el('span', () => (locale() === 'zh' ? 'English' : '中文')));
	}
}
async function leave() {
	return (
		!dirty ||
		(await ask([
			'尚有未保存的修改，确定离开吗？',
			'Leave without saving your changes?'
		]))
	);
}
async function navigate(key, force = false, focus = false, { push = true } = {}) {
	accountMenu.close({ focus: false });
	if (!force && !(await leave())) return;
	dirty = false;
	active = names[key] ? key : 'profile';
	const view = startView();
	display();
	const targetHash = '#' + active;
	if (push && location.hash !== targetHash) {
		history.pushState({ view: active }, '', targetHash);
	} else {
		history.replaceState({ view: active }, '', targetHash);
	}
	workspace.setAttribute('aria-busy', 'true');
	workspace.replaceChildren(
		el('p', ['正在读取…', 'Loading…'], 'loading-state')
	);
	if (focus) workspace.focus({ preventScroll: true });
	const { current } = view;
	const context = {
		...view,
		workspace,
		user,
		navigate,
		authentication,
		names
	};
	try {
		if (['post', 'ebook', 'gallery', 'score', 'config'].includes(active))
			await documents(active, context);
		else if (active === 'display' && user.role === 'admin') {
			const { renderDisplay } = await import('./site-display.js');
			if (current()) await renderDisplay(context);
		}
		else if (active === 'series') {
			const { renderSeries } = await import('./series.js');
			if (current()) await renderSeries(context);
		}
		else {
			workspace.replaceChildren();
			const heading = el('h1', names[active]);
			workspace.append(heading);
			if (active === 'profile')
				await authentication.profile(
					workspace.appendChild(el('section', '', 'profile-panel')),
					user
				);
			else if (active === 'link-exchange') {
				const { renderLinkExchange } = await import('./link-exchange.js');
				if (current()) await renderLinkExchange(context);
			}
			else {
				const { operations } = await import('./operations.js');
				if (current()) await operations(active, context);
			}
		}
	} catch (error) {
		if (current()) {
			workspace.replaceChildren(
				el('p', authError(error), 'empty'),
				button(['重试', 'Retry'], () => navigate(active, true))
			);
			tell(authError(error), 'error');
		}
	} finally {
		if (current()) workspace.removeAttribute('aria-busy');
	}
}
async function editor(id, kind, section) {
	if (!(await leave())) return;
	dirty = false;
	const view = startView();
	workspace.setAttribute('aria-busy', 'true');
	tell('');
	try {
		const [{ editDocument }, options] = await Promise.all([import('./editor.js'), view.api('editor/options')]);
		if (!view.current()) return;
		await editDocument({
			...view,
			id,
			section,
			workspace,
			options,
			back: () => navigate(kind)
		});
	} catch (error) {
		view.tell(authError(error), 'error');
	} finally {
		if (view.current()) workspace.removeAttribute('aria-busy');
	}
}
async function documents(kind, context) {
	let page = 1,
		pageSize = kind === 'config' ? 100 : 20,
		loading = 0;
	const heading = el('div', '', 'workspace-heading');
	heading.append(el('h1', names[kind]));
	const toolbar = el('form', '', 'list-toolbar');
	toolbar.method = 'get';
	const searchWrap = el('div', '', 'search-input-wrap');
	const searchGlyph = el('span', '', 'search-input-wrap__icon');
	searchGlyph.append(icon('search'));
	const query = el('input', '', 'search-input');
	query.type = 'search';
	query.maxLength = 100;
	bind(query, ['搜索名称', 'Search by name'], 'placeholder');
	bind(query, ['搜索内容', 'Search content'], 'aria-label');
	searchWrap.append(searchGlyph, query);
	const search = button(['搜索', 'Search'], null, 'secondary');
	search.type = 'submit';
	toolbar.append(searchWrap, search);
	const list = el('div', '', 'content-list'),
		pages = el('div', '', 'documents-pager-host');
	const createPanel = el('dialog', '', 'console-confirm create-panel');
	bind(createPanel,['新建文章','New article'],'aria-label');
	let filter='all';
	const tools=el('div');
	tools.append(toolbar);
	if (kind === 'post') {
		heading.append(
			buttonWithIcon(
				'plus',
				['新建文章', 'New article'],
				() => {
					createPanel.showModal();
					title.focus();
				},
				'primary'
			)
		);
		const form = el('form'),
			title = el('input');
		title.required = true;
		title.maxLength = 300;
		const submit = button(['创建草稿', 'Create draft'], null, 'primary');
		submit.type = 'submit';
		const createActions = el('div', '', 'form-actions');
		createActions.append(
			submit,
			button(['取消', 'Cancel'], () => {
				createPanel.close();
			}, 'secondary')
		);
		form.append(
			field(['文章标题', 'Article title'], title),
			createActions
		);
		form.addEventListener('submit', async (event) => {
			event.preventDefault();
			submit.disabled = true;
			try {
				const created = await context.api('documents', {
					method: 'POST',
					body: JSON.stringify({ kind: 'post', title: title.value })
				});
				if (context.current()) await editor(created.id, kind);
			} catch (error) {
				context.tell(authError(error), 'error');
			} finally {
				submit.disabled = false;
			}
		});
		createPanel.append(el('h2',['新建文章','New article']),form);
		tools.className='list-tools';
		list.classList.add('post-list');
		const tabs=el('nav','','task-filters');
		bind(tabs,['筛选文章','Filter posts'],'aria-label');
		for(const [key,label] of Object.entries({all:['全部','All'],draft:['待发布','Drafts'],running:['发布中','Publishing'],attention:['需处理','Attention']})){
			const tab=button(label,()=>{
				filter=key;page=1;
				for(const other of tabs.children) other.setAttribute('aria-pressed',String(other===tab));
				void load();
			});
			tab.setAttribute('aria-pressed',String(key===filter));
			tabs.append(tab);
		}
		tools.prepend(tabs);
	}
	if (kind === 'ebook') {
		let ebookTab = context.user.role === 'admin' ? 'catalog' : 'queue';
		const queueContainer = el('div', '', 'library-queue');
		queueContainer.hidden = ebookTab !== 'queue';
		let queueCount = 0;

		const tabs = el('nav', '', 'section-tabs library-tabs');
		bind(tabs, ['书室视图', 'Library views'], 'aria-label');
		const catalogTabBtn = button(['书目目录', 'Catalog'], () => switchEbookTab('catalog'));
		const queueTabBtn = button(() => queueCount ? `${word(['待入库队列', 'Ingest queue'])} (${queueCount})` : word(['待入库队列', 'Ingest queue']), () => switchEbookTab('queue'));
		if (context.user.role === 'admin') tabs.append(catalogTabBtn, queueTabBtn);
		else tabs.append(queueTabBtn);

		const uploadBtn = buttonWithIcon('upload', ['上传电子书', 'Upload ebook'], async () => {
			const { openEbookUploadDialog } = await import('./library-uploads.js');
			if (!context.current()) return;
			openEbookUploadDialog(context, {
				onUploaded: async () => {
					switchEbookTab('queue');
				},
			});
		}, 'primary');
		heading.append(uploadBtn);

		function switchEbookTab(next) {
			ebookTab = next;
			catalogTabBtn.setAttribute('aria-current', String(ebookTab === 'catalog'));
			queueTabBtn.setAttribute('aria-current', String(ebookTab === 'queue'));
			tools.hidden = ebookTab !== 'catalog';
			list.hidden = ebookTab !== 'catalog';
			pages.hidden = ebookTab !== 'catalog';
			queueContainer.hidden = ebookTab !== 'queue';
			if (ebookTab === 'queue') {
				void import('./library-uploads.js').then(({ renderLibraryQueue }) => {
					if (context.current()) {
						return renderLibraryQueue(queueContainer, context, {
							onCountChange(count) {
								queueCount = count;
								bind(queueTabBtn, () => queueCount ? `${word(['待入库队列', 'Ingest queue'])} (${queueCount})` : word(['待入库队列', 'Ingest queue']));
							},
						});
					}
				});
			}
		}

		workspace.replaceChildren(heading, tabs, tools, createPanel, list, pages, queueContainer);
		toolbar.addEventListener('submit', (event) => {
			event.preventDefault();
			page = 1;
			void load();
		});
		if (context.user.role === 'admin') {
			switchEbookTab('catalog');
			void context.api('uploads').then((items) => {
				if (!context.current() || !Array.isArray(items)) return;
				queueCount = items.length;
				bind(queueTabBtn, () => queueCount ? `${word(['待入库队列', 'Ingest queue'])} (${queueCount})` : word(['待入库队列', 'Ingest queue']));
			}).catch(() => {});
		} else {
			switchEbookTab('queue');
			return;
		}
	} else {
		workspace.replaceChildren(heading, tools, createPanel, list, pages);
		toolbar.addEventListener('submit', (event) => {
			event.preventDefault();
			page = 1;
			void load();
		});
	}
	async function load() {
		const ticket = ++loading;
		list.setAttribute('aria-busy', 'true');
		try {
			const offset = (page - 1) * pageSize;
			const data = await context.api(
				`documents?kind=${kind}&filter=${filter}&offset=${offset}&limit=${pageSize}&q=${encodeURIComponent(query.value)}`
			);
			if (!context.current() || ticket !== loading) return;
			list.replaceChildren();
			if (kind === 'config') renderSettingsList(data.records);
			else if (data.records.length) {
				const table = el('table'),
					caption = el('caption', names[kind], 'sr-only'),
					head = el('thead'),
					row = el('tr');
				for (const title of [
					['名称', 'Name'],
					...(kind==='post'?[['线上版本','Live version']]:[]),
					['状态', 'Status'],
					['更新日期', 'Updated'],
					['操作', 'Actions']
				]) {
					const th = el('th', title);
					th.scope = 'col';
					row.append(th);
				}
				head.append(row);
				const tbody = el('tbody');
				for (const record of data.records) {
					const row = el('tr'),
						name = el('td'),
						open = button(
							record.title,
							() => editor(record.id, kind),
							'record-link'
						);
					name.append(open);
					const state = el(
						'td',
						record.state === 'draft'
							? ['未发布修改', 'Unpublished changes']
							: ['已导入', 'Imported']
					);
					state.append(
						el(
							'span',
							record.access === 'protected'
								? [' · 受保护', ' · Protected']
								: [' · 公开', ' · Public'],
							'small muted'
						)
					);
					const date = el(
							'td',
							new Date(record.updated_at * 1000).toLocaleDateString(),
							'record-date'
						),
						action = el('td');
					action.append(
						button(['编辑', 'Edit'], () => editor(record.id, kind), 'secondary')
					);
					if(kind==='post'){
						const live=record.live?['第 '+record.live+' 版','v'+record.live]:
							record.state==='published'?['已上线','Live']:['待核对','Unverified'];
						const phase={
							attention:['需处理','Attention'],
							running:({queued:['已排队','Queued'],checking:['检查中','Checking'],deploying:['等待部署','Deploying']})[record.job],
							draft:record.live?['有未发布修改','Unpublished changes']:['云端草稿','Draft'],
							done:record.state==='published'?['与线上一致','Up to date']:['已导入','Imported']
						}[record.phase];
						if(record.access==='protected')name.append(el('span',[' · 受保护',' · Protected'],'small muted'));
						row.append(name,el('td',live),el('td',phase),date,action);
					}else row.append(name, state, date, action);
					tbody.append(row);
				}
				table.append(caption, head, tbody);
				list.append(table);
			}
			if (!data.records.length)
				list.append(
					el(
						'p',
						[
							'没有匹配的内容。可尝试其他名称。',
							'No matching content. Try another name.'
						],
						'empty'
					)
				);
			pages.replaceChildren();
			const totalCount = Number(data.total?.count || 0);
			if (kind === 'config' || totalCount <= 0) return;
			const pager = renderPagination({
				page,
				total: totalCount,
				pageSize,
				pageSizeOptions: [20, 50, 100],
				ariaLabel: ['内容分页', 'Content pages'],
				onChange: (next) => {
					page = next;
					void load();
				},
				onPageSizeChange: (nextSize) => {
					pageSize = nextSize;
					page = 1;
					void load();
				},
			});
			if (pager) pages.append(pager);
		} catch (error) {
			if (context.current() && ticket === loading) context.tell(authError(error), 'error');
		} finally {
			if (context.current() && ticket === loading)
				list.removeAttribute('aria-busy');
		}
	}
	function renderSettingsList(records) {
		list.append(el('p', ['这里保存的是配置草稿。线上消息和栏目请到「首页消息与导航」调整。', 'These are configuration drafts. Use Updates & navigation for live changes.'], 'field-help'));
		const categories = {
			site: ['站点身份', 'Site identity'],
			home: ['首页', 'Home'],
			pages: ['页面与阅读', 'Pages & reading'],
			content: ['分类与内容', 'Categories & content'],
			appearance: ['视觉设置', 'Appearance'],
			advanced: ['高级设置', 'Advanced settings']
		};
		for (const [group, label] of Object.entries(categories)) {
			const items = records.flatMap((record) =>
				(record.settings || [])
					.filter((item) => item.group === group && item.name !== 'BLOG_SERIES')
					.map((item) => ({ record, item }))
			);
			if (!items.length) continue;
			const section = el('section', '', 'settings-list');
			section.append(el('h2', label));
			const rows = el('ul', '', 'records');
			for (const { record, item } of items) {
				const li = el('li'),
					copy = el('div');
				copy.append(
					button(
						item.title,
						() => editor(record.id, kind, item.name),
						'record-link'
					),
					el('p', item.description, 'record-meta')
				);
				li.append(
					copy,
					button(['编辑', 'Edit'], () => editor(record.id, kind, item.name), 'secondary')
				);
				rows.append(li);
			}
			section.append(rows);
			list.append(section);
		}
	}
	await load();
}
$('#console-language').addEventListener('click', () =>
	setLocale(locale() === 'zh' ? 'en' : 'zh')
);
bind($('#logout'), ['退出登录', 'Sign out']);
window.addEventListener('console-locale-change', () => {
	if (user) display();
});
function changed(kind = 'login') {
	broadcastAuthEvent(kind);
}
const authentication = initAuthentication({
	api,
	embeddedAuth,
	notify: tell,
	async authenticated(next) {
		user = next;
		if (embeddedAuth) {
			window.parent.postMessage(DISCUSSION_AUTH_COMPLETE, location.origin);
			return;
		}
		const returnTo=commentReturnTo(new URLSearchParams(location.search).get('returnTo'));
		if(returnTo){changed('login');location.replace(returnTo);return;}
		if (user.role === 'admin' && bootstrap?.needsAdminCsp && !bootstrap.adminCsp) {
			changed('login');
			location.reload();
			return;
		}
		changed('login');
		display();
		const allowed =
			user.role === 'admin'
				? Object.keys(names)
				: [
						'profile',
						'sessions',
						...(user.role === 'superuser' ? ['ebook', 'uploads', 'comments'] : [])
					];
		const requested = location.hash.slice(1);
		await navigate(
			allowed.includes(requested)
				? requested
				: user.role === 'admin'
					? 'post'
					: 'profile',
			true,
			false,
			{ push: false }
		);
	},
	profileUpdated(next, accountId) {
		if (user?.id !== accountId) return;
		user = { ...user, ...next };
		changed('profile');
		display();
	}
});
$('#logout').addEventListener('click', async () => {
	if (!(await leave())) return;
	try {
		await api('auth/logout', { method: 'POST', body: '{}' });
		changed('logout');
		endSession();
	} catch (error) {
		tell(authError(error));
	}
});
window.addEventListener('beforeunload', (event) => {
	if (dirty) {
		event.preventDefault();
		event.returnValue = '';
	}
});
window.addEventListener('popstate', () => {
	if (!user) return;
	const requested = location.hash.slice(1);
	if (requested && names[requested] && requested !== active) {
		void navigate(requested, false, false, { push: false });
	}
});
const sessionRetry = $('#session-retry');
bind(sessionRetry, ['重试', 'Retry']);
async function loadSession() {
	sessionRetry.disabled = true;
	try {
		const data = await api('auth/session');
		authentication.configure(data.entry);
		user = data.user;
		sessionRetry.hidden = true;
		if ($('#login-status').textContent) $('#login-status').textContent = '';
		if (user) await authentication.resume(user);
		else display();
	} catch {
		authentication.unavailable();
		sessionRetry.hidden = false;
	} finally {
		sessionRetry.disabled = false;
	}
}
sessionRetry.addEventListener('click', () => { void loadSession(); });
if (bootstrap && !bootstrap.refreshAvailable) {
	authentication.configure(bootstrap.entry);
	user = bootstrap.user || null;
	sessionRetry.hidden = true;
	display();
	if (user) {
		await authentication.resume(user);
	} else {
		authentication.notifyReady?.();
	}
} else {
	await loadSession();
	if (!user) authentication.notifyReady?.();
}
subscribeAuthEvent((kind) => {
	if (embeddedAuth) return;
	if (kind === 'logout' && user) {
		endSession(false);
		return;
	}
	void updateSession();
});
let refreshing = false;
async function updateSession() {
	if (document.hidden || refreshing) return;
	const session = user;
	refreshing = true;
	try {
		const data = await api('auth/session');
		if (user !== session) return;
		if (!session && data.user) {
			user = data.user;
			display();
			await authentication.resume(user);
		} else if (session && (!data.user || data.user.id !== session.id)) {
			endSession(true);
		} else if (session && data.user && data.user.role !== user.role) {
			user = data.user;
			await navigate('profile', true);
		}
	} catch {
		// The next poll or authenticated action can retry a transport error.
	} finally {
		refreshing = false;
	}
}
function pollSession() { return setInterval(() => { void updateSession(); }, 30_000); }
let sessionTimer = pollSession();
window.addEventListener('pagehide', () => { clearInterval(sessionTimer); });
window.addEventListener('pageshow', event => {
	if (!event.persisted) return;
	clearInterval(sessionTimer);
	sessionTimer = pollSession();
	void updateSession();
});
