import { canReadLibraryBooks, checkLibrarySession, getLibraryCatalog, initLibraryAccess, isLibrarySignedIn, isLibraryUnlocked } from './libraryAccess';
import { bindReaderNavigation, type ReaderCallbacks, type ReaderInitialTarget, type ReaderView } from './readerTypes';
import { createReaderContents } from './readerContents';
import { BOOK_FILE_LINK_REL, pdfPreviewHref, REFLOW_FORMATS } from './readerLinks';
import { openSiteAuthModal, prefetchSiteAuthModal } from '../siteAuthModal';

const mounts = new WeakMap<HTMLElement, () => void>();
const THEME_STORAGE_KEY = 'vt.reader.theme';
const VALID_THEMES = new Set(['paper', 'sepia', 'night']);

export function initLibraryReader() {
	const root = document.querySelector<HTMLElement>('[data-library-reader]');
	return root ? mountReader(root) : undefined;
}

function mountReader(root: HTMLElement) {
	const mounted = mounts.get(root);
	if (mounted) return mounted;
	const lifecycle = new AbortController();
	const options = { signal: lifecycle.signal };
	const backLink = root.querySelector<HTMLAnchorElement>('[data-reader-back]');
	const surface = root.querySelector<HTMLElement>('[data-reader-surface]')!, state = root.querySelector<HTMLElement>('[data-reader-state]')!, title = root.querySelector<HTMLElement>('[data-reader-title]')!;
	const formats = root.querySelector<HTMLElement>('[data-reader-formats]')!, unlock = root.querySelector<HTMLElement>('[data-library-access-help]')!, tools = root.querySelector<HTMLElement>('[data-reader-tools]')!;
	const loginLink = root.querySelector<HTMLAnchorElement>('[data-reader-login]');
	const contactLink = root.querySelector<HTMLAnchorElement>('[data-reader-contact]');
	const message = root.querySelector<HTMLElement>('[data-reader-message]')!;
	const previous = root.querySelector<HTMLButtonElement>('[data-reader-prev]')!, next = root.querySelector<HTMLButtonElement>('[data-reader-next]')!, contents = root.querySelector<HTMLButtonElement>('[data-reader-toc]')!;
	const progress = root.querySelector<HTMLElement>('[data-reader-progress]')!, pageForm = root.querySelector<HTMLFormElement>('[data-reader-page-form]')!, pageInput = pageForm.elements.namedItem('page') as HTMLInputElement;
	const total = root.querySelector<HTMLElement>('[data-reader-total]')!;
	const pageError = root.querySelector<HTMLElement>('[data-reader-page-error]');
	const themeButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-reader-theme-btn]'));
	const pageEdges = root.querySelector<HTMLElement>('[data-reader-page-edges]')!;
	const edgePrevious = pageEdges.querySelector<HTMLButtonElement>('[data-reader-edge="previous"]')!;
	const edgeNext = pageEdges.querySelector<HTMLButtonElement>('[data-reader-edge="next"]')!;
	const params = new URLSearchParams(location.search), id = params.get('book');

	if (loginLink) {
		loginLink.setAttribute('aria-haspopup', 'dialog');
		loginLink.addEventListener('pointerenter', prefetchSiteAuthModal, { once: true, ...options });
		loginLink.addEventListener('focus', prefetchSiteAuthModal, { once: true, ...options });
		loginLink.addEventListener('click', (event) => {
			if (isLibrarySignedIn()) return;
			if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			openSiteAuthModal({
				href: loginLink.href,
				title: '登录账户',
				trigger: loginLink,
				onAuthenticated: () => { void checkLibrarySession(true).then(() => open(params.get('format') || undefined)); },
			});
		}, options);
	}

	// Resolve smart back destination (/library/invited/ or same-origin /library/ referrer)
	if (backLink) {
		const fromParam = params.get('from');
		if (fromParam === 'invited') {
			backLink.href = '/library/invited/';
		} else if (document.referrer) {
			try {
				const ref = new URL(document.referrer);
				if (ref.origin === location.origin && ref.pathname.startsWith('/library/')) {
					backLink.href = ref.pathname + ref.search;
				}
			} catch {
				// Keep default /library/
			}
		}
	}

	let view: ReaderView | undefined;
	let request: AbortController | undefined;
	let busy = false;
	let suspended = false;
	let resizeFrame = 0;
	let lastSize = '';
	let urlSyncTimer = 0;
	let currentMaxPages = 1;

	function applyTheme(theme: string) {
		const resolved = VALID_THEMES.has(theme) ? theme : 'paper';
		root.dataset.readerTheme = resolved;
		document.body.dataset.readerTheme = resolved;
		for (const btn of themeButtons) {
			btn.setAttribute('aria-pressed', String(btn.dataset.readerThemeBtn === resolved));
		}
		try { localStorage.setItem(THEME_STORAGE_KEY, resolved); } catch { /* ignore */ }
		view?.syncTheme?.();
	}

	try {
		const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
		applyTheme(savedTheme || 'paper');
	} catch {
		applyTheme('paper');
	}
	const outline = createReaderContents(root, run => { void action(run); });
	const observer = new ResizeObserver(([entry]) => {
		if (!entry) return;
		const size = `${entry.contentRect.width}:${entry.contentRect.height}`;
		if (!view || surface.hidden || size === lastSize) return;
		lastSize = size; cancelAnimationFrame(resizeFrame); resizeFrame = requestAnimationFrame(() => view?.resize());
	});
	observer.observe(surface);

	function setBoundaryDisabled(button: HTMLButtonElement, isDisabled: boolean) {
		button.setAttribute('aria-disabled', String(Boolean(isDisabled)));
	}

	function isBoundaryDisabled(button: HTMLButtonElement) {
		return button.getAttribute('aria-disabled') === 'true' || button.disabled;
	}

	function scheduleUrlSync(loc?: string, page?: number) {
		window.clearTimeout(urlSyncTimer);
		urlSyncTimer = window.setTimeout(() => {
			if (lifecycle.signal.aborted || !root.isConnected) return;
			const nextParams = new URLSearchParams(location.search);
			if (loc) nextParams.set('loc', loc);
			else nextParams.delete('loc');
			if (page && page > 1) nextParams.set('page', String(page));
			else nextParams.delete('page');
			const nextSearch = `?${nextParams.toString()}`;
			if (nextSearch !== location.search) {
				history.replaceState(null, '', nextSearch);
			}
		}, 300);
	}

	function clear() {
		const previousRequest = request;
		request = undefined;
		previousRequest?.abort();
		window.clearTimeout(urlSyncTimer);
		view?.destroy();
		view = undefined;
		cancelAnimationFrame(resizeFrame); lastSize = ''; busy = false; currentMaxPages = 1;
		surface.replaceChildren(); surface.hidden = true; tools.hidden = true; outline.clear(); title.removeAttribute('title'); message.hidden = false;
		progress.textContent = ''; pageForm.hidden = true;
		if (pageError) pageError.textContent = '';
		pageInput.removeAttribute('aria-invalid');
		setBoundaryDisabled(previous, true);
		setBoundaryDisabled(next, true);
		setBoundaryDisabled(edgePrevious, true);
		setBoundaryDisabled(edgeNext, true);
		contents.disabled = true;
		pageEdges.hidden = true;
		surface.removeAttribute('tabindex');
	}
	async function action(run: () => Promise<void> | undefined) {
		if (busy || !view) return;
		const active = request;
		busy = true;
		try {
			await run();
		} catch {
			if (active !== request) return;
			state.textContent = '暂时无法打开这一页，请重试。';
			state.hidden = false;
			message.hidden = false;
		} finally {
			if (active === request) busy = false;
		}
	}
	function navigation(direction: 'previous' | 'next') {
		if (outline.modal() || isBoundaryDisabled(direction === 'previous' ? previous : next)) return;
		void action(() => view?.[direction]());
	}
	function jumpEdge(edge: 'first' | 'last') {
		if (outline.modal()) return;
		void action(() => view?.goToEdge?.(edge));
	}
	async function open(format?: string, resetLocation = false) {
		if (suspended || options.signal.aborted || !root.isConnected) return;
		const restoreFormatFocus = formats.contains(document.activeElement);
		const liveParams = new URLSearchParams(location.search);
		const rawInitialPage = Number(liveParams.get('page'));
		const initialTarget: ReaderInitialTarget | undefined = resetLocation ? undefined : {
			loc: liveParams.get('loc') || undefined,
			page: Number.isSafeInteger(rawInitialPage) && rawInitialPage > 1 ? rawInitialPage : undefined,
		};
		clear();
		const active = new AbortController();
		request = active;
		const { signal } = active;
		const current = () => request === active && !signal.aborted && root.isConnected;
		title.textContent = '在线阅览';
		formats.replaceChildren();
		state.hidden = false;
		unlock.hidden = true;
		if (!id || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) { state.textContent = '请选择一本书进入阅览。'; return; }
		state.textContent = '正在读取书目…';
		try {
			const record = (await getLibraryCatalog()).find(item => item.id === id);
			if (!current()) return;
			if (!record) {
				if (loginLink) loginLink.href = '/console/';
				state.textContent = isLibraryUnlocked() ? '未找到这份书目。' : '这份书目暂未向访客开放。';
				unlock.hidden = isLibraryUnlocked();
				return;
			}
			title.textContent = record.title; title.title = record.title;
			if (!canReadLibraryBooks()) {
				const signedIn = isLibrarySignedIn();
				if (loginLink) {
					loginLink.href = !signedIn && /^WEISER[a-f0-9]{12}$/.test(record.id)
						? `/console/?${new URLSearchParams({ returnTo: `/ebooks/${record.id}/` })}`
						: '/console/';
					loginLink.textContent = signedIn ? '查看账户权限' : '登录账户';
				}
				if (contactLink) {
					const subject = `申请书室阅读与下载权限：${record.title} (${record.id})`;
					const body = `您好，我希望申请开通 Telysta 公开书室的在线阅读与下载权限。\n\n注册邮箱或用户名：\n关注书目：《${record.title}》（${record.id}）\n备注：`;
					contactLink.href = `mailto:weiser@telysta.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
				}
				state.textContent = signedIn
					? '当前账户为普通用户，暂未开通书室在线阅读权限；请致信 weiser@telysta.com 申请开通正式用户权限。'
					: '本书在线阅读仅对经站主授权的读者开放。请先注册并登录账户，随后致信 weiser@telysta.com 申请权限。';
				unlock.hidden = false;
				return;
			}
			const supported = record.files.filter(file => ['PDF', ...REFLOW_FORMATS].includes(file.format));
			const file = supported.find(file => file.format === format) || supported[0];
			for (const entry of supported) {
				if (entry.format === 'PDF') { const link = document.createElement('a'); link.href = pdfPreviewHref(entry.href); link.target = '_blank'; link.rel = BOOK_FILE_LINK_REL; link.textContent = 'PDF'; link.setAttribute('aria-label', '打开 PDF（新标签页）'); formats.append(link); continue; }
				const button = document.createElement('button'); button.type = 'button'; button.textContent = entry.format; button.setAttribute('aria-label', '阅读 ' + entry.format);
				button.setAttribute('aria-pressed', String(entry === file));
				button.dataset.readerFormat = entry.format;
				formats.append(button);
				if (entry === file && restoreFormatFocus) button.focus({ preventScroll: true });
			}
			if (!file) { state.textContent = '未找到可阅读的书籍文件。'; return; }
			if (file.format === 'PDF') { location.replace(pdfPreviewHref(file.href)); return; }
			params.set('format', file.format);
			if (resetLocation) {
				params.delete('loc');
				params.delete('page');
			}
			history.replaceState(null, '', `?${params}`);
			surface.hidden = false;
			surface.dataset.format = file.format;
			state.textContent = `正在载入 ${file.format}…`;
			const callbacks: ReaderCallbacks = {
				navigate: direction => { if (current()) navigation(direction); },
				jump: edge => { if (current()) jumpEdge(edge); },
				escape: () => { if (current()) outline.close(); },
				progress(value) {
					if (!current()) return;
					currentMaxPages = Math.max(1, value.total);
					progress.textContent = value.label;
					progress.dataset.readerUnit = value.unit || 'section';
					if (value.sectionCurrent && value.sectionTotal) {
						progress.title = `第 ${value.sectionCurrent} / ${value.sectionTotal} 节`;
					}
					outline.current(value.href);
					if (document.activeElement !== pageInput) {
						pageInput.value = String(value.current);
					}
					pageInput.max = String(currentMaxPages);
					total.textContent = `/ ${currentMaxPages}`;
					pageForm.hidden = currentMaxPages <= 1;
					setBoundaryDisabled(previous, value.isFirst);
					setBoundaryDisabled(edgePrevious, value.isFirst);
					setBoundaryDisabled(next, value.isLast);
					setBoundaryDisabled(edgeNext, value.isLast);
					scheduleUrlSync(value.location, value.current);
				},
				outline: items => { if (current()) outline.set(items); },
			};
			const fetchBook = () => fetch(file.href, { credentials: 'include', signal });
			let response = await fetchBook();
			if (response.status === 401 && current()) {
				await checkLibrarySession(true);
				if (current() && canReadLibraryBooks()) {
					await response.body?.cancel();
					if (!current()) return;
					response = await fetchBook();
				}
			}
			if (!current()) return;
			if (response.status === 429) {
				surface.hidden = true;
				state.textContent = '今日书籍读取额度不足，北京时间零点恢复。';
				return;
			}
			if (response.status === 401 || response.status === 403) {
				surface.hidden = true;
				const signedIn = isLibrarySignedIn() || response.status === 403;
				if (loginLink) loginLink.textContent = signedIn ? '查看账户权限' : '登录账户';
				state.textContent = signedIn
					? '当前账户尚未获得该书的阅读权限，请致信 weiser@telysta.com 联系站主申请授权。'
					: '阅读权限已失效或尚未登录，请登录后重试，或致信 weiser@telysta.com 申请权限。';
				unlock.hidden = false;
				return;
			}
			if (!response.ok) throw new Error('Book unavailable');
			const data = await response.blob();
			if (!current()) return;
			const stage = document.createElement('div');
			stage.className = 'reader-epub';
			surface.append(stage);
			let loaded: ReaderView;
			if (file.format === 'EPUB') {
				const [{ openEpubReader }, buffer] = await Promise.all([import('./readerEpub'), data.arrayBuffer()]);
				if (!current()) return;
				loaded = await openEpubReader(buffer, stage, callbacks, signal, initialTarget);
			} else {
				const { openKindleReader } = await import('./readerKindle');
				if (!current()) return;
				loaded = await openKindleReader(data, stage, callbacks, signal, initialTarget);
			}
			if (!current()) {
				loaded.destroy();
				return;
			}
			view = loaded;
			progress.hidden = false;
			bindReaderNavigation(surface, callbacks, signal);
			surface.tabIndex = (file.format === 'MOBI' || file.format === 'AZW3') ? 0 : -1;
			if (file.format === 'MOBI' || file.format === 'AZW3') {
				// WebKit suppresses script listeners inside script-disabled frames.
				pageEdges.hidden = false;
			}
			tools.hidden = false; state.hidden = true; message.hidden = true;
		} catch (error) {
			if (!current() || (error instanceof DOMException && error.name === 'AbortError')) return;
			endView(active);
			state.hidden = false; state.textContent = '暂时无法载入这本书，请稍后重试或返回书目页查看。';
		}
	}
	function endView(active: AbortController) {
		active.abort();
		view?.destroy();
		view = undefined;
		surface.replaceChildren();
		surface.hidden = true;
		tools.hidden = true;
	}
	const fullscreen = root.querySelector<HTMLButtonElement>('[data-reader-fullscreen]')!;
	formats.addEventListener('click', event => {
		const button = (event.target as Element | null)?.closest<HTMLElement>('[data-reader-format]');
		if (button?.dataset.readerFormat) void open(button.dataset.readerFormat, true);
	}, options);
	for (const btn of themeButtons) {
		btn.addEventListener('click', () => {
			if (btn.dataset.readerThemeBtn) applyTheme(btn.dataset.readerThemeBtn);
		}, options);
	}
	if (!document.fullscreenEnabled) fullscreen.hidden = true;
	fullscreen.addEventListener('click', () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { fullscreen.title = '浏览器暂不支持全屏；当前已使用完整窗口阅览。'; }); }, options);
	document.addEventListener('fullscreenchange', () => { fullscreen.setAttribute('aria-pressed', String(!!document.fullscreenElement)); fullscreen.querySelector('span')!.textContent = document.fullscreenElement ? '退出全屏' : '全屏'; }, options);
	previous.addEventListener('click', () => navigation('previous'), options);
	next.addEventListener('click', () => navigation('next'), options);
	edgePrevious.addEventListener('click', () => navigation('previous'), options);
	edgeNext.addEventListener('click', () => navigation('next'), options);
	root.querySelector('[data-reader-smaller]')!.addEventListener('click', () => { void action(() => view?.smaller()); }, options);
	root.querySelector('[data-reader-larger]')!.addEventListener('click', () => { void action(() => view?.larger()); }, options);
	pageInput.addEventListener('input', () => {
		pageInput.removeAttribute('aria-invalid');
		if (pageError) pageError.textContent = '';
	}, options);
	pageForm.addEventListener('submit', event => {
		event.preventDefault();
		const raw = pageInput.value.trim();
		const page = Number(raw);
		const max = Math.max(1, currentMaxPages || Number(pageInput.max) || 1);
		if (!raw || !/^\d+$/.test(raw) || !Number.isInteger(page) || page < 1 || page > max) {
			pageInput.setAttribute('aria-invalid', 'true');
			if (pageError) pageError.textContent = `请输入 1 至 ${max} 之间的页码`;
			pageInput.focus();
			return;
		}
		pageInput.removeAttribute('aria-invalid');
		if (pageError) pageError.textContent = '';
		pageInput.blur();
		void action(() => view?.goToPage?.(page));
	}, options);
	document.addEventListener('keydown', event => {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || document.getSelection()?.toString() || (event.target as Element)?.closest('a,button,input,textarea,select,[contenteditable]')) return;
		if (!event.shiftKey && (event.key === 'Home' || event.key === 'End')) {
			event.preventDefault();
			jumpEdge(event.key === 'Home' ? 'first' : 'last');
			return;
		}
		if (event.key === ' ' || event.code === 'Space') {
			event.preventDefault();
			navigation(event.shiftKey ? 'previous' : 'next');
			return;
		}
		if (event.shiftKey) return;
		if (['ArrowLeft', 'PageUp', 'ArrowRight', 'PageDown'].includes(event.key)) { event.preventDefault(); navigation(['ArrowLeft', 'PageUp'].includes(event.key) ? 'previous' : 'next'); }
	}, options);
	function reopen() {
		if (!request) void open(params.get('format') || undefined);
	}
	const removal = new MutationObserver(() => { if (!root.isConnected) destroy(); });
	removal.observe(document.body, { childList: true, subtree: true });
	function destroy() {
		lifecycle.abort();
		removal.disconnect();
		observer.disconnect();
		clear();
		outline.destroy();
		mounts.delete(root);
	}
	mounts.set(root, destroy);
	window.addEventListener('library-access-change', () => { void open(params.get('format') || undefined); }, options);
	window.addEventListener('pagehide', event => {
		if (!event.persisted) { destroy(); return; }
		suspended = true;
		observer.disconnect();
		clear();
	}, options);
	window.addEventListener('pageshow', event => {
		if (!event.persisted) return;
		suspended = false;
		observer.observe(surface);
		void checkLibrarySession().then(reopen);
	}, options);
	initLibraryAccess();
	void checkLibrarySession().then(reopen);
	return destroy;
}
