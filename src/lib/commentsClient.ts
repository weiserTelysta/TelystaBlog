import { decodeQuoteHash, focusQuote, locateQuote, rangeFromLocation, rectsContainPoint } from './annotations/anchor';
import { createInlinePassagePopover } from './annotations/inlinePopover';
import { bindQuoteSelection, type PassageApplauseState } from './annotations/selection';
import {
	MAX_RENDERED_HIGHLIGHTS,
	quoteSignature,
	readQuote,
	type QuoteSelector,
} from '../../shared/contracts/quoteSelector';
import { ensureSiteSession } from '../../shared/sessionClient';
import { bindDiscussionAuth } from './discussionAuth';

type Comment = {
	id: string;
	body: string;
	quote?: QuoteSelector | null;
	parentId: string | null;
	parentAuthorName: string | null;
	authorName: string;
	authorAvatarUrl?: string | null;
	createdAt: number;
	updatedAt: number;
	canEdit: boolean;
	canDelete: boolean;
};

type PassageReactionRecord = {
	quoteHash: string;
	quote: QuoteSelector;
	count: number;
	liked: boolean;
};

type AnnotatedAnchor = {
	signature: string;
	quote: QuoteSelector;
	range: Range;
};

type Viewer = { id: string; displayName: string } | null;
type Page = { records: Comment[]; nextCursor: string | null; viewer: Viewer; refreshAvailable?: boolean };
type CommentEntry = { article: HTMLElement; branch: HTMLElement | null; record: Comment };
type ReplyTarget = { id: string; author: string; branch: HTMLElement; trigger: HTMLButtonElement };

class CommentsRequestError extends Error {
	constructor(readonly status: number, message: string) { super(message); }
}

const reactionStorageKey = 'telysta.reaction.id';
const reactionTokenFormat = /^[a-f0-9]{64}$/;
let ephemeralReactionToken: string | undefined;

function makeReactionToken() {
	return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function readReactionToken(createIfMissing: boolean): string | null {
	try {
		const existing = localStorage.getItem(reactionStorageKey);
		if (existing && reactionTokenFormat.test(existing)) return existing;
		if (!createIfMissing) return ephemeralReactionToken ?? null;
		const generated = makeReactionToken();
		localStorage.setItem(reactionStorageKey, generated);
		return generated;
	} catch {
		if (!createIfMissing) return ephemeralReactionToken ?? null;
		return ephemeralReactionToken ??= makeReactionToken();
	}
}

const copy = {
	zh: {
		heading: '讨论', login: '登录参与', register: '注册', auth: '参与讨论', authClose: '关闭', refresh: '刷新',
		loading: '正在读取讨论…', empty: '还没有评论', failure: '讨论暂时无法加载，请重试。',
		quote: '评论选文', quoteCancel: '取消引用', quoteLocate: '定位原文', quoteUnavailable: '原选文已无法定位', label: '写评论', placeholder: '分享阅读感受或提出问题…', submit: '发表评论',
		submitting: '正在发表…', posted: '评论已发表。',
		postedRefreshFailed: '评论已发表，请刷新讨论查看。',
		reply: '回复', replying: '回复 {name}', cancelReply: '取消回复',
		edit: '编辑', save: '保存修改', cancel: '取消', remove: '删除',
		confirm: '删除这条评论？', confirmRemove: '确认删除', removed: '评论已删除。',
		saved: '修改已保存。', edited: '已编辑', more: '更早的评论',
		identity: '以 {name} 的身份发言', invalid: '请先填写评论内容。',
		replyUnavailable: '原评论已不在当前列表，已保留回复草稿。',
	},
	en: {
		heading: 'Discussion', login: 'Sign in to join', register: 'Register', auth: 'Join the discussion', authClose: 'Close', refresh: 'Refresh',
		loading: 'Loading discussion…', empty: 'No comments yet', failure: 'Unable to load the discussion. Please try again.',
		quote: 'Comment on selection', quoteCancel: 'Remove quote', quoteLocate: 'Find passage', quoteUnavailable: 'Passage no longer matches', label: 'Write a comment', placeholder: 'Share a reading experience or ask a question…', submit: 'Post comment',
		submitting: 'Posting…', posted: 'Comment posted.',
		postedRefreshFailed: 'Comment posted. Refresh the discussion to see it.',
		reply: 'Reply', replying: 'Reply to {name}', cancelReply: 'Cancel reply',
		edit: 'Edit', save: 'Save changes', cancel: 'Cancel', remove: 'Delete',
		confirm: 'Delete this comment?', confirmRemove: 'Delete comment', removed: 'Comment deleted.',
		saved: 'Changes saved.', edited: 'Edited', more: 'Earlier comments',
		identity: 'Posting as {name}', invalid: 'Enter a comment first.',
		replyUnavailable: 'The original comment is absent from this list. Your reply draft has been kept.',
	},
};

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
	const element = document.createElement(tag);
	if (text) element.textContent = text;
	if (className) element.className = className;
	return element;
}

function action(text: string, handler: () => void | Promise<void>) {
	const button = node('button', text);
	button.type = 'button';
	button.addEventListener('click', () => { void handler(); });
	return button;
}

export function initCloudComments() {
	for (const root of document.querySelectorAll<HTMLElement>('[data-cloud-comments]')) {
		if (root.dataset.ready) continue;
		root.dataset.ready = 'true';
		initDiscussion(root);
	}
}

function initDiscussion(root: HTMLElement) {
	const route = new AbortController();
	document.addEventListener('astro:before-swap', () => {
		route.abort();
		try {
			if (typeof CSS !== 'undefined' && 'highlights' in CSS) {
				CSS.highlights?.delete('discussion-annotated');
				CSS.highlights?.delete('discussion-annotated-hover');
				CSS.highlights?.delete('discussion-quote');
			}
		} catch { /* optional */ }
	}, { once: true });

	const locale = document.documentElement.lang.startsWith('en') ? 'en' : 'zh';
	const t = copy[locale];
	const list = root.querySelector<HTMLElement>('[data-comments-list]')!;
	const status = root.querySelector<HTMLElement>('[data-comments-status]')!;
	const total = root.querySelector<HTMLElement>('[data-comments-total]');
	const form = root.querySelector<HTMLFormElement>('[data-comments-form]')!;
	const formHome = root.querySelector<HTMLElement>('[data-comments-composer-home]')!;
	const formStatus = root.querySelector<HTMLElement>('[data-comments-form-status]')!;
	const input = root.querySelector<HTMLTextAreaElement>('[data-comments-input]')!;
	const submit = root.querySelector<HTMLButtonElement>('[data-comments-submit]')!;
	const more = root.querySelector<HTMLButtonElement>('[data-comments-more]')!;
	const cancel = root.querySelector<HTMLButtonElement>('[data-comments-cancel]')!;
	const label = root.querySelector<HTMLLabelElement>('[data-comments-label]')!;
	const identity = root.querySelector<HTMLElement>('[data-comments-identity]')!;
	const counter = root.querySelector<HTMLElement>('[data-comments-count]')!;
	const signIn = root.querySelector<HTMLElement>('[data-comments-sign-in]')!;
	const guestQuote = root.querySelector<HTMLElement>('[data-comments-guest-quote]');
	const composerQuote = root.querySelector<HTMLElement>('[data-comments-composer-quote]');
	const signInLink = root.querySelector<HTMLAnchorElement>('[data-comments-login]')!;
	const registerLink = root.querySelector<HTMLAnchorElement>('[data-comments-register]')!;
	const content = root.closest<HTMLElement>('[data-post-source]')?.querySelector<HTMLElement>('[data-article-content]') ?? null;
	const revision = root.closest<HTMLElement>('[data-post-source]')?.dataset.postSource ?? '';
	const threadKind = root.dataset.threadKind!;
	const threadId = root.dataset.threadId!;
	const supportsPassageReactions = Boolean(content && revision && (threadKind === 'post' || threadKind === 'resource'));
	const quoteKey = 'telysta.discussion.quote.' + threadId;
	let quote: QuoteSelector | null = null;
	const quoteDrafts = new Map<string, string>();
	const refresh = root.querySelector<HTMLButtonElement>('[data-comments-refresh]')!;
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
	const query = new URLSearchParams({ kind: threadKind, id: threadId });
	const endpoint = '/console/api/comments';
	const passageReactionsEndpoint = '/console/api/passage-reactions?' + query;
	const restricted = root.hasAttribute('data-restricted');
	const entries = new Map<string, CommentEntry>();
	const targets = new Map<string, ReplyTarget>();
	const waitingReplies = new Map<string, HTMLElement[]>();
	const drafts = new Map<string | null, string>();
	const passageApplause = new Map<string, { quote: QuoteSelector; count: number; liked: boolean }>();
	let annotatedAnchors: AnnotatedAnchor[] = [];
	let hoveredAnchorSignature = '';
	let replyTarget: ReplyTarget | null = null;
	let cursor: string | null = null;
	let viewer: Viewer = null;
	let generation = 0;
	let loading = false;
	let submitting = false;
	let refreshBlocked = false;

	root.querySelector('[data-comments-heading]')!.textContent = t.heading;
	root.querySelector('[data-comments-login]')!.textContent = t.login;
	registerLink.textContent = t.register;
	root.querySelector('[data-comments-auth] h2')!.textContent = t.auth;
	root.querySelector('[data-comments-auth-close]')!.textContent = t.authClose;
	root.querySelector('[data-comments-auth] iframe')!.setAttribute('title', t.auth);
	refresh.setAttribute('aria-label', t.refresh);
	refresh.title = t.refresh;
	refresh.hidden = false;
	label.textContent = t.label;
	input.placeholder = t.placeholder;
	submit.textContent = t.submit;
	more.textContent = t.more;
	cancel.textContent = t.cancelReply;

	function updateCounter() {
		const remaining = input.maxLength - input.value.length;
		counter.hidden = remaining > 200;
		counter.textContent = `${input.value.length} / ${input.maxLength}`;
		input.setCustomValidity('');
	}

	function placeComposer(target: ReplyTarget | null) {
		replyTarget?.trigger.setAttribute('aria-expanded', 'false');
		replyTarget = target;
		target?.trigger.setAttribute('aria-expanded', 'true');
		label.textContent = target ? t.replying.replace('{name}', () => target.author) : t.label;
		cancel.hidden = !target && !quote;
		if (!target && quote) label.textContent = t.quote;
		cancel.textContent = quote ? t.quoteCancel : t.cancelReply;
		if (target) target.branch.prepend(form);
		else formHome.append(form);
	}

	function showQuote(value: QuoteSelector | null) {
		quote = value;
		if (guestQuote) {
			guestQuote.textContent = value?.exact ?? '';
			guestQuote.hidden = !value;
		}
		if (composerQuote) {
			composerQuote.textContent = value?.exact ?? '';
			composerQuote.hidden = !value;
		}
	}

	function switchDraft(target: ReplyTarget | null) {
		if (quote) {
			const key = quoteSignature(quote);
			if (input.value) quoteDrafts.set(key, input.value);
			else quoteDrafts.delete(key);
			showQuote(null);
			placeComposer(target);
			input.value = drafts.get(target?.id ?? null) ?? '';
			formStatus.textContent = '';
			updateCounter();
			return;
		}
		const key = replyTarget?.id ?? null;
		if (input.value) drafts.set(key, input.value);
		else drafts.delete(key);
		placeComposer(target);
		input.value = drafts.get(target?.id ?? null) ?? '';
		formStatus.textContent = '';
		updateCounter();
	}

	function syncAnnotatedPassages() {
		if (!content || !revision) return;
		const unique = new Map<string, QuoteSelector>();
		for (const { record } of entries.values()) {
			const selector = readQuote(record.quote);
			if (!selector) continue;
			const sig = quoteSignature(selector);
			if (!unique.has(sig)) unique.set(sig, selector);
		}
		for (const [sig, entry] of passageApplause.entries()) {
			if (entry.count > 0 && !unique.has(sig)) unique.set(sig, entry.quote);
		}

		const nextAnchors: AnnotatedAnchor[] = [];
		for (const [sig, selector] of unique.entries()) {
			if (nextAnchors.length >= MAX_RENDERED_HIGHLIGHTS) break;
			const location = locateQuote(content, revision, selector);
			const range = location ? rangeFromLocation(location, selector) : null;
			if (range) nextAnchors.push({ signature: sig, quote: selector, range });
		}
		annotatedAnchors = nextAnchors;

		if (typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined') {
			if (nextAnchors.length > 0) {
				CSS.highlights.set('discussion-annotated', new Highlight(...nextAnchors.map(item => item.range)));
			} else {
				CSS.highlights.delete('discussion-annotated');
			}
			if (!nextAnchors.some(item => item.signature === hoveredAnchorSignature)) {
				hoveredAnchorSignature = '';
				CSS.highlights.delete('discussion-annotated-hover');
				delete content.dataset.annotatedHover;
			}
		}
	}

	function getApplauseState(selector: QuoteSelector): PassageApplauseState {
		const found = passageApplause.get(quoteSignature(selector));
		return found ? { count: found.count, liked: found.liked } : { count: 0, liked: false };
	}

	async function loadPassageReactions() {
		if (!supportsPassageReactions) return;
		try {
			const headers = new Headers();
			const existingToken = readReactionToken(false);
			if (existingToken) headers.set('X-Telysta-Reaction', existingToken);
			const response = await fetch(passageReactionsEndpoint, {
				method: 'GET',
				headers,
				credentials: 'omit',
				cache: 'no-store',
				signal: route.signal,
			});
			if (!response.ok) return;
			const data = await response.json() as { records?: PassageReactionRecord[] };
			if (!Array.isArray(data.records)) return;
			passageApplause.clear();
			for (const item of data.records) {
				const valid = readQuote(item.quote);
				if (!valid || !Number.isSafeInteger(item.count) || item.count < 0) continue;
				passageApplause.set(quoteSignature(valid), {
					quote: valid,
					count: item.count,
					liked: Boolean(item.liked),
				});
			}
			syncAnnotatedPassages();
			inlinePopover?.refresh();
		} catch {
			// Passage reactions degrade cleanly when the endpoint is unavailable.
		}
	}

	async function togglePassageApplause(selector: QuoteSelector): Promise<PassageApplauseState | null> {
		if (!supportsPassageReactions) return null;
		const sig = quoteSignature(selector);
		const current = getApplauseState(selector);
		const nextLiked = !current.liked;
		try {
			const token = readReactionToken(true);
			if (!token) return null;
			const response = await fetch(passageReactionsEndpoint, {
				method: 'PUT',
				credentials: 'omit',
				cache: 'no-store',
				signal: route.signal,
				headers: {
					'Content-Type': 'application/json',
					'X-Telysta-Reaction': token,
				},
				body: JSON.stringify({ quote: selector, liked: nextLiked }),
			});
			if (!response.ok) return current;
			const result = await response.json() as { count: number; liked: boolean };
			if (!Number.isSafeInteger(result.count) || result.count < 0 || typeof result.liked !== 'boolean') {
				return current;
			}
			if (result.count > 0 || result.liked) {
				passageApplause.set(sig, { quote: selector, count: result.count, liked: result.liked });
			} else {
				passageApplause.delete(sig);
			}
			syncAnnotatedPassages();
			inlinePopover?.refresh();
			return { count: result.count, liked: result.liked };
		} catch {
			return current;
		}
	}

	function getCommentsForQuote(selector: QuoteSelector) {
		const targetSig = quoteSignature(selector);
		const targetEnd = selector.start + [...selector.exact].length;
		const matched: Comment[] = [];
		for (const { record } of entries.values()) {
			const q = readQuote(record.quote);
			if (!q) continue;
			if (quoteSignature(q) === targetSig) {
				matched.push(record);
				continue;
			}
			if (q.revision === selector.revision && q.block === selector.block) {
				const qEnd = q.start + [...q.exact].length;
				if (q.start < targetEnd && selector.start < qEnd) matched.push(record);
			}
		}
		return matched.sort((a, b) => a.createdAt - b.createdAt);
	}

	function updateViewer(next: Viewer) {
		const changed = viewer?.id !== next?.id;
		if (changed && viewer) {
			try { sessionStorage.removeItem(draftKey(viewer.id)); } catch { /* optional */ }
		}
		viewer = next;
		if (next) refreshBlocked = false;
		form.hidden = !next;
		signIn.hidden = !!next;
		identity.textContent = next ? t.identity.replace('{name}', () => next.displayName) : '';
		if (changed) {
			drafts.clear();
			quoteDrafts.clear();
			if (!next) showQuote(null);
			placeComposer(null);
			input.value = '';
			formStatus.textContent = '';
			if (next) {
				try {
					const pending = sessionStorage.getItem(quoteKey);
					sessionStorage.removeItem(quoteKey);
					if (pending) showQuote(readQuote(JSON.parse(pending)));
				} catch { /* session storage is optional */ }
				placeComposer(null);
				if (!quote && !restricted) {
					try { input.value = sessionStorage.getItem(draftKey(next.id)) || ''; } catch { /* optional */ }
				}
			}
			updateCounter();
		}
		inlinePopover?.refresh();
		return changed;
	}

	function clearList() {
		list.replaceChildren();
		entries.clear();
		if (total) total.hidden = true;
		targets.clear();
		waitingReplies.clear();
		syncAnnotatedPassages();
	}

	function clearAccess() {
		updateViewer(null);
		clearList();
		cursor = null;
		more.hidden = true;
		status.textContent = '';
		if (restricted) root.hidden = true;
	}

	function accessDenied(error: unknown) {
		if (!(error instanceof CommentsRequestError)) return false;
		if (error.status !== 401 && !(restricted && [403, 404].includes(error.status))) return false;
		++generation;
		loading = false;
		more.disabled = false;
		clearAccess();
		return true;
	}

	async function api<T>(url: string, options: RequestInit = {}, allowRefresh = true): Promise<T> {
		const expectedUserId = viewer?.id ?? null;
		const isMutation = Boolean(options.method && options.method.toUpperCase() !== 'GET');
		const request = () => fetch(url, {
			credentials: 'same-origin',
			cache: 'no-store',
			...options,
			headers: {
				...(options.body ? { 'Content-Type': 'application/json' } : {}),
				...options.headers,
			},
		});
		let response = await request();
		if (allowRefresh && (response.status === 401 || (restricted && response.status === 404 && !isMutation))) {
			let refreshed = null;
			try {
				refreshed = await ensureSiteSession();
			} catch (error) {
				if (viewer || isMutation) throw error;
			}
			if (refreshed?.user) {
				refreshBlocked = false;
				if (!isMutation || (expectedUserId && refreshed.user.id === expectedUserId && viewer?.id === expectedUserId)) {
					response = await request();
				}
			} else if (refreshed) {
				refreshBlocked = true;
			}
		}
		if (!response.ok) {
			const data = await response.json().catch(() => null);
			throw new CommentsRequestError(response.status, typeof data?.error === 'string' ? data.error : t.failure);
		}
		return await response.json() as T;
	}

	function showError(error: unknown, feedback: HTMLElement) {
		if (!accessDenied(error)) {
			feedback.textContent = error instanceof CommentsRequestError ? error.message : t.failure;
		}
	}

	function render(record: Comment, branch?: HTMLElement) {
		const article = node('article', '', 'cloud-comment');
		const metadata = node('div', '', 'cloud-comment__meta');
		const initial = [...record.authorName.trim()][0] ?? '·';
		const avatar = node('span', '', 'cloud-comment__avatar');
		avatar.setAttribute('aria-hidden', 'true');
		avatar.dataset.tint = ['iris', 'moss', 'clay'][initial.codePointAt(0)! % 3];
		if (record.authorAvatarUrl && record.authorAvatarUrl.startsWith('/console/api/avatars/')) {
			const img = document.createElement('img');
			img.src = record.authorAvatarUrl;
			img.alt = '';
			img.loading = 'lazy';
			img.decoding = 'async';
			img.addEventListener('error', () => {
				avatar.replaceChildren(initial);
			}, { once: true });
			avatar.append(img);
		} else {
			avatar.textContent = initial;
		}
		const text = node('p', record.body, 'cloud-comment__body');
		const controls = node('div', '', 'cloud-comment__actions');
		const feedback = node('p', '', 'cloud-comment__feedback');
		feedback.setAttribute('role', 'status');
		article.dataset.commentId = record.id;
		article.tabIndex = -1;
		metadata.append(node('span', record.authorName, 'cloud-comment__author'));
		const createdAt = new Date(record.createdAt * 1000);
		const time = node('time', date.format(createdAt));
		time.dateTime = createdAt.toISOString();
		metadata.append(time);
		if (record.updatedAt > record.createdAt) metadata.append(node('span', t.edited));
		article.append(avatar, metadata);
		const selector = readQuote(record.quote);
		if (selector) {
			const excerpt = node('blockquote', selector.exact, 'cloud-comment__quote');
			const target = content && locateQuote(content, revision, selector);
			const details = target ? action(t.quoteLocate, () => focusQuote(target, selector)) : node('small', t.quoteUnavailable);
			excerpt.append(details);
			article.append(excerpt);
		}
		article.append(text);

		if (viewer && branch) {
			const reply = action(t.reply, () => {
				if (submitting) return;
				if (replyTarget?.id !== record.id) switchDraft(targets.get(record.id)!);
				input.focus();
			});
			reply.setAttribute('aria-expanded', 'false');
			controls.append(reply);
			targets.set(record.id, { id: record.id, author: record.authorName, branch, trigger: reply });
		}

		if (record.canEdit) {
			const editTrigger = action(t.edit, () => {
				const edit = node('form', '', 'cloud-comment__edit');
				const field = node('textarea');
				const buttons = node('div', '', 'cloud-comment__actions');
				const save = node('button', t.save);
				field.value = record.body;
				field.maxLength = input.maxLength;
				field.required = true;
				field.setAttribute('aria-label', t.label);
				save.type = 'submit';
				buttons.append(action(t.cancel, () => {
					edit.remove();
					text.hidden = controls.hidden = false;
					editTrigger.focus();
				}), save);
				edit.append(field, buttons);
				text.hidden = controls.hidden = true;
				feedback.textContent = '';
				article.insertBefore(edit, feedback);
				field.focus();
				edit.addEventListener('submit', async event => {
					event.preventDefault();
					if (save.disabled) return;
					save.disabled = true;
					try {
						await api(endpoint + '/' + record.id, { method: 'PATCH', body: JSON.stringify({ body: field.value }) });
						if (await load()) {
							status.textContent = t.saved;
							(entries.get(record.id)?.article ?? root).focus();
						} else if (article.isConnected) {
							edit.remove();
							text.hidden = controls.hidden = false;
							text.textContent = field.value.trim();
							feedback.textContent = t.saved;
							editTrigger.focus();
						}
					} catch (error) {
						showError(error, feedback);
					} finally {
						save.disabled = false;
					}
				});
			});
			controls.append(editTrigger);
		}

		if (record.canDelete) {
			const removeTrigger = action(t.remove, () => {
				const confirmation = node('div', t.confirm, 'cloud-comment__confirm');
				const remove = action(t.confirmRemove, async () => {
					remove.disabled = true;
					try {
						await api(endpoint + '/' + record.id, { method: 'DELETE' });
						if (await load()) status.textContent = t.removed;
						root.focus();
					} catch (error) {
						showError(error, feedback);
						remove.disabled = false;
					}
				});
				confirmation.append(action(t.cancel, () => {
					confirmation.remove();
					controls.hidden = false;
					removeTrigger.focus();
				}), remove);
				controls.hidden = true;
				feedback.textContent = '';
				article.insertBefore(confirmation, feedback);
				remove.focus();
			});
			controls.append(removeTrigger);
		}

		if (controls.childElementCount) article.append(controls, feedback);
		return article;
	}

	function attachReply(branch: HTMLElement, reply: HTMLElement) {
		reply.classList.remove('cloud-comment--unattached');
		reply.querySelector('.cloud-comment__reply')?.remove();
		// The API pages from newest to oldest. Within a thread, read replies in conversation order.
		branch.insertBefore(reply, branch.querySelector('article'));
	}

	function addComments(records: Comment[]) {
		const newArticles: HTMLElement[] = [];
		for (const record of records) {
			if (entries.has(record.id)) continue;
			const branch = record.parentId ? null : node('div', '', 'cloud-comment-thread__replies');
			const article = render(record, branch ?? undefined);
			entries.set(record.id, { article, branch, record });
			newArticles.push(article);
			if (branch) {
				const thread = node('div', '', 'cloud-comment-thread');
				thread.append(article, branch);
				list.append(thread);
				for (const reply of waitingReplies.get(record.id) ?? []) attachReply(branch, reply);
				waitingReplies.delete(record.id);
			} else if (record.parentId) {
				const parentBranch = entries.get(record.parentId)?.branch;
				if (parentBranch) {
					attachReply(parentBranch, article);
				} else {
					article.classList.add('cloud-comment--unattached');
					const parentAuthor = record.parentAuthorName;
					if (parentAuthor) {
						article.querySelector('.cloud-comment__meta')?.after(
							node('p', t.replying.replace('{name}', () => parentAuthor), 'cloud-comment__reply'),
						);
					}
					const waiting = waitingReplies.get(record.parentId) ?? [];
					waiting.push(article);
					waitingReplies.set(record.parentId, waiting);
					list.append(article);
				}
			}
		}
		syncAnnotatedPassages();
		inlinePopover?.refresh();
		return newArticles;
	}

	async function load(append = false, quiet = false) {
		if (quiet && loading) return false;
		const version = ++generation;
		const search = new URLSearchParams(query);
		if (append && cursor) search.set('before', cursor);
		if (!quiet) {
			loading = true;
			status.textContent = t.loading;
			more.disabled = true;
		}
		try {
			let result = await api<Page>(endpoint + '?' + search, {}, !(quiet && refreshBlocked));
			if (version !== generation) return false;
			if (!result.viewer && result.refreshAvailable && !(quiet && refreshBlocked)) {
				const refreshed = await ensureSiteSession();
				if (version !== generation) return false;
				if (refreshed.user) {
					refreshBlocked = false;
					result = await api<Page>(endpoint + '?' + search, {}, false);
					if (version !== generation) return false;
				} else {
					refreshBlocked = true;
				}
			}
			const changed = updateViewer(result.viewer);
			if (append && changed) {
				clearList();
				return await load();
			}
			root.hidden = false;
			if (quiet && !changed) return true;

			const previousTarget = replyTarget;
			const focusInForm = form.contains(document.activeElement);
			if (!append) {
				if (previousTarget) formHome.append(form);
				clearList();
			}
			const newArticles = addComments(result.records);
			if (!append && previousTarget) {
				const target = targets.get(previousTarget.id);
				if (target) placeComposer(target);
				else {
					switchDraft(null);
					formStatus.textContent = t.replyUnavailable;
				}
				if (focusInForm) input.focus({ preventScroll: true });
			}
			cursor = result.nextCursor;
			if (total) {
				total.hidden = entries.size === 0;
				total.textContent = String(entries.size) + (cursor ? '+' : '');
			}
			if (append && !cursor && document.activeElement === more) (newArticles[0] ?? root).focus();
			status.textContent = entries.size ? '' : t.empty;
			more.hidden = !cursor;
			return true;
		} catch (error) {
			if (version === generation && !accessDenied(error) && !quiet) status.textContent = t.failure;
			return false;
		} finally {
			if (version === generation) {
				loading = false;
				more.disabled = false;
			}
		}
	}

	const authDialog = bindDiscussionAuth(root, async () => {
		try { localStorage.setItem('telysta.account.event', String(Date.now())); } catch {}
		const loaded = await load();
		if (loaded && viewer) {
			if (inlinePopover?.isOpen()) {
				inlinePopover.refresh();
				inlinePopover.focusComposer();
			} else if (document.activeElement === signInLink || document.activeElement === registerLink || document.activeElement === document.body) {
				input.focus({ preventScroll: true });
			}
		}
	});

	const inlinePopover = content && revision ? createInlinePassagePopover({
		locale,
		content,
		revision,
		maxLength: input.maxLength,
		loginHref: signInLink.href,
		registerHref: registerLink.href,
		getViewer: () => viewer,
		getCommentsForQuote,
		getApplause: getApplauseState,
		onToggleApplause: togglePassageApplause,
		onSubmitComment: async (selector, bodyText) => {
			if (!viewer) return t.failure;
			const author = viewer.id;
			try {
				await api<{ id: string }>(endpoint + '?' + query, {
					method: 'POST',
					body: JSON.stringify({ body: bodyText, parentId: null, quote: selector }),
				});
				if (viewer?.id !== author) return null;
				const loaded = await load();
				status.textContent = loaded ? t.posted : t.postedRefreshFailed;
				return null;
			} catch (error) {
				if (accessDenied(error)) return t.failure;
				return error instanceof CommentsRequestError ? error.message : t.failure;
			}
		},
		onOpenAuth: (href, selector) => {
			try { sessionStorage.setItem(quoteKey, JSON.stringify(selector)); } catch { /* optional */ }
			authDialog.open(href);
		},
		onJumpToDiscussion: () => {
			root.scrollIntoView({ behavior: 'smooth', block: 'start' });
		},
	}) : null;

	if (content && revision && inlinePopover) {
		function focusCitationFromHash(behavior: ScrollBehavior = 'smooth') {
			const cited = decodeQuoteHash(window.location.hash, revision);
			if (!cited || !content) return;
			const target = locateQuote(content, revision, cited);
			if (!target) return;
			focusQuote(target, cited, behavior);
		}

		bindQuoteSelection(content, revision, {
			locale,
			getApplause: getApplauseState,
			onApplaud: supportsPassageReactions ? togglePassageApplause : undefined,
			onComment: (selector, rect) => {
				if (submitting) return;
				inlinePopover.open(selector, rect, true);
			},
		});

		requestAnimationFrame(() => focusCitationFromHash('smooth'));
		window.addEventListener('hashchange', () => focusCitationFromHash('smooth'), { signal: route.signal });

		content.addEventListener('pointermove', event => {
			if (!annotatedAnchors.length) return;
			const selection = document.getSelection();
			if (selection && !selection.isCollapsed) return;
			const hit = annotatedAnchors.find(anchor => rectsContainPoint(anchor.range, event.clientX, event.clientY, 2));
			const nextSig = hit?.signature ?? '';
			if (nextSig === hoveredAnchorSignature) return;
			hoveredAnchorSignature = nextSig;
			if (hit) {
				content.dataset.annotatedHover = 'true';
				if (typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined') {
					CSS.highlights.set('discussion-annotated-hover', new Highlight(hit.range));
				}
			} else {
				delete content.dataset.annotatedHover;
				if (typeof CSS !== 'undefined' && 'highlights' in CSS) {
					CSS.highlights.delete('discussion-annotated-hover');
				}
			}
		}, { signal: route.signal, passive: true });

		content.addEventListener('pointerleave', () => {
			if (!hoveredAnchorSignature) return;
			hoveredAnchorSignature = '';
			delete content.dataset.annotatedHover;
			if (typeof CSS !== 'undefined' && 'highlights' in CSS) {
				CSS.highlights.delete('discussion-annotated-hover');
			}
		}, { signal: route.signal });

		content.addEventListener('click', event => {
			if (!annotatedAnchors.length) return;
			const selection = document.getSelection();
			if (selection && !selection.isCollapsed) return;
			const target = event.target as Element | null;
			if (target?.closest('a, button, summary, input, textarea')) return;
			const hit = annotatedAnchors.find(anchor => rectsContainPoint(anchor.range, event.clientX, event.clientY, 3));
			if (!hit) return;
			inlinePopover.open(hit.quote, hit.range.getBoundingClientRect(), false);
		}, { signal: route.signal });
	}

	for (const link of [signInLink, registerLink]) {
		link.addEventListener('click', event => {
			if (event.defaultPrevented || !quote) return;
			try { sessionStorage.setItem(quoteKey, JSON.stringify(quote)); } catch { /* The fallback still works. */ }
		});
	}
	function draftKey(author: string) { return 'telysta.draft.' + author + '.' + threadId; }
	input.addEventListener('input', () => {
		updateCounter();
		if (viewer && !replyTarget && !quote && !restricted) {
			try { sessionStorage.setItem(draftKey(viewer.id), input.value); } catch { /* optional */ }
		}
	});
	cancel.addEventListener('click', () => {
		if (submitting) return;
		const trigger = replyTarget?.trigger;
		switchDraft(null);
		(trigger?.isConnected ? trigger : input).focus();
	});
	more.addEventListener('click', () => { void load(true); });
	refresh.addEventListener('click', () => { void load(); void loadPassageReactions(); });
	form.addEventListener('submit', async event => {
		event.preventDefault();
		if (submitting || !viewer) return;
		if (!input.value.trim()) {
			input.setCustomValidity(t.invalid);
			input.reportValidity();
			return;
		}
		const author = viewer.id;
		const parentId = replyTarget?.id ?? null;
		submitting = submit.disabled = true;
		cancel.disabled = true;
		input.readOnly = true;
		submit.textContent = t.submitting;
		formStatus.textContent = '';
		try {
			const result = await api<{ id: string }>(endpoint + '?' + query, {
				method: 'POST',
				body: JSON.stringify({ body: input.value, parentId, ...(quote ? { quote } : {}) }),
			});
			if (viewer?.id !== author) return;
			const focusInForm = form.contains(document.activeElement) || document.activeElement === document.body;
			if (!parentId && !quote) {
				try { sessionStorage.removeItem(draftKey(author)); } catch { /* optional */ }
			}
			input.value = '';
			switchDraft(null);
			const loaded = await load();
			if (viewer?.id !== author) return;
			status.textContent = loaded ? t.posted : t.postedRefreshFailed;
			if (focusInForm) (entries.get(result.id)?.article ?? input).focus({ preventScroll: !loaded });
		} catch (error) {
			if (viewer?.id === author) showError(error, formStatus);
		} finally {
			submitting = submit.disabled = false;
			cancel.disabled = false;
			input.readOnly = false;
			submit.textContent = t.submit;
		}
	});

	window.addEventListener('storage', event => {
		if (event.key === 'telysta.account.event') {
			refreshBlocked = false;
			clearAccess();
			void load();
		}
	}, { signal: route.signal });
	window.addEventListener('library-access-change', () => {
		refreshBlocked = false;
		if (restricted) clearAccess();
		void load();
	}, { signal: route.signal });
	document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(false, true); }, { signal: route.signal });
	const poll = window.setInterval(() => { if (!document.hidden) void load(false, true); }, 30000);
	route.signal.addEventListener('abort', () => clearInterval(poll));
	void load();
	void loadPassageReactions();
}
