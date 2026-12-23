import { canReadLibraryBooks, checkLibrarySession, initLibraryAccess, isLibrarySignedIn } from './libraryAccess';
import { BOOK_FILE_LINK_REL, fileDownloadHref, readingLink } from './readerLinks';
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
	const lockedHeading = root.querySelector<HTMLElement>('[data-book-access-heading]');
	const lockedCopy = root.querySelector<HTMLElement>('[data-book-access-copy]');
	const lockedActions = root.querySelector<HTMLElement>('[data-book-access-actions]');
	if (!locked || !unlocked || !lockedHeading || !lockedCopy || !lockedActions) return;

	let renderedMode: '' | 'guest' | 'viewer' | 'authorized' = '';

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
			readingWrap.append(anchor);
		}

		const downloadHeading = document.createElement('h3');
		downloadHeading.className = 'ebook-access-panel__subhead';
		downloadHeading.textContent = '原文件下载';

		const formatList = document.createElement('ul');
		formatList.className = 'ebook-formats';
		for (const file of files) {
			const li = document.createElement('li');
			const anchor = document.createElement('a');
			anchor.className = 'ui-control ui-control--surface';
			anchor.href = fileDownloadHref(file.href);
			anchor.target = '_blank';
			anchor.rel = BOOK_FILE_LINK_REL;
			anchor.download = '';
			anchor.setAttribute('aria-label', `下载 ${title}（${file.format}）`);
			anchor.textContent = `${file.format}${file.bytes ? ` · ${(file.bytes / 1024 / 1024).toFixed(1)} MB` : ''}`;
			li.append(anchor);
			formatList.append(li);
		}

		unlocked!.replaceChildren(readingWrap, downloadHeading, formatList);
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

		lockedHeading!.textContent = signedIn
			? '当前账户尚未开通阅读与下载权限'
			: '在线阅读与原文件下载需经站主授权';

		lockedCopy!.replaceChildren();
		const mailInline = document.createElement('a');
		mailInline.className = 'ebook-access-panel__email';
		mailInline.href = mailHref;
		mailInline.textContent = CONTACT_EMAIL;

		if (signedIn) {
			lockedCopy!.append(
				'您当前为普通用户，可正常浏览书目与参与讨论；书籍在线阅读与原文件下载需由站主在控制台授予正式用户权限。如需开通，请致信 ',
				mailInline,
				'（附您的注册邮箱或用户名）。',
			);
		} else {
			lockedCopy!.append(
				'为遵守个人阅读整理边界，书籍原文件暂不对未授权访客直接开放。请先注册并登录账户，随后致信站主 ',
				mailInline,
				' 申请开通正式用户权限。',
			);
		}

		lockedActions!.replaceChildren();
		if (signedIn) {
			const mailBtn = document.createElement('a');
			mailBtn.className = 'ui-control ui-control--primary';
			mailBtn.href = mailHref;
			mailBtn.textContent = '致信站主申请开通';
			const accountBtn = document.createElement('a');
			accountBtn.className = 'ui-control ui-control--surface';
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
			const registerBtn = document.createElement('a');
			registerBtn.className = 'ui-control ui-control--surface';
			registerBtn.href = registerHref;
			registerBtn.dataset.astroReload = '';
			registerBtn.dataset.astroPrefetch = 'false';
			registerBtn.textContent = '注册账户';
			const mailBtn = document.createElement('a');
			mailBtn.className = 'ui-control ui-control--surface';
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
