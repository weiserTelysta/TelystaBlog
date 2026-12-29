import { canReadLibraryBooks, checkLibrarySession, initLibraryAccess, isLibrarySessionFresh, isLibrarySignedIn } from './libraryAccess';
import { BOOK_FILE_LINK_REL, fileDownloadHref, readingLink } from './readerLinks';
import { bindSiteAuthTrigger } from '../siteAuthModal';
import type { Ebook } from './ebooks';

type EbookFile = Ebook['files'][number];

const CONTACT_EMAIL = 'weiser@telysta.com';

function buildRequestMailto(title: string, id: string, signedIn: boolean) {
	const subject = `申请书室阅读与下载权限：${title} (${id})`;
	const body = signedIn
		? `您好，我已在 Telysta 注册账户，希望申请开通公开书室的在线阅读与下载权限。\n\n注册邮箱或用户名：\n关注书目：《${title}》（${id}）\n备注：`
		: `您好，我希望申请开通 Telysta 公开书室的在线阅读与下载权限。\n\n拟注册／已注册邮箱：\n关注书目：《${title}》（${id}）\n备注：`;
	return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function parseFiles(root: HTMLElement): EbookFile[] {
	const script = root.querySelector<HTMLScriptElement>('script[data-book-files]');
	if (!script?.textContent) return [];
	try {
		const parsed = JSON.parse(script.textContent);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

export function initPublicBookAccess(root: HTMLElement) {
	const controller = new AbortController();
	document.addEventListener('astro:before-swap', () => controller.abort(), { once: true });

	const id = root.dataset.bookId || '';
	const title = root.dataset.bookTitle || '';
	const files = parseFiles(root);
	const locked = root.querySelector<HTMLElement>('[data-book-access-locked]');
	const unlocked = root.querySelector<HTMLElement>('[data-book-access-unlocked]');
	const lockedCopy = root.querySelector<HTMLElement>('[data-book-access-copy]');
	const lockedActions = root.querySelector<HTMLElement>('[data-book-access-actions]');
	if (!locked || !unlocked || !lockedCopy || !lockedActions) return;

	let renderedMode: '' | 'guest' | 'viewer' | 'authorized' = '';

	function isPlainPrimaryClick(event: MouseEvent) {
		return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
	}

	function triggerFreshDownload(href: string) {
		const link = document.createElement('a');
		link.href = href;
		link.download = '';
		link.rel = BOOK_FILE_LINK_REL;
		link.style.display = 'none';
		document.body.append(link);
		link.click();
		link.remove();
	}

	function renderUnlocked() {
		if (renderedMode === 'authorized') return;
		renderedMode = 'authorized';
		locked!.hidden = true;
		unlocked!.hidden = false;
		root.dataset.accessState = 'authorized';

		const readingWrap = document.createElement('div');
		readingWrap.className = 'ebook-reading-links';
		for (const file of files) {
			const link = readingLink(id, file);
			const anchor = document.createElement('a');
			anchor.className = 'ui-control ui-control--primary';
			anchor.dataset.astroReload = '';
			anchor.dataset.astroPrefetch = 'false';
			anchor.href = link.href;
			anchor.textContent = link.label;
			if (link.target) anchor.target = link.target;
			if (link.rel) anchor.rel = link.rel;
			if (file.format === 'PDF') {
				anchor.addEventListener('click', event => {
					if (!isPlainPrimaryClick(event) || isLibrarySessionFresh()) return;
					event.preventDefault();
					void checkLibrarySession(true).then(() => {
						if (controller.signal.aborted) return;
						sync();
						if (!canReadLibraryBooks()) return;
						const opened = window.open(anchor.href, '_blank', 'noopener,noreferrer');
						if (!opened) location.assign(anchor.href);
					});
				}, { signal: controller.signal });
			}
			readingWrap.append(anchor);
		}

		const formatList = document.createElement('ul');
		formatList.className = 'ebook-formats';
		for (const file of files) {
			const li = document.createElement('li');
			const anchor = document.createElement('a');
			anchor.className = 'ui-control ui-control--text';
			anchor.href = fileDownloadHref(file.href);
			anchor.target = '_blank';
			anchor.rel = BOOK_FILE_LINK_REL;
			anchor.download = '';
			anchor.setAttribute('aria-label', `下载 ${title}（${file.format}）`);
			anchor.textContent = `下载 ${file.format}${file.bytes ? ` · ${(file.bytes / 1024 / 1024).toFixed(1)} MB` : ''}`;
			anchor.addEventListener('click', event => {
				if (!isPlainPrimaryClick(event)) return;
				event.preventDefault();
				if (anchor.dataset.downloading === '1') return;
				anchor.dataset.downloading = '1';
				void checkLibrarySession(true).then(() => {
					if (controller.signal.aborted) return;
					sync();
					if (canReadLibraryBooks()) triggerFreshDownload(anchor.href);
				}).finally(() => {
					delete anchor.dataset.downloading;
				});
			}, { signal: controller.signal });
			li.append(anchor);
			formatList.append(li);
		}

		unlocked!.replaceChildren(readingWrap, formatList);
	}

	function renderLocked(signedIn: boolean) {
		const mode = signedIn ? 'viewer' : 'guest';
		if (renderedMode === mode) return;
		renderedMode = mode;
		unlocked!.hidden = true;
		unlocked!.replaceChildren();
		locked!.hidden = false;
		root.dataset.accessState = mode;

		const mailHref = buildRequestMailto(title, id, signedIn);
		const returnHref = /^WEISER[a-f0-9]{12}$/.test(id)
			? `/console/?${new URLSearchParams({ returnTo: `/ebooks/${id}/` })}`
			: '/console/';
		const registerHref = /^WEISER[a-f0-9]{12}$/.test(id)
			? `/console/?${new URLSearchParams({ view: 'register', returnTo: `/ebooks/${id}/` })}`
			: '/console/?view=register';

		lockedCopy!.replaceChildren();
		const noticeLink = document.createElement('a');
		noticeLink.className = 'ebook-access-panel__note-link';
		noticeLink.href = '#library-dmca-notice';
		noticeLink.textContent = '详见页末说明';

		if (signedIn) {
			lockedCopy!.append(
				'您当前为普通用户，可正常浏览书目与参与讨论；阅读与下载需站主审核开通正式用户权限（',
				noticeLink,
				'）。',
			);
		} else {
			lockedCopy!.append(
				'受美国 1998 年 DMCA 版权规则约束，书籍原文件暂仅向人工审核的正式用户开放（',
				noticeLink,
				'）。',
			);
		}

		lockedActions!.replaceChildren();
		if (signedIn) {
			const mailBtn = document.createElement('a');
			mailBtn.className = 'ui-control ui-control--primary';
			mailBtn.href = mailHref;
			mailBtn.textContent = '致信站主申请开通';
			const accountBtn = document.createElement('a');
			accountBtn.className = 'ui-control ui-control--text';
			accountBtn.href = '/console/';
			accountBtn.dataset.astroReload = '';
			accountBtn.dataset.astroPrefetch = 'false';
			accountBtn.textContent = '查看账户权限';
			lockedActions!.append(mailBtn, accountBtn);
		} else {
			const loginBtn = document.createElement('a');
			loginBtn.className = 'ui-control ui-control--primary';
			loginBtn.href = returnHref;
			loginBtn.dataset.astroReload = '';
			loginBtn.dataset.astroPrefetch = 'false';
			loginBtn.textContent = '登录账户';
			bindSiteAuthTrigger(loginBtn, {
				title: '登录账户',
				onAuthenticated: () => { void checkLibrarySession(true).then(sync); },
			}, controller.signal);
			const registerBtn = document.createElement('a');
			registerBtn.className = 'ui-control ui-control--text';
			registerBtn.href = registerHref;
			registerBtn.dataset.astroReload = '';
			registerBtn.dataset.astroPrefetch = 'false';
			registerBtn.textContent = '注册账户';
			bindSiteAuthTrigger(registerBtn, {
				title: '创建账户',
				onAuthenticated: () => { void checkLibrarySession(true).then(sync); },
			}, controller.signal);
			const mailBtn = document.createElement('a');
			mailBtn.className = 'ui-control ui-control--text';
			mailBtn.href = mailHref;
			mailBtn.textContent = '致信站主申请权限';
			lockedActions!.append(loginBtn, registerBtn, mailBtn);
		}
	}

	function sync() {
		if (!root.isConnected || controller.signal.aborted) return;
		if (canReadLibraryBooks()) renderUnlocked();
		else renderLocked(isLibrarySignedIn());
	}

	window.addEventListener('library-access-change', sync, { signal: controller.signal });
	initLibraryAccess();
	void checkLibrarySession().then(sync);
}
