import { el, locale, setLocale } from './ui.js';
import { authError, authText, errors, syncPasswordEye } from './auth-copy.js';
import { renderProfile } from './profile.js';
import { isValidUsername, normalizeUsername } from '../../../shared/contracts/usernames';
import { DISCUSSION_AUTH_READY, DISCUSSION_AUTH_RESIZE } from '../../../shared/contracts/discussionAuth';

export { authError };

export function initAuthentication({
	api,
	authenticated,
	profileUpdated,
	embeddedAuth = false,
	notify
}) {
	const $ = (selector) => document.querySelector(selector),
		form = $('#login-form'),
		fieldNames = ['identifier', 'username', 'email', 'code', 'totp', 'password', 'confirm-password'];
	let entry = {},
		mode = 'login',
		resetStep = 1,
		resetToken = null,
		resetEmail = '',
		totpChallengeToken = null,
		openedFromAccount = false,
		busy = false,
		needsUsername = false,
		timer,
		checkTimer,
		checkGeneration = 0;
	function consumeSetupToken() {
		const frag = new URLSearchParams(location.hash.slice(1));
		const next = frag.get('setup');
		if (!next) return false;
		setupToken = next;
		const url = new URL(location.href);
		url.hash = '';
		history.replaceState({}, '', url.pathname + url.search);
		return true;
	}
	let setupToken = null;
	consumeSetupToken();
	window.addEventListener('hashchange', () => {
		if (consumeSetupToken() && entry.setupRequired) {
			show('owner', false);
		}
	});
	const sentTimes = new Map(),
		inFlightCodes = new Set(),
		value = (name) => $('#' + name).value;

	function errorsOff() {
		for (const name of fieldNames) {
			$('#' + name).setCustomValidity('');
			$('#' + name).removeAttribute('aria-invalid');
			$('#' + name + '-error').textContent = '';
		}
		$('#login-status').textContent = '';
	}

	function cooldownKey(emailStr = value('email').trim().toLowerCase(), purposeStr = mode === 'reset' ? 'reset' : 'register') {
		return `${purposeStr}:${emailStr}`;
	}

	function cooldown() {
		const key = cooldownKey();
		const left = Math.max(
			0,
			Math.ceil(((sentTimes.get(key) || 0) + 60000 - Date.now()) / 1000)
		);
		const sendBtn = $('#send-code');
		sendBtn.disabled = busy || left > 0 || inFlightCodes.has(key);
		sendBtn.textContent = left
			? locale() === 'en'
				? `Resend in ${left}s`
				: `${left} 秒后重发`
			: authText().send;
	}

	function render() {
		const text = authText();
		$('#loading').textContent = text.loading;
		$('#login-title').textContent = text[mode];
		$('#auth-language').textContent = locale() === 'zh' ? 'English' : '中文';
		$('#auth-language').lang = locale() === 'zh' ? 'en' : 'zh-CN';

		const isReset = mode === 'reset';
		const isResetStep1 = isReset && resetStep === 1;
		const isResetStep2 = isReset && resetStep === 2;

		const stepsEl = $('#reset-steps');
		if (stepsEl) {
			stepsEl.hidden = !isReset;
			$('#reset-step-1-label').textContent = text.resetStep1;
			$('#reset-step-2-label').textContent = text.resetStep2;
			$('#reset-step-1').classList.toggle('is-active', isResetStep1);
			$('#reset-step-1').classList.toggle('is-done', isResetStep2);
			$('#reset-step-2').classList.toggle('is-active', isResetStep2);
		}
		const summaryEl = $('#reset-summary');
		if (summaryEl) {
			summaryEl.hidden = !isResetStep2;
			$('#reset-summary-text').textContent = `${text.resetVerified}${resetEmail}`;
			$('#reset-edit-email').textContent = text.resetEditEmail;
			$('#reset-edit-email').disabled = busy;
		}

		const shown = {
			identifier: mode === 'login',
			username:
				mode === 'register' ||
				mode === 'owner' ||
				(isResetStep2 && needsUsername),
			email: mode === 'register' || isResetStep1,
			code: mode === 'register' || isResetStep1,
			totp: mode === 'totp',
			password: (mode !== 'reset' && mode !== 'totp') || isResetStep2,
			'confirm-password': mode === 'register' || mode === 'owner' || isResetStep2
		};
		const labelKeys = {
			identifier: 'identifier',
			username: 'username',
			email: 'email',
			code: 'code',
			totp: 'totpCode',
			password: isResetStep2 ? 'newPassword' : 'password',
			'confirm-password': isResetStep2 ? 'confirmNewPassword' : 'confirmPassword'
		};
		for (const name of fieldNames) {
			$('#' + name + '-field').hidden = !shown[name];
			$('#' + name).disabled = !shown[name] || busy;
			$('#' + name).required = !!shown[name];
			document.querySelector(`label[for="${name}"]`).textContent = text[labelKeys[name]];
		}
		$('#email').readOnly = false;
		$('#send-code').hidden = !shown.email;
		$('#username').readOnly = false;
		$('#password').autocomplete =
			mode === 'login' ? 'current-password' : 'new-password';
		$('#confirm-password').autocomplete = 'new-password';
		$('#password-help').hidden = mode === 'login' || mode === 'totp' || !shown.password;
		$('#password-help').textContent = text.passwordHelp;
		$('#username-help').textContent = text.usernameHelp;
		$('#code-expiry').textContent = text.expiry;
		if ($('#totp-help')) $('#totp-help').textContent = text.totpHelp;

		const rememberField = $('#remember-field'),
			rememberBox = $('#remember'),
			rememberText = $('#remember-text');
		if (rememberField && rememberBox && rememberText) {
			rememberField.hidden = mode !== 'login';
			rememberBox.disabled = mode !== 'login' || busy;
			rememberText.textContent = text.remember;
		}
		$('#sign-in').textContent =
			mode === 'login'
				? text.login
				: mode === 'totp'
					? text.totpSubmit
					: isResetStep1
						? text.resetNext
						: text[mode + 'Submit'];
		$('#sign-in').disabled = busy;
		$('#password-toggle').disabled = busy;
		$('#confirm-password-toggle').disabled = busy;
		syncPasswordEye($('#password-toggle'), $('#password'));
		syncPasswordEye($('#confirm-password-toggle'), $('#confirm-password'));
		form.setAttribute('aria-busy', String(busy));
		cooldown();

		const switcher = $('#auth-switcher'),
			title = $('#login-title');
		if (switcher && title) {
			const makeTab = (key, next, hrefOverride) => {
				const a = el('a', text[key], 'auth-switcher__alt');
				if (hrefOverride) {
					a.href = hrefOverride;
				} else {
					const url = new URL(location.href);
					url.searchParams.set('view', next);
					a.href = url.pathname + url.search;
					a.addEventListener('click', (event) => {
						if (
							event.button ||
							event.ctrlKey ||
							event.metaKey ||
							event.shiftKey ||
							event.altKey
						)
							return;
						event.preventDefault();
						if (!busy) show(next);
					});
				}
				a.setAttribute('aria-disabled', String(busy));
				return a;
			};
			if (mode === 'login' || mode === 'register') {
				switcher.classList.add('auth-switcher--tabs');
				const sep = el('span', '/', 'auth-switcher__sep');
				sep.setAttribute('aria-hidden', 'true');
				if (mode === 'login') {
					const registerTab = makeTab('register', 'register', null);
					switcher.replaceChildren(title, sep, registerTab);
				} else {
					const loginTab = makeTab('login', 'login', null);
					switcher.replaceChildren(loginTab, sep, title);
				}
			} else {
				switcher.classList.remove('auth-switcher--tabs');
				switcher.replaceChildren(title);
			}
		}

		const options = $('#auth-modes');
		options.replaceChildren();
		function link(key, next) {
			const a = el('a', text[key], 'text-button');
			const url = new URL(location.href);
			url.searchParams.set('view', next);
			a.href = url.pathname + url.search;
			a.setAttribute('aria-disabled', String(busy));
			a.addEventListener('click', (event) => {
				if (
					event.button ||
					event.ctrlKey ||
					event.metaKey ||
					event.shiftKey ||
					event.altKey
				)
					return;
				event.preventDefault();
				if (!busy) show(next);
			});
			options.append(a);
		}
		if (mode === 'login') {
			link('reset', 'reset');
			if (setupToken && entry.setupRequired)
				options.append(el('p', text.setupHint, 'field-help'));
		} else if (openedFromAccount && mode === 'reset') {
			const returnBtn = el('button', text.backToAccount, 'text-button');
			returnBtn.type = 'button';
			returnBtn.addEventListener('click', () => {
				openedFromAccount = false;
				$('#login').hidden = true;
				$('#account').hidden = false;
			});
			options.append(returnBtn);
		} else if (mode === 'totp') {
			const backBtn = el('button', text.totpBack, 'text-button');
			backBtn.type = 'button';
			backBtn.disabled = busy;
			backBtn.addEventListener('click', () => {
				if (!busy) show('login', false);
			});
			options.append(backBtn);
		} else {
			link('back', 'login');
		}
	}

	function setBusy(next) {
		busy = next;
		render();
	}

	function show(next, historyUpdate = true) {
		if (busy) return;
		mode = ['login', 'register', 'reset', 'owner', 'totp'].includes(next)
			? next
			: 'login';
		if (mode !== 'reset') openedFromAccount = false;
		if (mode !== 'totp') totpChallengeToken = null;
		resetStep = 1;
		resetToken = null;
		resetEmail = '';
		checkGeneration++;
		clearTimeout(checkTimer);
		needsUsername = false;
		errorsOff();
		$('#password').value = '';
		$('#password').type = 'password';
		$('#confirm-password').value = '';
		$('#confirm-password').type = 'password';
		$('#code').value = '';
		if ($('#totp')) $('#totp').value = '';
		$('#username-status').textContent = '';
		if (historyUpdate && mode !== 'totp') {
			const url = new URL(location.href);
			url.searchParams.set('view', mode);
			if (embeddedAuth) history.replaceState({}, '', url.pathname + url.search);
			else history.pushState({}, '', url.pathname + url.search);
		}
		render();
	}

	function failure(error) {
		setBusy(false);
		$('#login-status').textContent = authError(error);
		if (error.code === 'USERNAME_REQUIRED') {
			needsUsername = true;
			render();
		}
		if (error.code === 'TOTP_CHALLENGE_EXPIRED') {
			totpChallengeToken = null;
			show('login', false);
			$('#login-status').textContent = authError(error);
			$('#password').focus();
			return;
		}
		const fieldKey = error.field === 'confirmPassword' ? 'confirm-password' : error.field;
		const input = fieldNames.includes(fieldKey) ? $('#' + fieldKey) : null;
		if (input && !input.disabled) {
			input.setAttribute('aria-invalid', 'true');
			$('#' + fieldKey + '-error').textContent = authError(error);
			input.focus();
		}
	}

	async function accept(user) {
		$('#password').value = '';
		$('#confirm-password').value = '';
		$('#code').value = '';
		if ($('#totp')) $('#totp').value = '';
		totpChallengeToken = null;
		openedFromAccount = false;
		if (user.role === 'admin' && user.needsSetup) {
			document.body.removeAttribute('data-authenticated');
			$('#account').hidden = true;
			$('#login').hidden = false;
			$('#loading').hidden = true;
			busy = false;
			show('owner', false);
			return;
		}
		await authenticated(user);
	}

	$('#auth-language').addEventListener('click', () =>
		setLocale(locale() === 'zh' ? 'en' : 'zh')
	);
	window.addEventListener('console-locale-change', () => {
		errorsOff();
		render();
	});
	$('#password-toggle').addEventListener('click', () => {
		$('#password').type =
			$('#password').type === 'password' ? 'text' : 'password';
		syncPasswordEye($('#password-toggle'), $('#password'));
	});
	$('#confirm-password-toggle').addEventListener('click', () => {
		$('#confirm-password').type =
			$('#confirm-password').type === 'password' ? 'text' : 'password';
		syncPasswordEye($('#confirm-password-toggle'), $('#confirm-password'));
	});
	$('#reset-edit-email')?.addEventListener('click', () => {
		if (busy) return;
		resetStep = 1;
		resetToken = null;
		needsUsername = false;
		$('#password').value = '';
		$('#confirm-password').value = '';
		$('#code').value = '';
		errorsOff();
		render();
		$('#email').focus();
	});

	for (const name of fieldNames)
		$('#' + name).addEventListener('input', () => {
			$('#' + name).setCustomValidity('');
			$('#' + name).removeAttribute('aria-invalid');
			$('#' + name + '-error').textContent = '';
			if (name === 'email') {
				$('#code').value = '';
				cooldown();
			}
			if (name === 'password' || name === 'confirm-password') {
				$('#confirm-password').setCustomValidity('');
				$('#confirm-password').removeAttribute('aria-invalid');
				$('#confirm-password-error').textContent = '';
			}
		});

	$('#username').addEventListener('input', () => {
		const ticket = ++checkGeneration;
		clearTimeout(checkTimer);
		$('#username-status').textContent = '';
		const raw = value('username');
		const normalized = normalizeUsername(raw);
		if (!isValidUsername(normalized)) return;
		checkTimer = setTimeout(async () => {
			$('#username-status').textContent = authText().checking;
			try {
				const result = await api(
					'auth/username?value=' + encodeURIComponent(normalized)
				);
				if (ticket === checkGeneration)
					$('#username-status').textContent = result.available
						? authText().available
						: authText().unavailable;
			} catch {
				if (ticket === checkGeneration) $('#username-status').textContent = '';
			}
		}, 400);
	});

	$('#send-code').addEventListener('click', async () => {
		if (busy || !$('#email').reportValidity()) return;
		const email = value('email').trim().toLowerCase(),
			purpose = mode === 'reset' ? 'reset' : 'register',
			key = cooldownKey(email, purpose);
		if (inFlightCodes.has(key)) return;
		errorsOff();
		// Optimistic 60s countdown: immediately reflect cooldown and focus the code box without locking the form.
		const startedAt = Date.now();
		sentTimes.set(key, startedAt);
		inFlightCodes.add(key);
		cooldown();
		$('#login-status').textContent = authText().sending;
		$('#code').focus();
		try {
			await api('auth/code', {
				method: 'POST',
				body: JSON.stringify({ email, purpose })
			});
			$('#login-status').textContent = authText().sentTo(email);
		} catch (error) {
			if (sentTimes.get(key) === startedAt) sentTimes.delete(key);
			failure(error);
		} finally {
			inFlightCodes.delete(key);
			cooldown();
		}
	});

	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (busy) return;
		errorsOff();

		const isResetStep1 = mode === 'reset' && resetStep === 1;
		const isResetStep2 = mode === 'reset' && resetStep === 2;
		const needsConfirm = mode === 'register' || mode === 'owner' || isResetStep2;

		if (
			(mode === 'register' || mode === 'owner' || isResetStep2) &&
			([...value('password')].length < 6 || [...value('password')].length > 128)
		) {
			$('#password').setCustomValidity(authText().passwordHelp);
			$('#password').reportValidity();
			return;
		}
		if (needsConfirm && value('password') !== value('confirm-password')) {
			const msg = authText().passwordMismatch;
			$('#confirm-password').setAttribute('aria-invalid', 'true');
			$('#confirm-password-error').textContent = msg;
			$('#confirm-password').focus();
			return;
		}
		if (!form.reportValidity()) return;

		if (isResetStep1) {
			const email = value('email').trim().toLowerCase();
			const code = value('code').trim();
			setBusy(true);
			$('#login-status').textContent = authText().working;
			try {
				const result = await api('auth/reset/verify', {
					method: 'POST',
					body: JSON.stringify({ email, code })
				});
				resetToken = result.resetToken;
				resetEmail = email;
				needsUsername = !!result.needsUsername;
				resetStep = 2;
				$('#password').value = '';
				$('#confirm-password').value = '';
				setBusy(false);
				errorsOff();
				if (needsUsername) $('#username').focus();
				else $('#password').focus();
			} catch (error) {
				failure(error);
			}
			return;
		}

		if (mode === 'totp') {
			const totpCode = value('totp').trim();
			setBusy(true);
			$('#login-status').textContent = authText().working;
			try {
				const result = await api('auth/login/totp', {
					method: 'POST',
					body: JSON.stringify({
						challengeToken: totpChallengeToken,
						code: totpCode
					})
				});
				setupToken = null;
				await accept(result.user);
			} catch (error) {
				failure(error);
			} finally {
				setBusy(false);
			}
			return;
		}

		const email = isResetStep2 ? resetEmail : value('email').trim().toLowerCase(),
			password = value('password'),
			username = value('username');
		const path =
			mode === 'owner'
				? 'owner-setup'
				: mode === 'register'
					? 'register'
					: mode === 'reset'
						? 'reset'
						: 'login';
		const payload =
			mode === 'login'
				? {
						identifier: value('identifier'),
						password,
						remember: $('#remember') ? $('#remember').checked : true
					}
				: mode === 'owner'
					? { username, password, ...(setupToken ? { token: setupToken } : {}) }
					: isResetStep2
						? {
								email,
								resetToken,
								password,
								...(needsUsername ? { username } : {})
							}
						: {
								email,
								password,
								code: value('code'),
								username
							};
		setBusy(true);
		$('#login-status').textContent = authText().working;
		try {
			const result = await api('auth/' + path, {
				method: 'POST',
				body: JSON.stringify(payload)
			});
			if (mode === 'login' && result.totpRequired && result.challengeToken) {
				totpChallengeToken = result.challengeToken;
				busy = false;
				show('totp', false);
				$('#totp').focus();
				return;
			}
			if (mode === 'reset') {
				setBusy(false);
				openedFromAccount = false;
				show('login');
				$('#identifier').value = email;
				$('#login-status').textContent = authText().resetDone;
				$('#password').focus();
			} else {
				setupToken = null;
				await accept(result.user);
			}
		} catch (error) {
			failure(error);
		} finally {
			setBusy(false);
		}
	});

	const resumeTimer = () => {
		if (timer === undefined) timer = setInterval(cooldown, 1000);
		cooldown();
	};
	resumeTimer();
	window.addEventListener('pagehide', () => {
		clearInterval(timer);
		timer = undefined;
	});
	window.addEventListener('pageshow', resumeTimer);
	window.addEventListener('popstate', () =>
		show(new URL(location.href).searchParams.get('view') || 'login', false)
	);
	let readySent = false;
	let lastReportedHeight = 0;

	function measureEmbeddedHeight() {
		const main = document.querySelector('main');
		const panel = $('#login');
		if (!main || !panel || panel.hidden) return 0;
		return Math.ceil(Math.max(main.scrollHeight, main.getBoundingClientRect().height));
	}

	function postEmbeddedSize(isInitial = false) {
		if (!embeddedAuth || window.parent === window) return;
		const height = measureEmbeddedHeight();
		if (!height) return;
		if (isInitial || !readySent) {
			readySent = true;
			lastReportedHeight = height;
			window.parent.postMessage({ type: DISCUSSION_AUTH_READY, height }, location.origin);
			return;
		}
		if (Math.abs(height - lastReportedHeight) >= 2) {
			lastReportedHeight = height;
			window.parent.postMessage({ type: DISCUSSION_AUTH_RESIZE, height }, location.origin);
		}
	}

	if (embeddedAuth && typeof ResizeObserver !== 'undefined') {
		const ro = new ResizeObserver(() => postEmbeddedSize(false));
		const loginPanel = $('#login');
		if (loginPanel) ro.observe(loginPanel);
	}

	show(new URL(location.href).searchParams.get('view') || 'login', false);

	return {
		configure(next) {
			entry = next || {};
			if (setupToken && entry.setupRequired) {
				show('owner', false);
			}
			render();
			requestAnimationFrame(() => postEmbeddedSize(false));
		},
		notifyReady() {
			requestAnimationFrame(() => postEmbeddedSize(true));
		},
		resume: accept,
		show,
		unavailable() {
			document.body.removeAttribute('data-boot');
			$('#loading').hidden = true;
			$('#login').hidden = false;
			$('#login-status').textContent =
				locale() === 'en'
					? errors.HTTP_503
					: '暂时无法读取登录状态，请稍后刷新。';
			requestAnimationFrame(() => postEmbeddedSize(true));
		},
		async profile(container, user) {
			await renderProfile({
				container,
				user,
				api,
				profileUpdated,
				notify,
				onOpenReset(email) {
					openedFromAccount = true;
					$('#account').hidden = true;
					$('#login').hidden = false;
					$('#email').value = email;
					show('reset', false);
					$('#email').value = email;
					cooldown();
				}
			});
		}
	};
}
