import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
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
	PASSKEY_REQUIRED: ['请先登记发布通行密钥。', 'Register a publication passkey first.'],
	PASSKEY_CHALLENGE: ['验证已失效，请重新验证。', 'Verification expired. Try again.'],
	PASSKEY_RECOVERY: ['登记凭证无效或已过期。', 'The enrollment code is invalid or expired.'],
	PASSKEY_LAST_KEY: ['请先登记备用密钥。', 'Register a backup passkey first.'],
	PASSKEY_LIMIT: ['最多可登记十把通行密钥。', 'You can register up to ten passkeys.'],
	PASSKEY_LABEL: ['请输入设备名称。', 'Enter a device name.'],
	GIT_SOURCE_CONFLICT: ['Git 有更新，请先处理版本冲突。', 'Git has changed. Resolve the version conflict first.'],
	PUBLICATION_PAUSED: ['网页发布暂未开启。', 'Web publication is currently paused.'],
};

function copyError(error) {
	return errors[error.code] || (error.name === 'NotAllowedError'
		? ['通行密钥验证已取消或超时。', 'Passkey verification was cancelled or timed out.']
		: authError(error));
}

export function mountPublicationPanel(panel, { id, api, current, record, hasUnsavedChanges, tell, reload, manual }) {
	const endpoint = 'documents/' + encodeURIComponent(id) + '/publication';
	const keyEndpoint = 'publication/keys';
	const post = (path, data) => api(path, { method: 'POST', body: JSON.stringify(data) });
	const valid = () => current() && panel.isConnected && !panel.hidden;
	const verify = async (path, data) => {
		const { challengeId, options } = await post(path, data);
		const response = await startAuthentication({ optionsJSON: options });
		return { ...data, challengeId, response };
	};

	let running = false, timer, loadCount = 0, job, conflict, enabled = false, loadedKeys = false;
	let pendingRegistration;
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
		'发布已保存的版本。设备验证后稿件进入公开 Git，检查通过后自动上线。',
		'Publish the saved revision. Device verification sends it to public Git, where it deploys after checks pass.',
	], 'field-help'), publish, status, link);
	const conflictPanel = el('div', '', 'field');
	conflictPanel.hidden = true;
	const methods = el('details');
	methods.append(el('summary', ['通行密钥', 'Passkeys']));
	const devices = el('ul', '', 'audit-list');
	const name = el('input'), code = el('input');
	name.type = 'text';
	name.maxLength = 64;
	code.type = 'password';
	code.maxLength = 64;
	code.autocomplete = 'off';
	const recovery = el('details');
	recovery.append(el('summary', ['使用运维登记凭证', 'Use an enrollment code']),
		field(['一次性登记凭证', 'One-time enrollment code'], code, [
			'用于首次登记或所有密钥丢失时恢复。恢复成功后会撤销之前的发布密钥。',
			'Use for first enrollment or if all keys are lost. Successful recovery revokes the previous publishing keys.',
		]));
	const registerKey = button(['登记通行密钥', 'Register passkey'], () => run(register), 'quiet-button');
	methods.append(devices, field(['设备名称', 'Device name'], name), recovery, registerKey);
	function cancelRegistration() {
		pendingRegistration = undefined;
		bind(registerKey, ['登记通行密钥', 'Register passkey']);
	}
	name.addEventListener('input', cancelRegistration);
	methods.addEventListener('toggle', () => {
		if (methods.open && !loadedKeys) void listKeys().catch(error => tell(copyError(error)));
		if (!methods.open) {
			code.value = '';
			cancelRegistration();
		}
	});
	panel.append(publication, conflictPanel, methods, manual);

	async function run(action) {
		if (running || !valid()) return;
		running = true;
		update();
		try { await action(); }
		catch (error) { if (valid()) tell(copyError(error)); }
		finally { running = false; update(); }
	}

	function update() {
		const currentJob = job?.revision === record().revision;
		const canRetry = currentJob && job.state === 'failed' && retryable.has(job.errorCode);
		publish.disabled = running || Boolean(conflict) || (currentJob && !canRetry);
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
		const proof = await verify(endpoint + '/challenge', { revision });
		const result = await post(endpoint + '/start', proof);
		if (!valid()) return;
		job = result.job;
		update();
		await refresh();
	}

	async function listKeys() {
		const { keys } = await api(keyEndpoint);
		if (!valid()) return;
		loadedKeys = true;
		devices.replaceChildren();
		for (const item of keys) {
			const row = el('li');
			row.append(el('span', item.label));
			if (keys.length > 1) row.append(button(['撤销', 'Revoke'], () => run(async () => {
				const proof = await verify(keyEndpoint + '/remove-options', { id: item.id });
				await post(keyEndpoint + '/remove', proof);
				await listKeys();
			}), 'quiet-button'));
			devices.append(row);
		}
		if (!keys.length) devices.append(el('li', ['尚未登记通行密钥。', 'No passkeys registered.']));
	}

	async function register() {
		const label = name.value.trim();
		if (!label) {
			name.focus();
			return tell(errors.PASSKEY_LABEL);
		}
		const recoveryCode = code.value.trim();
		code.value = '';
		const offer = pendingRegistration ?? await post(keyEndpoint + '/add-options', { label, ...(recoveryCode ? { recoveryCode } : {}) });
		if (offer.verifyExisting) {
			const response = await startAuthentication({ optionsJSON: offer.options });
			const registration = await post(keyEndpoint + '/add-authorize', { label, challengeId: offer.challengeId, response });
			if (!valid() || name.value.trim() !== label || !methods.open) return;
			pendingRegistration = registration;
			bind(registerKey, ['继续登记新设备', 'Continue enrolling the new device']);
			tell(['已验证现有密钥。请继续登记新设备。', 'Existing passkey verified. Continue enrolling the new device.']);
			return;
		}
		cancelRegistration();
		const response = await startRegistration({ optionsJSON: offer.options });
		await post(keyEndpoint + '/register', { label, challengeId: offer.challengeId, response });
		if (!valid()) return;
		name.value = '';
		recovery.open = false;
		tell(['通行密钥已登记。', 'Passkey registered.']);
		await listKeys();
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
