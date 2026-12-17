import { loadTurnstile } from './turnstile.js';
import { authError } from './auth-copy.js';
import { bind, button, el, field } from './ui.js';

export const errors = {
	PUBLICATION_VERIFICATION_REQUIRED: ['请先完成发稿验证。', 'Complete publication verification first.'],
	PUBLICATION_TURNSTILE: ['请重新完成人机验证。', 'Complete the human verification again.'],
	PUBLICATION_TURNSTILE_UNAVAILABLE: [
		'人机验证暂时不可用，请重试。',
		'Human verification is unavailable. Try again.',
	],
	PUBLICATION_EMAIL_UNAVAILABLE: [
		'验证码暂时无法发送，请稍后重试。',
		'The email code could not be sent. Try again shortly.',
	],
	PUBLICATION_EMAIL_RATE: ['发送较频繁，请稍后再试。', 'Please wait before requesting another email code.'],
	GIT_SOURCE_CONFLICT: ['Git 有更新，请先处理版本冲突。', 'Git has changed. Resolve the version conflict first.'],
	PUBLICATION_PAUSED: ['网页发布暂未开启。', 'Web publication is currently paused.'],
};

export function copyError(error) {
	return errors[error.code] || authError(error);
}

export function createVerification({ post, mounted, isOpen, announce, update, run, verified }) {
	const verificationEndpoint = 'publication/verification';
	let widget,
		turnstile,
		token,
		codeExpiresAt = 0,
		resendAt = 0,
		resendTimer;

	const verification = el('div', '', 'publication-verification');
	const challenge = el('div'),
		codeStatus = el('p', '', 'field-help');
	codeStatus.setAttribute('role', 'status');
	const send = button(['发送验证码', 'Send email code'], () => run(sendCode), 'quiet-button');
	const codeForm = el('form', '', 'publication-code-form'),
		code = el('input');
	code.type = 'text';
	code.inputMode = 'numeric';
	code.autocomplete = 'one-time-code';
	code.maxLength = 6;
	code.pattern = '[0-9]{6}';
	code.required = true;
	const verify = el('button', ['验证', 'Verify'], 'primary');
	verify.type = 'submit';
	codeForm.append(field(['六位验证码', 'Six-digit code'], code), verify);
	codeForm.addEventListener('submit', (event) => {
		event.preventDefault();
		void run(confirmCode);
	});
	verification.append(challenge, send, codeStatus, codeForm);

	function sync(required, running) {
		verification.hidden = !required;
		send.disabled = running || !token || Date.now() < resendAt;
		verify.disabled = running;
		codeForm.hidden = Date.now() >= codeExpiresAt;
		bind(
			codeStatus,
			!codeForm.hidden
				? [
						'验证码已发送至站主邮箱，五分钟内有效。',
						'A code was sent to the owner email. It expires in five minutes.',
					]
				: [
						'验证后，本次会话可在 15 分钟内连续发稿。',
						'Verification allows publication for 15 minutes in this session.',
					],
		);
	}

	async function openChallenge(siteKey) {
		if (widget !== undefined) return;
		const sdk = await loadTurnstile();
		if (!isOpen() || verification.hidden || widget !== undefined) return;
		turnstile = sdk;
		widget = turnstile.render(challenge, {
			sitekey: siteKey,
			action: 'publication',
			appearance: 'interaction-only',
			size: challenge.clientWidth < 300 ? 'compact' : 'flexible',
			callback: (value) => {
				token = value;
				update();
			},
			'expired-callback': () => {
				token = undefined;
				update();
			},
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
			verified(result.verifiedUntil);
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
		codeExpiresAt = 0;
		removeChallenge();
		verified(result.verifiedUntil);
	}

	function reset() {
		removeChallenge();
		code.value = '';
		clearTimeout(resendTimer);
	}

	return { element: verification, sync, openChallenge, reset, removeChallenge };
}
