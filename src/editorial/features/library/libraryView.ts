import { LIBRARY_PAGE_SIZE as PAGE_SIZE, type ClcClassSummary, type CompactLibraryBook } from '../../../../shared/contracts/libraryCatalog';
import { BOOK_FILE_LINK_REL, fileDownloadHref, pdfPreviewHref, readerHref } from '@site/lib/ebooks/readerLinks';
import { bindDrawer, motionAllowed, reveal } from '../../scripts/motion';
import { createCatalogClient, filterBooks } from './catalogClient';

const mounted = new WeakSet<HTMLElement>();

export function mountLibrary(root: HTMLElement) {
	if (mounted.has(root)) return;
	mounted.add(root);
	const usesPublicReader = root.hasAttribute('data-public-library');

	const classesData: ClcClassSummary[] = JSON.parse(
		root.querySelector('#lib-classes-payload')?.textContent || '[]',
	);
	const classByLetter = new Map(classesData.map((c) => [c.letter, c]));

	const listEl = root.querySelector<HTMLElement>('[data-lib-list]')!;
	const emptyEl = root.querySelector<HTMLElement>('[data-lib-empty]')!;
	const emptyStatus = emptyEl.querySelector<HTMLElement>('[role="status"]')!;
	const emptyMessage = emptyStatus.textContent;
	const cardTemplate = root.querySelector<HTMLTemplateElement>('[data-book-card-template]')!;
	const searchInput = root.querySelector<HTMLInputElement>('#lib-search-input')!;
	const resetBtn = root.querySelector<HTMLButtonElement>('[data-lib-reset]')!;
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
	const pageInfo = root.querySelector<HTMLElement>('[data-page-info]')!;

	const drawer = root.querySelector<HTMLDialogElement>('[data-book-drawer]')!;
	const dClc = root.querySelector<HTMLElement>('[data-d-clc]')!;
	const dCover = root.querySelector<HTMLElement>('[data-d-cover]')!;
	const dTitle = root.querySelector<HTMLElement>('[data-d-title]')!;
	const dAuthor = root.querySelector<HTMLElement>('[data-d-author]')!;
	const dPub = root.querySelector<HTMLElement>('[data-d-pub]')!;
	const dDesc = root.querySelector<HTMLElement>('[data-d-desc]')!;
	const dActions = root.querySelector<HTMLElement>('[data-d-actions]')!;
	const bookMotion = bindDrawer(drawer, root.querySelector('[data-d-close]'));

	const ensureCatalog = createCatalogClient('/api/library-catalog.json');
	let catalogRevision = 0;
	let renderedFolderClass: string | undefined;
	let activeClc = 'ALL';
	let activeBooklist = '';
	let currentPage = 1;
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

	function syncUrl(mode: 'push' | 'replace' | 'none') {
		if (mode === 'none') return;
		const url = new URL(window.location.href);
		if (activeClc !== 'ALL') url.searchParams.set('category', activeClc);
		else url.searchParams.delete('category');

		if (activeBooklist) url.searchParams.set('booklist', activeBooklist);
		else url.searchParams.delete('booklist');

		const q = searchInput.value.trim();
		if (q) url.searchParams.set('q', q);
		else url.searchParams.delete('q');

		if (currentPage > 1) url.searchParams.set('page', String(currentPage));
		else url.searchParams.delete('page');

		window.history[mode === 'push' ? 'pushState' : 'replaceState']({}, '', url);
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

	async function renderCatalog(historyMode: 'push' | 'replace' | 'none' = 'replace') {
		renderFolderView();
		syncUrl(historyMode);

		const revision = ++catalogRevision;
		const books = await ensureCatalog().catch(() => undefined);
		if (!books) {
			if (revision === catalogRevision) {
				emptyEl.hidden = false;
				emptyStatus.textContent = '暂时无法读取书目，请重试。';
			}
			return;
		}
		if (revision !== catalogRevision) return;
		emptyStatus.textContent = emptyMessage;
		const filtered = filterBooks(books, {
			category: activeClc,
			booklist: activeBooklist,
			query: searchInput.value,
		});

		const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
		if (currentPage > totalPages) currentPage = totalPages;
		const slice = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

		emptyEl.hidden = filtered.length > 0;
		pagerEl.hidden = filtered.length <= PAGE_SIZE;
		pageInfo.textContent = `${currentPage} / ${totalPages}`;
		prevBtn.disabled = currentPage <= 1;
		nextBtn.disabled = currentPage >= totalPages;

		listEl.replaceChildren(...slice.map(createCard));
		if (historyMode !== 'none') reveal(listEl);
	}

	async function openBookDrawer(bookId: string, trigger?: HTMLElement | null) {
		const books = await ensureCatalog().catch(() => undefined);
		if (!books) {
			emptyEl.hidden = false;
			emptyStatus.textContent = '暂时无法读取书目，请重试。';
			return;
		}
		const book = books.find((b) => b.id === bookId);
		if (!book) return;
		lastTrigger = trigger || null;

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
		if (book.ac === 'protected' || book.fl.length === 0) {
			const note = document.createElement('p');
			note.className = 'protected-note';
			note.textContent = '该书目仅对站主与受邀账户开放阅览与下载。';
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
					readLink.href = usesPublicReader
						? readerHref(book.id, file.format)
						: `/library/read?book=${encodeURIComponent(book.id)}&format=${encodeURIComponent(file.format)}`;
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

		bookMotion.open();
	}

	function selectClassification(category: string, booklist = '') {
		activeClc = category;
		activeBooklist = booklist;
		currentPage = 1;
		clcDrawer.open = false;
		void renderCatalog('push');
		clcSummary.focus({ preventScroll: true });
	}

	clcBtns.forEach((btn) => {
		btn.addEventListener('click', () => selectClassification(btn.dataset.clc || 'ALL'));
	});

	foldersGrid.addEventListener('click', (e) => {
		const blBtn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-folder-booklist]');
		if (blBtn) {
			selectClassification(blBtn.dataset.folderParent || activeClc, blBtn.dataset.folderBooklist);
		}
	});

	upButton.addEventListener('click', () => selectClassification(activeClc));

	searchInput.addEventListener('input', () => {
		currentPage = 1;
		void renderCatalog('replace');
	});

	resetBtn.addEventListener('click', () => {
		activeClc = 'ALL';
		activeBooklist = '';
		currentPage = 1;
		searchInput.value = '';
		searchInput.focus();
		void renderCatalog('replace');
	});

	prevBtn.addEventListener('click', () => {
		if (currentPage > 1) {
			currentPage--;
			void renderCatalog('push');
			window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
		}
	});

	nextBtn.addEventListener('click', () => {
		currentPage++;
		void renderCatalog('push');
		window.scrollTo({ top: 0, behavior: motionAllowed() ? 'smooth' : 'auto' });
	});

	listEl.addEventListener('click', (e) => {
		const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-open-book]');
		if (!btn) return;
		void openBookDrawer(btn.dataset.openBook || '', btn);
	});

	drawer.addEventListener('close', () => {
		lastTrigger?.focus({ preventScroll: true });
	});

	document.addEventListener('click', (e) => {
		if (clcDrawer.open && !clcDrawer.contains(e.target as Node)) {
			clcDrawer.open = false;
		}
	});
	document.addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && clcDrawer.open && !drawer.open) {
			clcDrawer.open = false;
			clcSummary.focus({ preventScroll: true });
		}
	});

	function restoreFromUrl(initial = false) {
		const url = new URL(location.href);
		const params = url.searchParams;
		if (params.has('format')) {
			params.delete('format');
			history.replaceState(history.state, '', url);
		}
		const urlCat = params.get('category') || 'ALL';
		const urlBl = params.get('booklist') || '';
		const urlQ = params.get('q') || '';
		const urlPage = Math.max(1, Number(params.get('page')) || 1);

		activeClc = classByLetter.has(urlCat) ? urlCat : 'ALL';
		activeBooklist = urlBl;
		if (activeBooklist && activeClc === 'ALL') {
			const inferred = activeBooklist.match(/^[A-Z]/)?.[0] || 'ALL';
			if (classByLetter.has(inferred)) activeClc = inferred;
		}
		searchInput.value = urlQ;
		currentPage = urlPage;

		if (!initial || activeClc !== 'ALL' || activeBooklist || urlQ || urlPage > 1) {
			void renderCatalog('none');
		} else {
			renderFolderView();
		}
	}

	window.addEventListener('popstate', () => restoreFromUrl());
	restoreFromUrl(true);

	const initialBookId = new URLSearchParams(location.search).get('book');
	if (initialBookId) {
		void openBookDrawer(initialBookId);
	}
}
