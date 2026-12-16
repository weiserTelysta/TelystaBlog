import { el, locale, setLocale } from './ui.js';
import { authError, authText, errors, syncPasswordEye } from './auth-copy.js';
import { renderProfile } from './profile.js';

export { authError };

export function initAuthentication({
	api,
	authenticated,
	profileUpdated,
	adminEntry,
	embeddedAuth = false
}) {
	const $ = (selector) => document.querySelector(selector),
		form = $('#login-form'),
		fieldNames = ['identifier', 'username', 'email', 'password', 'code'];
	let entry = {},
		mode = 'login',
		busy = false,
		needsUsername = false,
		timer,
		checkTimer,
		checkGeneration = 0;
	const fragment = new URLSearchParams(location.hash.slice(1));
	let setupToken = fragment.get('setup');
	if (setupToken) {
		const url = new URL(location.href);
		url.hash = '';
		history.replaceState({}, '', url.pathname + url.search);
	}
	const sentTimes = new Map(),
		value = (name) => $('#' + name).value;
	function errorsOff() {
		for (const name of fieldNames) {
			$('#' + name).setCustomValidity('');
			$('#' + name).removeAttribute('aria-invalid');
			$('#' + name + '-error').textContent = '';
		}
		$('#login-status').textContent = '';
	}
	function cooldown() {
		const left = Math.max(
			0,
			Math.ceil(
				((sentTimes.get(value('email').trim().toLowerCase()) || 0) +
					60000 -
					Date.now()) /
					1000
			)
		);
		$('#send-code').disabled = busy || left > 0;
		$('#send-code').textContent = left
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
		const shown = {
			identifier: mode === 'login',
			username:
				mode === 'register' ||
				mode === 'owner' ||
				(mode === 'reset' && needsUsername),
			email: mode !== 'login',
			password: true,
			code: mode === 'register' || mode === 'reset'
		};
		for (const name of fieldNames) {
			$('#' + name + '-field').hidden = !shown[name];
			$('#' + name).disabled = !shown[name] || busy;
			$('#' + name).required = !!shown[name];
			document.querySelector(`label[for="${name}"]`).textContent = text[name];
		}
		$('#email').readOnly = mode === 'owner' || adminEntry;
		$('#send-code').hidden = mode === 'owner';
		$('#username').readOnly = false;
		$('#password').autocomplete =
			mode === 'login' ? 'current-password' : 'new-password';
		$('#password-help').hidden = mode === 'login';
		$('#password-help').textContent = text.passwordHelp;
		$('#username-help').textContent = text.usernameHelp;
		$('#code-expiry').textContent = text.expiry;
		const rememberField = $('#remember-field'),
			rememberBox = $('#remember'),
			rememberText = $('#remember-text');
		if (rememberField && rememberBox && rememberText) {
			rememberField.hidden = mode !== 'login';
			rememberBox.disabled = mode !== 'login' || busy;
			rememberText.textContent = text.remember;
		}
		$('#sign-in').textContent =
			mode === 'login' ? text.login : text[mode + 'Submit'];
		$('#sign-in').disabled = busy;
		$('#password-toggle').disabled = busy;
		syncPasswordEye($('#password-toggle'), $('#password'));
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
					const registerTab = makeTab(
						'register',
						'register',
						adminEntry ? '/console/?view=register' : null
					);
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
			if (adminEntry && entry.setupRequired)
				options.append(el('p', text.setupHint, 'field-help'));
		} else link('back', 'login');
	}
	function setBusy(next) {
		busy = next;
		render();
	}
	function show(next, historyUpdate = true) {
		if (busy) return;
		mode = ['login', 'register', 'reset', 'owner'].includes(next)
			? next
			: 'login';
		if (adminEntry && mode === 'register') mode = 'login';
		checkGeneration++;
		clearTimeout(checkTimer);
		needsUsername = false;
		errorsOff();
		$('#password').value = '';
		$('#password').type = 'password';
		$('#code').value = '';
		$('#username-status').textContent = '';
		if (mode === 'owner') {
			$('#email').value = entry.email || 'weiser@telysta.com';
			$('#username').value = entry.username || 'telysta';
		}
		if (historyUpdate) {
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
		const input = fieldNames.includes(error.field)
			? $('#' + error.field)
			: null;
		if (input && !input.disabled) {
			input.setAttribute('aria-invalid', 'true');
			$('#' + error.field + '-error').textContent = authError(error);
			input.focus();
		}
	}
	async function accept(user) {
		$('#password').value = '';
		$('#code').value = '';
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
	for (const name of fieldNames)
		$('#' + name).addEventListener('input', () => {
			$('#' + name).setCustomValidity('');
			$('#' + name).removeAttribute('aria-invalid');
			$('#' + name + '-error').textContent = '';
			if (name === 'email') {
				$('#code').value = '';
				cooldown();
			}
		});
	$('#username').addEventListener('input', () => {
		const ticket = ++checkGeneration;
		clearTimeout(checkTimer);
		$('#username-status').textContent = '';
		const username = value('username');
		if (!/^[a-z][a-z0-9_-]{2,23}$/i.test(username)) return;
		checkTimer = setTimeout(async () => {
			$('#username-status').textContent = authText().checking;
			try {
				const result = await api(
					'auth/username?value=' + encodeURIComponent(username)
				);
				if (ticket === checkGeneration)
					$('#username-status').textContent = result.available
						? authText().available
						: authText().unavailable;
			} catch {
				if (ticket === checkGeneration) $('#username-status').textContent = '';
			}
		}, 500);
	});
	$('#send-code').addEventListener('click', async () => {
		if (busy || !$('#email').reportValidity()) return;
		const email = value('email').trim().toLowerCase(),
			purpose = mode === 'reset' ? 'reset' : 'register';
		errorsOff();
		setBusy(true);
		$('#login-status').textContent = authText().sending;
		let focus = false;
		try {
			await api('auth/code', {
				method: 'POST',
				body: JSON.stringify({ email, purpose })
			});
			sentTimes.set(email, Date.now());
			$('#login-status').textContent = authText().sent;
			focus = true;
		} catch (error) {
			failure(error);
		} finally {
			setBusy(false);
			if (focus) $('#code').focus();
		}
	});
	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (busy) return;
		errorsOff();
		if (
			mode !== 'login' &&
			([...value('password')].length < 6 ||
				[...value('password')].length > 128)
		) {
			$('#password').setCustomValidity(authText().passwordHelp);
			$('#password').reportValidity();
			return;
		}
		if (!form.reportValidity()) return;
		const email = value('email').trim().toLowerCase(),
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
					: {
							email,
							password,
							code: value('code'),
							...(mode === 'register' || needsUsername ? { username } : {})
						};
		setBusy(true);
		$('#login-status').textContent = authText().working;
		try {
			const result = await api('auth/' + path, {
				method: 'POST',
				body: JSON.stringify(payload)
			});
			if (mode === 'reset') {
				setBusy(false);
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
	show(new URL(location.href).searchParams.get('view') || 'login', false);
	return {
		configure(next) {
			entry = next || {};
			if (adminEntry) {
				$('#email').value = entry.email || 'weiser@telysta.com';
				$('#identifier').value = entry.username || 'telysta';
				if (setupToken && entry.setupRequired) show('owner', false);
			}
			render();
		},
		resume: accept,
		show,
		unavailable() {
			$('#loading').hidden = true;
			$('#login').hidden = false;
			$('#login-status').textContent =
				locale() === 'en'
					? errors.HTTP_503
					: '暂时无法读取登录状态，请稍后刷新。';
		},
		async profile(container, user) {
			await renderProfile({
				container,
				user,
				api,
				profileUpdated,
				onOpenReset(email) {
					$('#account').hidden = true;
					$('#login').hidden = false;
					$('#email').value = email;
					show('reset');
				}
			});
		}
	};
}
