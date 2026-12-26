import { bind, button, el, field, word } from './ui.js';
import { authError } from './auth-copy.js';

function formatSecret(secret) {
	return secret.replace(/(.{4})/g, '$1 ').trim();
}

function downloadRecoveryCodes(codes) {
	const content = [
		'Telysta 超级管理员两步验证（2FA）一次性备用恢复码',
		'请妥善离线保存。每个恢复码仅可使用一次。',
		'',
		...codes,
		'',
	].join('\n');
	const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = 'telysta-2fa-recovery-codes.txt';
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderRecoveryGrid(container, codes, report) {
	container.replaceChildren();
	container.append(
		el(
			'p',
			[
				'以下 8 个备用恢复码仅在此刻显示一次。若手机丢失，可用其中任意一个恢复码登录，每个仅限使用一次。',
				'These 8 recovery codes are shown only once. Save them securely; each can be used once if you lose your authenticator.',
			],
			'field-help',
		),
	);
	const grid = el('ol', '', 'totp-recovery-grid');
	for (const code of codes) {
		const li = el('li');
		li.append(el('code', code));
		grid.append(li);
	}
	const tools = el('div', '', 'totp-recovery-tools');
	const copyAllBtn = button(
		['复制全部恢复码', 'Copy all codes'],
		async () => {
			try {
				await navigator.clipboard.writeText(codes.join('\n'));
				bind(copyAllBtn, ['已复制', 'Copied']);
				setTimeout(() => {
					if (copyAllBtn.isConnected) bind(copyAllBtn, ['复制全部恢复码', 'Copy all codes']);
				}, 1800);
				report?.(['恢复码已复制到剪贴板。', 'Recovery codes copied.'], 'success');
			} catch {
				report?.(['无法自动复制，请手动记录。', 'Could not copy automatically.'], 'error');
			}
		},
		'secondary',
	);
	tools.append(
		copyAllBtn,
		button(['下载为文本', 'Download .txt'], () => downloadRecoveryCodes(codes), 'quiet-button'),
	);
	container.append(grid, tools);
}

export async function mountAdminTotpSection({ container, api, report }) {
	const section = el('div', '', 'profile-totp');
	container.append(section);

	let state = { enabled: false, verifiedAt: null, recoveryCodesRemaining: 0 };

	async function loadState() {
		try {
			state = await api('auth/2fa');
		} catch {
			return;
		}
		render();
	}

	function openSetupDialog() {
		const dialog = el('dialog', '', 'console-confirm totp-dialog');
		const title = el('h2', ['开启两步验证（TOTP 2FA）', 'Enable Two-Factor Authentication']);
		title.id = 'totp-setup-heading';
		dialog.setAttribute('aria-labelledby', title.id);

		const body = el('div', '', 'totp-dialog__body');
		const notice = el('p', '', 'field-error');
		notice.setAttribute('role', 'status');
		let busy = false;

		function renderPasswordStep() {
			body.replaceChildren();
			notice.textContent = '';
			const form = el('form');
			const pw = el('input');
			pw.type = 'password';
			pw.autocomplete = 'current-password';
			pw.required = true;
			pw.maxLength = 512;
			const actions = el('div', '', 'dialog-actions');
			const cancel = button(['取消', 'Cancel'], () => dialog.close());
			const next = button(['生成二维码', 'Generate QR code'], () => {}, 'primary');
			next.type = 'submit';
			actions.append(cancel, next);
			form.append(
				el(
					'p',
					[
						'兼容 Apple 密码、Bitwarden、1Password、Google Authenticator 等标准验证器 App。请先输入当前密码以确认身份。',
						'Works with Apple Passwords, Bitwarden, 1Password, Google Authenticator, and any RFC 6238 app. Confirm your password to begin.',
					],
					'field-help',
				),
				field(['当前密码', 'Current password'], pw),
				actions,
			);
			form.addEventListener('submit', async (event) => {
				event.preventDefault();
				if (busy) return;
				busy = true;
				next.disabled = cancel.disabled = true;
				notice.textContent = '';
				try {
					const setup = await api('auth/2fa/setup', {
						method: 'POST',
						body: JSON.stringify({ currentPassword: pw.value }),
					});
					renderVerifyStep(setup);
				} catch (error) {
					notice.textContent = word(authError(error));
				} finally {
					busy = false;
					next.disabled = cancel.disabled = false;
				}
			});
			body.append(form);
			requestAnimationFrame(() => pw.focus());
		}

		function renderVerifyStep(setup) {
			body.replaceChildren();
			notice.textContent = '';
			const qrWrap = el('div', '', 'totp-qr-wrap');
			const img = document.createElement('img');
			img.src = setup.qrSvgDataUrl;
			img.alt = word(['两步验证二维码', '2FA setup QR code']);
			img.width = 184;
			img.height = 184;
			qrWrap.append(img);

			const secretBox = el('div', '', 'totp-secret-box');
			const secretCode = el('code', formatSecret(setup.secret));
			const copySecret = button(
				['复制密钥', 'Copy key'],
				async () => {
					try {
						await navigator.clipboard.writeText(setup.secret);
						bind(copySecret, ['已复制', 'Copied']);
						setTimeout(() => {
							if (copySecret.isConnected) bind(copySecret, ['复制密钥', 'Copy key']);
						}, 1800);
						report?.(['手动密钥已复制。', 'Secret key copied.'], 'success');
					} catch {
						report?.(['无法自动复制，请手动记录。', 'Could not copy automatically.'], 'error');
					}
				},
				'quiet-button',
			);
			secretBox.append(secretCode, copySecret);

			const form = el('form');
			const codeInput = el('input', '', 'code-input');
			codeInput.inputMode = 'numeric';
			codeInput.autocomplete = 'one-time-code';
			codeInput.pattern = '[0-9]{6}';
			codeInput.maxLength = 6;
			codeInput.placeholder = '000000';
			codeInput.required = true;

			const actions = el('div', '', 'dialog-actions');
			const cancel = button(['取消', 'Cancel'], () => dialog.close());
			const submit = button(['确认并启用', 'Verify & enable'], () => {}, 'primary');
			submit.type = 'submit';
			actions.append(cancel, submit);

			form.append(
				el(
					'p',
					[
						'请用验证器 App 扫描下方二维码（或手动录入密钥），然后输入显示的 6 位动态验证码：',
						'Scan this QR code in your authenticator app (or enter the key manually), then enter the 6-digit code:',
					],
					'field-help',
				),
				qrWrap,
				secretBox,
				field(['6 位动态验证码', '6-digit verification code'], codeInput),
				actions,
			);

			form.addEventListener('submit', async (event) => {
				event.preventDefault();
				if (busy) return;
				busy = true;
				submit.disabled = cancel.disabled = true;
				notice.textContent = '';
				try {
					const enabled = await api('auth/2fa/enable', {
						method: 'POST',
						body: JSON.stringify({ code: codeInput.value.trim() }),
					});
					state = {
						enabled: true,
						verifiedAt: enabled.verifiedAt,
						recoveryCodesRemaining: enabled.recoveryCodesRemaining,
					};
					render();
					renderDoneStep(enabled.recoveryCodes);
					report?.(['两步验证已开启，请妥善保存备用恢复码。', '2FA enabled. Save your recovery codes.'], 'success');
				} catch (error) {
					notice.textContent = word(authError(error));
					codeInput.focus();
				} finally {
					busy = false;
					submit.disabled = cancel.disabled = false;
				}
			});
			body.append(form);
			requestAnimationFrame(() => codeInput.focus());
		}

		function renderDoneStep(codes) {
			body.replaceChildren();
			notice.textContent = '';
			const wrap = el('div');
			renderRecoveryGrid(wrap, codes, report);
			const actions = el('div', '', 'dialog-actions');
			actions.append(button(['我已保存恢复码', 'I saved my codes'], () => dialog.close(), 'primary'));
			body.append(wrap, actions);
		}

		dialog.append(title, notice, body);
		dialog.addEventListener('cancel', (event) => {
			if (busy) event.preventDefault();
		});
		dialog.addEventListener('close', () => dialog.remove());
		document.body.append(dialog);
		dialog.showModal();
		renderPasswordStep();
	}

	function openManageDialog(action) {
		const isDisable = action === 'disable';
		const dialog = el('dialog', '', 'console-confirm totp-dialog');
		const title = el(
			'h2',
			isDisable
				? ['关闭两步验证', 'Disable Two-Factor Authentication']
				: ['重置备用恢复码', 'Regenerate recovery codes'],
		);
		const notice = el('p', '', 'field-error');
		notice.setAttribute('role', 'status');
		const body = el('div', '', 'totp-dialog__body');

		const form = el('form');
		const pw = el('input');
		pw.type = 'password';
		pw.autocomplete = 'current-password';
		pw.required = true;
		pw.maxLength = 512;

		const code = el('input', '', 'code-input');
		code.autocomplete = 'one-time-code';
		code.maxLength = 16;
		code.required = true;
		code.placeholder = isDisable ? '000000 / XXXX-XXXX' : '000000';

		const actions = el('div', '', 'dialog-actions');
		const cancel = button(['取消', 'Cancel'], () => dialog.close());
		const submit = button(
			isDisable ? ['确认关闭', 'Disable 2FA'] : ['生成新恢复码', 'Regenerate codes'],
			() => {},
			isDisable ? 'danger-button' : 'primary',
		);
		submit.type = 'submit';
		actions.append(cancel, submit);

		form.append(
			el(
				'p',
				isDisable
					? [
							'关闭后登录仅需密码，旧的验证器绑定与备用恢复码将全部失效。',
							'Disabling 2FA removes your authenticator binding and invalidates all recovery codes.',
						]
					: [
							'生成新的一组 8 个恢复码后，先前未使用的恢复码将立即作废。',
							'Generating 8 new recovery codes immediately invalidates any previous unused codes.',
						],
				'field-help',
			),
			field(['当前密码', 'Current password'], pw),
			field(
				isDisable ? ['6 位动态码或备用恢复码', '6-digit code or recovery code'] : ['6 位动态验证码', '6-digit code'],
				code,
			),
			actions,
		);

		let busy = false;
		form.addEventListener('submit', async (event) => {
			event.preventDefault();
			if (busy) return;
			busy = true;
			submit.disabled = cancel.disabled = true;
			notice.textContent = '';
			try {
				const res = await api(isDisable ? 'auth/2fa/disable' : 'auth/2fa/recovery-codes', {
					method: 'POST',
					body: JSON.stringify({ currentPassword: pw.value, code: code.value.trim() }),
				});
				if (isDisable) {
					state = { enabled: false, verifiedAt: null, recoveryCodesRemaining: 0 };
					render();
					dialog.close();
					report?.(['两步验证已关闭。', 'Two-factor authentication disabled.'], 'success');
				} else {
					state.recoveryCodesRemaining = res.recoveryCodesRemaining;
					render();
					body.replaceChildren();
					const wrap = el('div');
					renderRecoveryGrid(wrap, res.recoveryCodes, report);
					const doneActions = el('div', '', 'dialog-actions');
					doneActions.append(button(['我已保存恢复码', 'I saved my codes'], () => dialog.close(), 'primary'));
					body.append(wrap, doneActions);
					report?.(['已生成新的备用恢复码。', 'New recovery codes generated.'], 'success');
				}
			} catch (error) {
				notice.textContent = word(authError(error));
			} finally {
				busy = false;
				submit.disabled = cancel.disabled = false;
			}
		});

		body.append(form);
		dialog.append(title, notice, body);
		dialog.addEventListener('close', () => dialog.remove());
		document.body.append(dialog);
		dialog.showModal();
		requestAnimationFrame(() => pw.focus());
	}

	function render() {
		section.replaceChildren();
		const head = el('div', '', 'profile-totp__head');
		const statusPill = el(
			'span',
			state.enabled ? ['已开启', 'Enabled'] : ['未开启', 'Not enabled'],
			state.enabled ? 'sync-pill sync-pill--ok' : 'sync-pill',
		);
		head.append(el('h3', ['两步验证（TOTP 2FA）', 'Two-Factor Authentication (TOTP)']), statusPill);

		const desc = el(
			'p',
			state.enabled
				? [
						`超级管理员登录时需额外校验 6 位动态验证码。当前剩余 ${state.recoveryCodesRemaining} / 8 个一次性备用恢复码。`,
						`Required on superadmin sign-in. ${state.recoveryCodesRemaining} of 8 one-time recovery codes remaining.`,
					]
				: [
						'强烈建议超级管理员开启基于验证器 App（TOTP）的两步验证，防止密码泄露导致站点被接管。',
						'Recommended for the site owner. Adds a 6-digit authenticator check on every sign-in.',
					],
			'field-help',
		);

		const actions = el('div', '', 'form-actions');
		if (state.enabled) {
			actions.append(
				button(['重置备用恢复码', 'Regenerate recovery codes'], () => openManageDialog('regenerate'), 'secondary'),
				button(['关闭两步验证', 'Disable 2FA'], () => openManageDialog('disable'), 'danger-button'),
			);
		} else {
			actions.append(button(['开启两步验证', 'Enable 2FA'], openSetupDialog, 'secondary'));
		}

		section.append(head, desc, actions);
		bind(statusPill, state.enabled ? ['已开启', 'Enabled'] : ['未开启', 'Not enabled']);
	}

	render();
	await loadState();
}
