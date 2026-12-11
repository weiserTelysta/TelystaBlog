import { loadTurnstile } from './turnstile.js';
import { authError } from './auth.js';
import { bind, button, el, field } from './ui.js';

const activeStates = new Set(['queued', 'checking', 'deploying']);
const stateCopy = {
	queued: ['已排队发布。', 'Publication queued.'],
	checking: ['Git 已接收，正在检查。', 'Git received the revision. Checks are running.'],
	deploying: ['已合入，等待核对生产部署。', 'Merged. Verifying the production deployment.'],
	live: ['已上线。', 'Live.'],
	conflict: ['Git 内容有冲突。请先核对最新版本。', 'Git has a conflict. Review the latest revision.'],
	failed: ['发布已暂停。请查看此版本的检查或部署结果。', 'Publication stopped. Review the checks or deployment for this revision.'],
};
const retryable = new Set(['PUBLICATION_TIMEOUT', 'PUBLICATION_CHECK_FAILED', 'PAGES_BUILD_FAILED', 'GITHUB_BRANCH_RULES']);
const failures = {
	PUBLICATION_CHECK_FAILED: ['请在 GitHub 查看失败的检查，修复后重试。', 'Review the failed GitHub check and retry after it is fixed.'],
	PAGES_BUILD_FAILED: ['请核对 Pages 构建与部署，恢复后重试。', 'Review the Pages deployment and retry after it recovers.'],
	PUBLICATION_TIMEOUT: ['等候超时，可继续核对同一发布。', 'Verification timed out. Retry this publication.'],
	UNSAFE_MARKDOWN: ['正文含无法安全发布的 HTML 或链接。请修改后重新保存。', 'The Markdown contains unsafe HTML or links. Edit and save a new revision.'],
	GIT_MAIN_CHANGED: ['合入前 Git 有更新。请核对并保存新的修订。', 'Git changed before merge. Review and save a new revision.'],
	GITHUB_BRANCH_RULES: ['GitHub 分支保护尚未就绪。配置后可重试。', 'GitHub branch protection is incomplete. Configure it before retrying.'],
};
const errors = {
	PUBLICATION_VERIFICATION_REQUIRED: ['请先完成发稿验证。', 'Complete publication verification first.'],
	PUBLICATION_TURNSTILE: ['请重新完成人机验证。', 'Complete the human verification again.'],
	PUBLICATION_TURNSTILE_UNAVAILABLE: ['人机验证暂时不可用，请重试。', 'Human verification is unavailable. Try again.'],
	PUBLICATION_EMAIL_UNAVAILABLE: ['验证码暂时无法发送，请稍后重试。', 'The email code could not be sent. Try again shortly.'],
	PUBLICATION_EMAIL_RATE: ['发送较频繁，请稍后再试。', 'Please wait before requesting another email code.'],
	GIT_SOURCE_CONFLICT: ['Git 有更新，请先处理版本冲突。', 'Git has changed. Resolve the version conflict first.'],
	PUBLICATION_PAUSED: ['网页发布暂未开启。', 'Web publication is currently paused.'],
};

function copyError(error) {
	return errors[error.code] || authError(error);
}

export function mountPublicationDialog(dialog, {
	id, api, current, record, hasUnsavedChanges, reload, downloadPublication, checkPublication,
}) {
	const endpoint = 'documents/' + encodeURIComponent(id) + '/publication';
	const verificationEndpoint = 'publication/verification';
	const post = (path, data) => api(path, { method: 'POST', body: JSON.stringify(data) });
	const mounted = () => current() && dialog.isConnected;
	const isOpen = () => mounted() && dialog.open;
	let ready = false, running = false, applyingConflict = false, timer, loadCount = 0, gate, job, conflict, opener;
	let widget, turnstile, token, codeExpiresAt = 0, resendAt = 0, resendTimer;

	dialog.className = 'console-confirm publication-dialog';
	const heading = el('h2', ['发布文章', 'Publish article']);
	heading.id = 'publication-dialog-title';
	dialog.setAttribute('aria-labelledby', heading.id);

	const trigger = button(['发布', 'Publish'], event => open(event.currentTarget), 'quiet-button');
	trigger.classList.add('editor-publish');
	const progress = el('div', '', 'publication-status-row');
	const details = button('', event => open(event.currentTarget), 'publication-status-button');
	const progressText = el('span');
	progress.setAttribute('aria-live', 'polite');
	details.append(progressText);
	details.hidden = true;
	progress.append(details);

	const article = el('p', '', 'publication-article');
	const notice = el('p', '', 'publication-notice');
	notice.setAttribute('role', 'status');
	const announce = message => {
		if (!isOpen()) return;
		bind(notice, message);
		notice.hidden = !message[0];
	};
	notice.hidden = true;

	const status = el('p', '', 'field-help');
	const link = el('a', ['查看 GitHub 检查', 'View GitHub checks']);
	link.target = '_blank';
	link.rel = 'noopener noreferrer';
	const conflictPanel = el('div', '', 'publication-conflict');

	const verification = el('div', '', 'publication-verification');
	const challenge = el('div'), codeStatus = el('p', '', 'field-help');
	codeStatus.setAttribute('role', 'status');
	const send = button(['发送验证码', 'Send email code'], () => run(sendCode), 'quiet-button');
	const codeForm = el('form', '', 'publication-code-form'), code = el('input');
	code.type = 'text';
	code.inputMode = 'numeric';
	code.autocomplete = 'one-time-code';
	code.maxLength = 6;
	code.pattern = '[0-9]{6}';
	code.required = true;
	const verify = el('button', ['验证', 'Verify'], 'primary');
	verify.type = 'submit';
	codeForm.append(field(['六位验证码', 'Six-digit code'], code), verify);
	codeForm.addEventListener('submit', event => {
		event.preventDefault();
		void run(confirmCode);
	});
	verification.append(challenge, send, codeStatus, codeForm);

	const manual = el('details', '', 'publication-manual');
	const manualActions = el('div', '', 'editor-actions');
	manualActions.append(
		button(['下载发布快照', 'Download publication snapshot'], event => downloadPublication(event, announce), 'quiet-button'),
		button(['核对线上版本', 'Check live revision'], event => checkPublication(event, announce), 'quiet-button'),
	);
	manual.append(el('summary', ['快照与线上核对', 'Snapshot and live check']), manualActions);

	const actions = el('div', '', 'dialog-actions');
	const close = button(['关闭', 'Close'], () => dialog.close(), 'quiet-button');
	close.autofocus = true;
	const publish = button(['发布', 'Publish'], () => run(start), 'primary');
	const disclosure = el('p', ['发布后，当前版本将进入公开 Git 仓库，检查通过后自动上线。',
		'This revision will enter the public Git repository. It goes live after its checks pass.'], 'field-help');
	actions.append(close, publish);
	dialog.append(heading, article, notice, status, link, conflictPanel, verification, disclosure, manual, actions);

	dialog.addEventListener('cancel', event => {
		if (applyingConflict) event.preventDefault();
	});
	dialog.addEventListener('close', () => {
		removeChallenge();
		code.value = '';
		if (opener?.isConnected && !opener.hidden) opener.focus({ preventScroll: true });
	});

	function canPublish() {
		if (!ready || !gate?.enabled || conflict || hasUnsavedChanges()) return false;
		return job?.revision !== record().revision || (job.state === 'failed' && retryable.has(job.errorCode));
	}

	function update() {
		if (!mounted()) return;
		const revision = record().revision;
		const short = job && stateCopy[job.state];
		const message = job && (failures[job.errorCode] ?? short);
		details.hidden = !job;
		if (job && short) {
			const primary = [`第 ${job.revision} 版 · ${short[0]}`, `Revision ${job.revision} · ${short[1]}`];
			const key = job.revision + ':' + job.state;
			if (progressText.dataset.status !== key) {
				progressText.dataset.status = key;
				bind(progressText, primary);
			}
		}
		bind(article, [`${record().title} · 已保存第 ${revision} 版`, `${record().title} · Saved revision ${revision}`]);
		bind(status, message ? [`第 ${job.revision} 版 · ${message[0]}`, `Revision ${job.revision} · ${message[1]}`] : ['', '']);
		status.hidden = !message;
		link.hidden = !Number.isSafeInteger(job?.pullRequest);
		if (!link.hidden) link.href = 'https://github.com/weiserTelysta/TelystaBlog/pull/' + job.pullRequest;

		const allowed = canPublish();
		const verified = gate?.verifiedUntil > Date.now() / 1000;
		const requiresVerification = allowed && !verified;
		publish.hidden = !allowed || !verified;
		publish.disabled = running;
		bind(publish, job?.revision === revision && job.state === 'failed'
			? [`重试第 ${revision} 版`, `Retry revision ${revision}`]
			: [`发布第 ${revision} 版`, `Publish revision ${revision}`]);
		disclosure.hidden = !allowed;
		verification.hidden = !requiresVerification;
		send.disabled = running || !token || Date.now() < resendAt;
		verify.disabled = running;
		codeForm.hidden = Date.now() >= codeExpiresAt;
		bind(codeStatus, !codeForm.hidden
			? ['验证码已发送至站主邮箱，五分钟内有效。', 'A code was sent to the owner email. It expires in five minutes.']
			: ['验证后，本次会话可在 15 分钟内连续发稿。', 'Verification allows publication for 15 minutes in this session.']);
	}

	async function open(element) {
		if (isOpen()) return;
		opener = element;
		dialog.showModal();
		announce(['', '']);
		await refresh();
	}

	async function run(action) {
		if (running || !isOpen()) return;
		running = true;
		announce(['', '']);
		update();
		try { await action(); }
		catch (error) { announce(copyError(error)); }
		finally { running = false; update(); }
	}

	async function start() {
		if (!canPublish()) return;
		try {
			const result = await post(endpoint + '/start', { revision: record().revision });
			if (!mounted()) return;
			job = result.job;
			update();
			if (isOpen()) dialog.close();
			void refresh();
		} catch (error) {
			if (error.code !== 'PUBLICATION_VERIFICATION_REQUIRED') throw error;
			await refresh();
		}
	}

	async function openChallenge() {
		if (widget !== undefined) return;
		const sdk = await loadTurnstile();
		if (!isOpen() || verification.hidden || widget !== undefined) return;
		turnstile = sdk;
		widget = turnstile.render(challenge, {
			sitekey: gate.siteKey, action: 'publication', appearance: 'interaction-only',
			size: challenge.clientWidth < 300 ? 'compact' : 'flexible',
			callback: value => { token = value; update(); },
			'expired-callback': () => { token = undefined; update(); },
			'error-callback': () => {
				token = undefined;
				update();
				if (isOpen() && !verification.hidden) announce(errors.PUBLICATION_TURNSTILE_UNAVAILABLE);
			},
		});
	}

	function removeChallenge() {
		if (widget !== undefined) turnstile.remove(widget);
		widget = token = undefined;
	}

	async function sendCode() {
		if (!token) return;
		let result;
		try {
			result = await post(verificationEndpoint + '/send', { token });
		} finally {
			token = undefined;
			if (isOpen() && widget !== undefined) turnstile.reset(widget);
		}
		if (!mounted()) return;
		if (result.verifiedUntil) {
			await refresh();
			return;
		}
		const now = Date.now();
		codeExpiresAt = now + result.expiresIn * 1000;
		resendAt = now + result.retryAfter * 1000;
		clearTimeout(resendTimer);
		resendTimer = setTimeout(update, result.retryAfter * 1000);
		update();
		if (isOpen()) code.focus();
	}

	async function confirmCode() {
		const result = await post(verificationEndpoint + '/confirm', { code: code.value.trim() });
		if (!mounted()) return;
		gate.verifiedUntil = result.verifiedUntil;
		codeExpiresAt = 0;
		removeChallenge();
		update();
		if (isOpen()) requestAnimationFrame(() => {
			if (isOpen() && !publish.hidden && !publish.disabled) publish.focus({ preventScroll: true });
		});
	}

	function renderConflict() {
		conflictPanel.replaceChildren();
		conflictPanel.hidden = !conflict;
		if (!conflict) return;
		const notice = conflict.source === null
			? ['Git 已移除这篇文章。保留云端草稿可清除原 Git 基线。', 'Git removed this article. Keep the cloud draft to clear its Git baseline.']
			: ['Git 有新版本。可采用 Git 版，或查看原文后关闭弹窗，回编辑器合并并保存。', 'Git has a newer version. Use it, or read the source and close the dialog to merge and save in the editor.'];
		conflictPanel.append(el('p', notice));
		const controls = el('div', '', 'editor-actions');
		if (conflict.source !== null) {
			const source = el('textarea');
			source.readOnly = true;
			source.rows = 7;
			source.value = conflict.source;
			conflictPanel.append(field(['Git 原文', 'Git source'], source));
			controls.append(button(['采用 Git 版', 'Use Git version'], () => confirmConflict('git'), 'quiet-button'));
		}
		controls.append(button(conflict.source === null ? ['保留云端草稿', 'Keep cloud draft'] :
			['保留已保存的合并稿', 'Keep saved merge'], () => confirmConflict('merged'), 'quiet-button'));
		conflictPanel.append(controls);
	}

	function confirmConflict(choice) {
		if (hasUnsavedChanges()) return announce(['请先保存当前修改。', 'Save your changes first.']);
		const selected = conflict;
		const back = button(['返回', 'Back'], renderConflict, 'quiet-button');
		const controls = el('div', '', 'editor-actions');
		controls.append(back, button(['确认处理冲突', 'Resolve conflict'], () => run(async () => {
			applyingConflict = close.disabled = true;
			try {
				await post(endpoint + '/git', { revision: record().revision, commit: selected.commit_sha, choice });
				if (mounted()) await reload();
			} finally {
				applyingConflict = close.disabled = false;
			}
		}), 'primary'));
		conflictPanel.replaceChildren(el('p', ['确认按所选方式处理冲突？旧稿仍可在版本记录中查看。',
			'Resolve the conflict as selected? Previous drafts are retained in version history.']), controls);
		back.focus();
	}

	async function refresh() {
		clearTimeout(timer);
		if (!mounted()) return;
		const load = ++loadCount;
		try {
			const [next, git] = await Promise.all([api(endpoint + '/status'), isOpen() ? api(endpoint + '/git') : null]);
			if (!mounted() || load !== loadCount) return;
			gate = next;
			job = next.job;
			ready = true;
			if (git) {
				const changed = !conflict || git.conflict?.commit_sha !== conflict.commit_sha;
				conflict = git.conflict;
				if (changed) renderConflict();
			}
			update();
			if (job && activeStates.has(job.state)) timer = setTimeout(() => void refresh(), 5000);
			if (!isOpen()) return;
			if (hasUnsavedChanges()) announce(['请先保存当前修改。', 'Save your changes first.']);
			else if (!gate.enabled) announce(errors.PUBLICATION_PAUSED);
			if (!verification.hidden) await openChallenge();
			else removeChallenge();
		} catch (error) {
			if (load === loadCount) announce(copyError(error));
		}
	}

	renderConflict();
	update();
	return { trigger, progress, refresh };
}
