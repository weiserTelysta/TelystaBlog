import { loadTurnstile } from './turnstile.js';
import { authError } from './auth.js';
import { ask, bind, button, el, field } from './ui.js';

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

export function mountPublicationPanel(panel, { id, api, current, record, hasUnsavedChanges, tell, reload, manual }) {
	const endpoint = 'documents/' + encodeURIComponent(id) + '/publication';
	const verificationEndpoint = 'publication/verification';
	const post = (path, data) => api(path, { method: 'POST', body: JSON.stringify(data) });
	const valid = () => current() && panel.isConnected && !panel.hidden;

	let running = false, timer, loadCount = 0, job, conflict, enabled = false;
	let widget, turnstile, token, resendTimer;

	const publication = el('div', '', 'field'),
		status = el('p', '', 'field-help'),
		link = el('a', ['查看 GitHub 检查', 'View GitHub checks']),
		publish = button(['发布', 'Publish'], () => run(start), 'primary');
	publication.hidden = true;
	status.setAttribute('role', 'status');
	link.target = '_blank';
	link.rel = 'noopener noreferrer';
	link.hidden = true;
	publication.append(el('p', [
		'发布已保存的版本。稿件进入公开 Git，检查通过后自动上线。',
		'Publish the saved revision. It enters public Git and deploys after checks pass.',
	], 'field-help'), publish, status, link);
	const conflictPanel = el('div', '', 'field');
	conflictPanel.hidden = true;
	const verification = el('div', '', 'field');
	verification.hidden = true;
	verification.tabIndex = -1;
	const challenge = el('div'), verificationStatus = el('p', '', 'field-help');
	verificationStatus.setAttribute('role', 'status');
	const controls = el('div', '', 'editor-actions');
	const send = button(['发送验证码', 'Send email code'], () => run(sendCode), 'quiet-button');
	const cancel = button(['取消验证', 'Cancel verification'], () => closeVerification(true), 'quiet-button');
	controls.append(send, cancel);

	const codeForm = el('form', '', 'field'), code = el('input');
	codeForm.hidden = true;
	code.type = 'text';
	code.inputMode = 'numeric';
	code.autocomplete = 'one-time-code';
	code.maxLength = 6;
	code.pattern = '[0-9]{6}';
	code.required = true;
	const verify = el('button', ['验证', 'Verify'], 'quiet-button');
	verify.type = 'submit';
	codeForm.append(field(['六位验证码', 'Six-digit code'], code), verify);
	codeForm.addEventListener('submit', event => {
		event.preventDefault();
		void run(confirmCode);
	});
	verification.append(el('p', [
		'验证通过后，本次会话可以在 15 分钟内连续发稿。',
		'Verification allows publication for 15 minutes in this session.',
	], 'field-help'), challenge, controls, verificationStatus, codeForm);
	panel.append(publication, verification, conflictPanel, manual);

	async function run(action) {
		if (running || !valid()) return;
		running = true;
		update();
		try { await action(); }
		catch (error) { if (valid()) tell(copyError(error)); }
		finally {
			running = false;
			update();
			if (valid() && verification.hidden && !publication.hidden && document.activeElement === document.body) {
				publish.focus();
			}
		}
	}

	function update() {
		const currentJob = job?.revision === record().revision;
		const canRetry = currentJob && job.state === 'failed' && retryable.has(job.errorCode);
		publish.disabled = running || Boolean(conflict) || (currentJob && !canRetry);
		send.disabled = running || !token || Boolean(resendTimer);
		verify.disabled = running;
		cancel.disabled = running;
		bind(publish, canRetry ? ['重试发布', 'Retry publication'] : ['发布', 'Publish']);
		publication.hidden = !enabled && !job;
		publish.hidden = !enabled;
		link.hidden = !Number.isSafeInteger(job?.pullRequest);
		if (!link.hidden) link.href = 'https://github.com/weiserTelysta/TelystaBlog/pull/' + job.pullRequest;
		const text = job ? [
			`第 ${job.revision} 版 · ${(failures[job.errorCode] ?? stateCopy[job.state])?.[0] ?? ''}`,
			`Revision ${job.revision} · ${(failures[job.errorCode] ?? stateCopy[job.state])?.[1] ?? ''}`,
		] : ['', ''];
		const stateKey = String(job?.revision) + job?.state + job?.errorCode;
		if (status.dataset.key !== stateKey) {
			status.dataset.key = stateKey;
			bind(status, text);
		}
	}

	async function start() {
		if (hasUnsavedChanges()) return tell(['请先保存当前修改。', 'Save your changes first.']);
		const revision = record().revision;
		const gate = await api(endpoint + '/status');
		if (!valid()) return;
		if (!gate.enabled) return tell(errors.PUBLICATION_PAUSED);
		if (!gate.verifiedUntil) return openVerification(gate.siteKey);
		closeVerification();
		const approved = await ask([
			`确认发布已保存的第 ${revision} 版？稿件将进入公开 Git。`,
			`Publish saved revision ${revision}? The article will enter public Git.`,
		]);
		if (!approved || !valid()) return;
		if (record().revision !== revision || hasUnsavedChanges()) {
			return tell(['版本已改变，请核对后重新发布。', 'The revision changed. Review it before publishing again.']);
		}
		try {
			const result = await post(endpoint + '/start', { revision });
			if (!valid()) return;
			job = result.job;
			update();
			await refresh();
		} catch (error) {
			if (error.code !== 'PUBLICATION_VERIFICATION_REQUIRED' || !valid()) throw error;
			await openVerification(gate.siteKey);
		}
	}

	async function openVerification(siteKey) {
		if (!verification.hidden && widget !== undefined) return verification.focus();
		verification.hidden = false;
		verification.focus();
		try {
			turnstile = await loadTurnstile();
			if (!valid() || verification.hidden) return;
			widget = turnstile.render(challenge, {
				sitekey: siteKey, action: 'publication', appearance: 'interaction-only',
				size: challenge.clientWidth < 300 ? 'compact' : 'flexible',
				callback: value => { token = value; update(); },
				'expired-callback': () => { token = undefined; update(); },
				'error-callback': () => {
					token = undefined;
					update();
					if (valid() && !verification.hidden) tell(errors.PUBLICATION_TURNSTILE_UNAVAILABLE);
				},
			});
		} catch (error) {
			if (valid()) closeVerification(true);
			throw error;
		}
	}

	function closeVerification(restoreFocus = false) {
		if (verification.hidden) return;
		if (widget !== undefined) turnstile.remove(widget);
		widget = token = undefined;
		verification.hidden = codeForm.hidden = true;
		code.value = '';
		bind(verificationStatus, ['', '']);
		if (restoreFocus) publish.focus();
	}

	async function sendCode() {
		if (!token) return;
		let result;
		try {
			result = await post(verificationEndpoint + '/send', { token });
		} finally {
			token = undefined;
			if (widget !== undefined && valid()) turnstile.reset(widget);
		}
		if (!valid()) return;
		if (result.verifiedUntil) {
			closeVerification();
			tell(['发稿验证仍有效，可以发布。', 'Publication verification is still active.']);
			return;
		}
		codeForm.hidden = false;
		bind(verificationStatus, ['验证码已发送至站主邮箱，五分钟内有效。', 'A code was sent to the owner email. It expires in five minutes.']);
		code.focus();
		resendTimer = setTimeout(() => {
			resendTimer = undefined;
			if (valid()) update();
		}, result.retryAfter * 1000);
	}

	async function confirmCode() {
		await post(verificationEndpoint + '/confirm', { code: code.value.trim() });
		if (!valid()) return;
		closeVerification();
		tell(['验证通过，15 分钟内可以发稿。', 'Verified. You can publish for 15 minutes.']);
	}

	function showConflict(next) {
		if (next?.commit_sha === conflict?.commit_sha) return;
		conflict = next;
		conflictPanel.hidden = !conflict;
		conflictPanel.replaceChildren();
		if (!next) return;
		const controls = el('div', '', 'editor-actions');
		const notice = next.source === null
			? ['Git 已移除这篇文章。你可以保留云端稿，清除原 Git 基线。', 'Git removed this article. You can keep the cloud draft and clear its Git baseline.']
			: ['Git 和云端版本需要核对。可采用 Git 版，或在编辑器合并并保存后，保留当前云端稿。', 'Review the Git and cloud versions. Use the Git revision, or merge and save in the editor before keeping the cloud draft.'];
		if (next.source !== null) {
			const source = el('textarea');
			source.readOnly = true;
			source.rows = 9;
			source.value = next.source;
			conflictPanel.append(field(['Git 原文', 'Git source'], source));
			controls.append(button(['采用 Git 版', 'Use Git version'], () => run(() => resolve('git')), 'quiet-button'));
		}
		controls.append(button(next.source === null ? ['保留云端草稿', 'Keep cloud draft'] :
			['保留已保存的合并稿', 'Keep saved merge'], () => run(() => resolve('merged')), 'quiet-button'));
		conflictPanel.prepend(el('p', notice));
		conflictPanel.append(controls);
	}

	async function resolve(choice) {
		if (hasUnsavedChanges()) return tell(['请先保存当前修改。', 'Save your changes first.']);
		if (!await ask(['按所选方式处理冲突？保留旧草稿的版本记录。', 'Resolve the conflict as selected? Previous edits remain in version history.'])) return;
		await post(endpoint + '/git', { revision: record().revision, commit: conflict.commit_sha, choice });
		if (valid()) await reload();
	}

	async function refresh() {
		clearTimeout(timer);
		if (!valid()) return;
		const load = ++loadCount;
		try {
			const [next, git] = await Promise.all([api(endpoint + '/status'), api(endpoint + '/git')]);
			if (!valid() || load !== loadCount) return;
			enabled = next.enabled;
			job = next.job;
			showConflict(git.conflict);
			update();
			if (job && activeStates.has(job.state)) timer = setTimeout(() => void refresh(), 5000);
		} catch (error) {
			if (valid() && load === loadCount) tell(copyError(error));
		}
	}
	return refresh;
}
