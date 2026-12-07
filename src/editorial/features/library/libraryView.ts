import { LIBRARY_PAGE_SIZE as PAGE_SIZE, type ClcClassSummary, type CompactLibraryBook } from '../../../../shared/contracts/libraryCatalog';
import { BOOK_FILE_LINK_REL, fileDownloadHref, pdfPreviewHref, readerHref } from '@site/lib/ebooks/readerLinks';
import { shelfPageNumbers } from '@site/lib/ebooks/shelf';
import { bindDrawer, motionAllowed, reveal } from '../../scripts/motion';
import { createCatalogClient, filterBooks } from './catalogClient';

const mounted = new WeakSet<HTMLElement>();

export function mountLibrary(root: HTMLElement) {
	if (mounted.has(root)) return;
	mounted.add(root);
	const lifecycle = new AbortController();
	const events = { signal: lifecycle.signal };
	const usesLabReader = root.dataset.labReader === '1';
	const invited = root.hasAttribute('data-invited-library');
	const accessPanel = root.querySelector<HTMLElement>('[data-lib-access]');
	const accessStatus = accessPanel?.querySelector<HTMLElement>('[data-lib-access-status]');
	const accessRetry = accessPanel?.querySelector<HTMLButtonElement>('[data-lib-access-retry]');
	const toolbar = root.querySelector<HTMLElement>('[data-lib-toolbar]')!;

	const classesData: ClcClassSummary[] = JSON.parse(
		root.querySelector('#lib-classes-payload')?.textContent || '[]',
	);
	const classByLetter = new Map(classesData.map((c) => [c.letter, c]));

	const listEl = root.querySelector<HTMLElement>('[data-lib-list]')!;
	const emptyEl = root.querySelector<HTMLElement>('[data-lib-empty]')!;
	const emptyStatus = emptyEl.querySelector<HTMLElement>('[role="status"]')!;
	const emptyMessage = invited ? '未寻到相关受邀藏书。' : emptyStatus.textContent;
	const cardTemplate = root.querySelector<HTMLTemplateElement>('[data-book-card-template]')!;
	const searchInput = root.querySelector<HTMLInputElement>('#lib-search-input')!;
	const resetBtn = root.querySelector<HTMLButtonElement>('[data-lib-reset]')!;
	const retryBtn = root.querySelector<HTMLButtonElement>('[data-lib-retry]')!;
	const clcDrawer = root.querySelector<HTMLDetailsElement>('[data-clc-drawer]')!;
	const clcSummary = clcDrawer.querySelector<HTMLElement>('summary')!;
	const clcCurrent = root.querySelector<HTMLElement>('[data-clc-current]')!;
	const clcBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-clc]'));
	const upButton = root.querySelector<HTMLButtonElement>('[data-lib-up]')!;
	const foldersSection = root.querySelector<HTMLDetailsElement>('[data-folders-section]')!;
	const foldersGrid = root.querySelector<HTMLElement>('[data-folders-grid]')!;
	const pagerEl = root.querySelector<HTMLElement>('[data-lib-pager]')!;
	const prevBtn = root.querySelector<HTMLButtonElement>('[data-page-prev]')!;
	const nextBtn = root.querySelector<HTMLButtonElement>('[data-page-next]')!;
	const pageNumbersEl = root.querySelector<HTMLElement>('[data-page-numbers]');
	const pageInfo = root.querySelector<HTMLElement>('[data-page-info]')!;
	const jumpForm = root.querySelector<HTMLFormElement>('[data-lib-jump-form]');
	const jumpInput = root.querySelector<HTMLInputElement>('[data-lib-jump-input]');
	const jumpError = root.querySelector<HTMLElement>('[data-lib-jump-error]');

	const drawer = root.querySelector<HTMLDialogElement>('[data-book-drawer]')!;
	const dClc = root.querySelector<HTMLElement>('[data-d-clc]')!;
	const dCover = root.querySelector<HTMLElement>('[data-d-cover]')!;
	const dTitle = root.querySelector<HTMLElement>('[data-d-title]')!;
	const dAuthor = root.querySelector<HTMLElement>('[data-d-author]')!;
	const dPub = root.querySelector<HTMLElement>('[data-d-pub]')!;
	const dDesc = root.querySelector<HTMLElement>('[data-d-desc]')!;
	const dActions = root.querySelector<HTMLElement>('[data-d-actions]')!;
	const bookMotion = bindDrawer(drawer, root.querySelector('[data-d-close]'), lifecycle.signal);

	const invitedCatalog = invited ? import('./invitedCatalog') : undefined;
	const ensureCatalog = invitedCatalog
		? () => invitedCatalog.then((catalog) => catalog.loadInvitedBooks())
		: createCatalogClient('/api/library-catalog.json', lifecycle.signal);
	let catalogRevision = 0;
	let selectionRevision = 0;
	let renderedFolderClass: string | undefined;
	let activeClc = 'ALL';
	let activeBooklist = '';
	let currentPage = 1;
	let pageCount = Number.POSITIVE_INFINITY;
	let selectedBook = '';
	let displayedBook = '';
	let lastTrigger: HTMLElement | null = null;

	function escapeHtml(s: string): string {
		return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	}

	function formatSize(bytes: number): string {
		if (!bytes) return '';
		const mb = bytes / (1024 * 1024);
		return mb >= 1 ? ` · ${mb.toFixed(1)} MB` : ` · ${Math.max(1, Math.round(bytes / 1024))} KB`;
	}

	function renderFolderView() {
		const q = searchInput.value.trim();

		// Sync CLC dropdown label & aria-pressed
		const clsMeta = activeClc !== 'ALL' ? classByLetter.get(activeClc) : undefined;
		const blMeta = clsMeta?.booklists.find((bl) => bl.code === activeBooklist);

		if (blMeta) {
			clcCurrent.textContent = `${blMeta.code} · ${blMeta.name}`;
		} else if (clsMeta) {
			clcCurrent.textContent = `${clsMeta.letter} · ${clsMeta.name}`;
		} else {
			clcCurrent.textContent = '全部藏书';
		}

		clcBtns.forEach((b) => {
			b.setAttribute('aria-pressed', String(b.dataset.clc === activeClc && !activeBooklist));
		});

		upButton.hidden = !blMeta;

		foldersSection.hidden = Boolean(q || currentPage > 1 || activeBooklist || !clsMeta?.booklists.length);
		if (renderedFolderClass !== activeClc) {
			renderedFolderClass = activeClc;
			foldersSection.open = false;
			foldersGrid.replaceChildren();
		}

		if (!foldersSection.hidden && clsMeta && !foldersGrid.hasChildNodes()) {
			foldersGrid.innerHTML = clsMeta.booklists
				.map((bl) => {
					const items = bl.coverAssets;
					const imgs = items
						.map((cov) => {
							const wh = cov.width && cov.height ? ` width="${cov.width}" height="${cov.height}"` : '';
							return `<img src="${escapeHtml(cov.src)}"${wh} alt="" loading="lazy" decoding="async" />`;
						})
						.join('');
					return (
						`<button type="button" class="lib-folder" data-folder-booklist="${escapeHtml(bl.code)}" data-folder-parent="${escapeHtml(clsMeta.letter)}" aria-label="进入书单：${escapeHtml(bl.code)} · ${escapeHtml(bl.name)}（${bl.count} 册）">` +
						`<span class="lib-folder__pocket" aria-hidden="true">${imgs}<span class="lib-folder__code">${escapeHtml(bl.code)}</span></span>` +
						`<span class="lib-folder__info"><strong class="lib-folder__name">${escapeHtml(bl.name)}</strong><small class="lib-folder__meta">${bl.count} 册</small></span>` +
						`</button>`
					);
				})
				.join('');
		}
	}

	function syncUrl(mode: 'push' | 'replace', ownsBook = history.state?.libraryBookEntry === true) {
		if (invited) return;
		const url = new URL(window.location.href);
		url.searchParams.delete('format');
		if (activeClc !== 'ALL') url.searchParams.set('category', activeClc);
		else url.searchParams.delete('category');

		if (activeBooklist) url.searchParams.set('booklist', activeBooklist);
		else url.searchParams.delete('booklist');

		const q = searchInput.value.trim();
		if (q) url.searchParams.set('q', q);
		else url.searchParams.delete('q');

		if (currentPage > 1) url.searchParams.set('page', String(currentPage));
		else url.searchParams.delete('page');

		if (selectedBook) url.searchParams.set('book', selectedBook);
		else url.searchParams.delete('book');

		if (url.href !== location.href) {
			window.history[mode === 'push' ? 'pushState' : 'replaceState'](
				{ ...history.state, libraryBookEntry: !!selectedBook && ownsBook }, '', url,
			);
		}
	}

	function createCard(book: CompactLibraryBook) {
		const card = cardTemplate.content.cloneNode(true) as DocumentFragment;
		card.querySelector<HTMLButtonElement>('button')!.dataset.openBook = book.id;
		const media = card.querySelector<HTMLElement>('.book-card__cover')!;
		const title = card.querySelector<HTMLElement>('.book-card__title')!;
		title.textContent = title.title = book.t;
		card.querySelector('.book-card__author')!.textContent = book.a.join('、') || '未署作者';
		card.querySelector('.book-card__formats')!.textContent = book.fm.join(' / ');
		if (book.cv) {
			const image = document.createElement('img');
			if (book.cw && book.ch) {
				image.width = book.cw;
				image.height = book.ch;
			}
			image.alt = '';
			image.loading = 'lazy';
			image.decoding = 'async';
			image.src = book.cv;
			media.append(image);
		} else {
			const placeholder = document.createElement('span');
			placeholder.className = 'book-card__nocover';
			placeholder.textContent = book.cl;
			media.append(placeholder);
		}
		return card;
	}

	function renderPager() {
		pageInfo.textContent = `${currentPage} / ${pageCount}`;
		prevBtn.disabled = currentPage <= 1;
		nextBtn.disabled = currentPage >= pageCount;
		if (jumpInput) {
			jumpInput.max = String(pageCount);
			if (document.activeElement !== jumpInput) jumpInput.value = '';
			jumpInput.removeAttribute('aria-invalid');
		}
		if (jumpError) jumpError.textContent = '';
		if (pageNumbersEl) {
			const nodes = shelfPageNumbers(currentPage, pageCount).map((num) => {
				if (num === 0) {
					const ellipsis = document.createElement('span');
					ellipsis.className = 'lib-pager__ellipsis';
					ellipsis.setAttribute('aria-hidden', 'true');
					ellipsis.textContent = '…';
					return ellipsis;
				}
				const button = document.createElement('button');
				button.type = 'button';
				button.className = 'lib-pager__num';
				button.dataset.pageNum = String(num);
				button.setAttribute('aria-label', `第 ${num} 页`);
				if (num === currentPage) button.setAttribute('aria-current', 'page');
				button.textContent = String(num);
				return button;
			});
			pageNumbersEl.replaceChildren(...nodes);
		}
	}

	function goToCatalogPage(target: number) {
		const clamped = Math.max(1, Math.min(pageCount, target));
		if (clamped === currentPage) return;
		currentPage = clamped;
		void renderCatalog('push');
		window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
	}

	async function renderCatalog(historyMode: 'push' | 'replace' | 'none' = 'replace') {
		renderFolderView();
		if (historyMode !== 'none') syncUrl(historyMode);

		const revision = ++catalogRevision;
		const books = await ensureCatalog().catch(() => undefined);
		if (revision !== catalogRevision || !root.isConnected || lifecycle.signal.aborted) return;
		if (books === null) {
			clearInvitedBooks();
			showInvitedState('请使用受邀账户登录。', true);
			return;
		}
		if (!books) {
			showCatalogError();
			return;
		}
		if (accessPanel) {
			accessPanel.hidden = true;
			toolbar.hidden = false;
		}
		retryBtn.hidden = true;
		emptyStatus.textContent = emptyMessage;
		const filtered = filterBooks(books, {
			category: activeClc,
			booklist: activeBooklist,
			query: searchInput.value,
		});

		pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
		if (currentPage > pageCount) {
			currentPage = pageCount;
			renderFolderView();
		}
		syncUrl('replace');
		const slice = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

		emptyEl.hidden = filtered.length > 0;
		pagerEl.hidden = filtered.length <= PAGE_SIZE;
		renderPager();

		listEl.replaceChildren(...slice.map(createCard));
		if (historyMode !== 'none') reveal(listEl);
	}

	function showCatalogError() {
		if (invited) {
			clearInvitedBooks();
			showInvitedState('暂时无法读取受邀藏书，请重试。', true);
			return;
		}
		emptyEl.hidden = false;
		retryBtn.hidden = false;
		emptyStatus.textContent = '暂时无法读取书目，请重试。';
	}

	async function openBookDrawer(bookId: string) {
		const revision = ++selectionRevision;
		const books = await ensureCatalog().catch(() => undefined);
		if (revision !== selectionRevision || selectedBook !== bookId || !root.isConnected || lifecycle.signal.aborted) return;
		if (books === null) {
			clearInvitedBooks();
			showInvitedState('请使用受邀账户登录。', true);
			return;
		}
		if (!books) {
			showCatalogError();
			return;
		}
		const book = books.find((b) => b.id === bookId);
		if (!book) {
			selectedBook = '';
			syncUrl('replace');
			return;
		}

		dClc.textContent = `${book.cc} · ${book.cs}`;
		dTitle.textContent = book.t;
		dAuthor.textContent = book.a.join('、') || '未署作者';
		dPub.textContent = book.p || '';
		const drawerWh = book.cw && book.ch ? ` width="${book.cw}" height="${book.ch}"` : '';
		dCover.innerHTML = book.cv
			? `<img src="${escapeHtml(book.cv)}" alt="${escapeHtml(book.t)}"${drawerWh} />`
			: `<span class="book-drawer__nocover">${escapeHtml(book.cl)}</span>`;

		const isAutoDesc = /^《.+》；.+格式。$/.test(book.d.trim());
		if (book.d && !isAutoDesc) {
			dDesc.hidden = false;
			dDesc.textContent = book.d;
		} else {
			dDesc.hidden = true;
			dDesc.textContent = '';
		}

		dActions.replaceChildren();
		if ((!invited && book.ac === 'protected') || book.fl.length === 0) {
			const note = document.createElement('p');
			note.className = 'protected-note';
			note.textContent = book.fl.length ? '该书目仅对站主与受邀账户开放阅览与下载。' : '此书暂无可阅览的文件。';
			dActions.append(note);
		} else {
			for (const file of book.fl) {
				const readLink = document.createElement('a');
				readLink.className = 'btn-read ui-control ui-control--primary';
				if (file.format === 'PDF') {
					readLink.href = pdfPreviewHref(file.href, location.href);
					readLink.target = '_blank';
					readLink.rel = BOOK_FILE_LINK_REL;
					readLink.textContent = '阅读 PDF';
				} else {
					readLink.href = usesLabReader
						? `/library/read?book=${encodeURIComponent(book.id)}&format=${encodeURIComponent(file.format)}`
						: `${readerHref(book.id, file.format)}${invited ? '&from=invited' : ''}`;
					readLink.textContent = `在线阅读 ${file.format}`;
				}

				const dlLink = document.createElement('a');
				dlLink.className = 'btn-download ui-control ui-control--surface';
				dlLink.href = fileDownloadHref(file.href, location.href);
				dlLink.target = '_blank';
				dlLink.rel = BOOK_FILE_LINK_REL;
				dlLink.setAttribute('download', '');
				dlLink.setAttribute('data-download-link', file.format);
				dlLink.textContent = `下载 ${file.format}${formatSize(file.bytes)}`;
				dActions.append(readLink, dlLink);
			}
		}

		displayedBook = bookId;
		bookMotion.open();
	}

	function clearSelection() {
		selectedBook = '';
		displayedBook = '';
		selectionRevision++;
		bookMotion.dismiss();
	}

	function clearInvitedBooks() {
		catalogRevision++;
		toolbar.hidden = true;
		emptyEl.hidden = true;
		pagerEl.hidden = true;
		searchInput.value = '';
		currentPage = 1;
		pageCount = 1;
		lastTrigger = null;
		clearSelection();
		listEl.replaceChildren();
		for (const element of [dTitle, dClc, dCover, dAuthor, dPub, dDesc, dActions]) element.replaceChildren();
	}

	function showInvitedState(message: string, retry: boolean) {
		if (!accessPanel || !accessStatus || !accessRetry) return;
		accessStatus.textContent = message;
		accessRetry.hidden = !retry;
		accessPanel.hidden = false;
	}

	function selectClassification(category: string, booklist = '') {
		clearSelection();
		activeClc = category;
		activeBooklist = booklist;
		currentPage = 1;
		clcDrawer.open = false;
		void renderCatalog('push');
		clcSummary.focus({ preventScroll: true });
	}

	clcBtns.forEach((btn) => {
		btn.addEventListener('click', () => selectClassification(btn.dataset.clc || 'ALL'), events);
	});

	foldersGrid.addEventListener('click', (e) => {
		const blBtn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-folder-booklist]');
		if (blBtn) {
			selectClassification(blBtn.dataset.folderParent || activeClc, blBtn.dataset.folderBooklist);
		}
	}, events);

	upButton.addEventListener('click', () => selectClassification(activeClc), events);

	searchInput.addEventListener('input', () => {
		clearSelection();
		currentPage = 1;
		void renderCatalog('replace');
	}, events);

	resetBtn.addEventListener('click', () => {
		clearSelection();
		activeClc = 'ALL';
		activeBooklist = '';
		currentPage = 1;
		searchInput.value = '';
		searchInput.focus();
		void renderCatalog('replace');
	}, events);
	retryBtn.addEventListener('click', () => {
		void renderCatalog('replace');
		if (selectedBook) void openBookDrawer(selectedBook);
	}, events);

	prevBtn.addEventListener('click', () => {
		if (currentPage > 1) goToCatalogPage(currentPage - 1);
	}, events);

	nextBtn.addEventListener('click', () => {
		if (currentPage < pageCount) goToCatalogPage(currentPage + 1);
	}, events);

	pageNumbersEl?.addEventListener('click', (e) => {
		const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-page-num]');
		const target = Number(btn?.dataset.pageNum);
		if (Number.isSafeInteger(target) && target >= 1) goToCatalogPage(target);
	}, events);

	jumpForm?.addEventListener('submit', (e) => {
		e.preventDefault();
		if (!jumpInput) return;
		const raw = jumpInput.value.trim();
		const target = Number(raw);
		const maxPages = Number.isFinite(pageCount) ? pageCount : Number(jumpInput.max) || 1;
		if (!raw || !/^\d+$/.test(raw) || !Number.isSafeInteger(target) || target < 1 || target > maxPages) {
			jumpInput.setAttribute('aria-invalid', 'true');
			if (jumpError) jumpError.textContent = `请输入 1 至 ${maxPages} 之间的页码。`;
			jumpInput.focus();
			return;
		}
		jumpInput.removeAttribute('aria-invalid');
		if (jumpError) jumpError.textContent = '';
		jumpInput.value = '';
		goToCatalogPage(target);
	}, events);

	jumpInput?.addEventListener('input', () => {
		jumpInput.removeAttribute('aria-invalid');
		if (jumpError) jumpError.textContent = '';
	}, events);

	listEl.addEventListener('click', (e) => {
		const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-open-book]');
		const book = btn?.dataset.openBook;
		if (!btn || !book || (book === selectedBook && drawer.open)) return;
		lastTrigger = btn;
		const mode = selectedBook ? 'replace' : 'push';
		selectedBook = book;
		syncUrl(mode, true);
		void openBookDrawer(book);
	}, events);

	drawer.addEventListener('close', () => {
		if (drawer.open) return;
		const closedBook = displayedBook;
		displayedBook = '';
		if (selectedBook && selectedBook !== closedBook) return;
		const triggerId = lastTrigger?.dataset.openBook || closedBook;
		const trigger = lastTrigger?.isConnected ? lastTrigger
			: triggerId ? listEl.querySelector<HTMLElement>(`[data-open-book="${CSS.escape(triggerId)}"]`) : null;
		(trigger ?? searchInput).focus({ preventScroll: true });
		lastTrigger = null;
		if (!selectedBook) return;
		const ownsBook = !invited && history.state?.libraryBookEntry === true;
		clearSelection();
		if (ownsBook) history.back();
		else syncUrl('replace');
	}, events);

	document.addEventListener('click', (e) => {
		if (clcDrawer.open && !clcDrawer.contains(e.target as Node)) {
			clcDrawer.open = false;
		}
	}, events);
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && clcDrawer.open && !drawer.open) {
			clcDrawer.open = false;
			clcSummary.focus({ preventScroll: true });
		}
	}, events);

	function restoreFromUrl(initial = false) {
		const previous = [activeClc, activeBooklist, searchInput.value, currentPage];
		const url = new URL(location.href);
		const params = url.searchParams;
		const urlCat = params.get('category') || 'ALL';
		const urlBl = params.get('booklist') || '';
		const urlQ = params.get('q') || '';
		const rawPage = Number(params.get('page'));
		const urlPage = Number.isSafeInteger(rawPage) && rawPage > 1 ? rawPage : 1;
		const book = params.get('book') || '';

		activeClc = classByLetter.has(urlCat) ? urlCat : 'ALL';
		activeBooklist = urlBl;
		if (activeBooklist && activeClc === 'ALL') {
			const inferred = activeBooklist.match(/^[A-Z]/)?.[0] || 'ALL';
			if (classByLetter.has(inferred)) activeClc = inferred;
		}
		searchInput.value = urlQ;
		currentPage = urlPage;
		if (selectedBook !== book) {
			clearSelection();
			selectedBook = book;
			if (book) void openBookDrawer(book);
		}

		const criteria = [activeClc, activeBooklist, searchInput.value, currentPage];
		if (!initial && criteria.every((value, index) => value === previous[index])) {
			syncUrl('replace');
			return;
		}
		if (!initial || activeClc !== 'ALL' || activeBooklist || urlQ || urlPage > 1 || book) {
			void renderCatalog('none');
		} else {
			renderFolderView();
			syncUrl('replace');
		}
	}

	if (invitedCatalog) {
		const refresh = async () => {
			showInvitedState('正在核对受邀权限…', false);
			await invitedCatalog.then((catalog) => catalog.refreshInvitedSession());
			if (!lifecycle.signal.aborted) void renderCatalog('none');
		};
		accessRetry?.addEventListener('click', () => { void refresh(); }, events);
		window.addEventListener('library-access-change', () => {
			clearInvitedBooks();
			void renderCatalog('none');
		}, events);
		window.addEventListener('pageshow', (event) => { if (event.persisted) void refresh(); }, events);
		void refresh();
	} else {
		window.addEventListener('popstate', () => restoreFromUrl(), events);
		restoreFromUrl(true);
	}
	window.addEventListener('pagehide', (event) => {
		if (invited) {
			clearInvitedBooks();
			showInvitedState('正在核对受邀权限…', false);
		}
		if (event.persisted) return;
		lifecycle.abort();
		clearSelection();
		mounted.delete(root);
	}, events);
}
