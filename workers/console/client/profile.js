import { bind, button, el, field } from './ui.js';
import { authError, authText, label, syncPasswordEye } from './auth-copy.js';

export async function renderProfile({
	container,
	user,
	api,
	profileUpdated,
	onOpenReset,
	notify
}) {
	const report = (msg, tone = 'success') => {
		if (typeof msg === 'string') status.textContent = msg;
		else bind(status, msg);
		notify?.(msg, tone);
	};
	container.replaceChildren();
	const status = el('p', '', 'form-status');
	status.setAttribute('role', 'status');
	const grid = el('div', '', 'profile-grid');

	const identityCard = el('section', '', 'console-panel profile-card');
	identityCard.append(el('h2', ['账户资料', 'Profile']));

	let currentAvatarUrl = user.avatarUrl || null;
	const avatarBlock = el('div', '', 'profile-avatar-block');
	const avatarThumb = el('div', '', 'profile-avatar-thumb');
	const renderAvatarThumb = () => {
		avatarThumb.replaceChildren();
		if (currentAvatarUrl) {
			const img = document.createElement('img');
			img.src = currentAvatarUrl;
			img.alt = user.displayName || user.username || '';
			img.addEventListener('error', () => {
				currentAvatarUrl = null;
				renderAvatarThumb();
			});
			avatarThumb.append(img);
		} else {
			const initial = [...(user.displayName || user.username || '·').trim()][0] || '·';
			avatarThumb.append(el('span', initial.toUpperCase(), 'profile-avatar-initial'));
		}
	};
	renderAvatarThumb();

	const avatarControls = el('div', '', 'profile-avatar-controls');
	const avatarInput = document.createElement('input');
	avatarInput.type = 'file';
	avatarInput.accept = 'image/png,image/jpeg,image/webp';
	avatarInput.hidden = true;
	const uploadAvatarBtn = button(label('uploadAvatar'), () => {
		avatarInput.value = '';
		avatarInput.click();
	});
	const removeAvatarBtn = button(
		label('removeAvatar'),
		async () => {
			removeAvatarBtn.disabled = true;
			uploadAvatarBtn.disabled = true;
			try {
				const res = await api('profile/avatar', { method: 'DELETE' });
				currentAvatarUrl = res.avatarUrl || null;
				user.avatarUrl = currentAvatarUrl;
				renderAvatarThumb();
				removeAvatarBtn.hidden = !currentAvatarUrl;
				profileUpdated({ ...user, avatarUrl: currentAvatarUrl }, user.id);
				report(label('removedAvatar'));
			} catch (error) {
				report(authError(error), 'error');
			} finally {
				removeAvatarBtn.disabled = false;
				uploadAvatarBtn.disabled = false;
			}
		},
		'text-button'
	);
	removeAvatarBtn.hidden = !currentAvatarUrl;

	avatarInput.addEventListener('change', async () => {
		const selected = avatarInput.files?.[0];
		if (!selected) return;
		status.textContent = '';
		try {
			const { openAvatarCropper } = await import('./avatar-cropper.js');
			const uploaded = await openAvatarCropper(selected, {
				onUpload: async (blob) => {
					const res = await api('profile/avatar', {
						method: 'PUT',
						headers: { 'Content-Type': blob.type || 'image/webp' },
						body: blob
					});
					return res;
				}
			});
			if (uploaded && 'avatarUrl' in uploaded) {
				currentAvatarUrl = uploaded.avatarUrl || null;
				user.avatarUrl = currentAvatarUrl;
				renderAvatarThumb();
				removeAvatarBtn.hidden = !currentAvatarUrl;
				profileUpdated({ ...user, avatarUrl: currentAvatarUrl }, user.id);
				report(label('savedAvatar'));
			}
		} catch (error) {
			report(authError(error), 'error');
		}
	});

	const avatarButtons = el('div', '', 'profile-avatar-actions');
	avatarButtons.append(uploadAvatarBtn, removeAvatarBtn);
	avatarControls.append(
		avatarButtons,
		el('p', label('avatarHint'), 'field-help'),
		avatarInput
	);
	avatarBlock.append(avatarThumb, avatarControls);

	const form = el('form');
	form.method = 'post';
	form.action = './api/profile';
	const name = el('input');
	name.value = user.displayName || user.username || '';
	name.maxLength = 40;
	name.required = true;
	const save = button(label('saveProfile'), () => {}, 'primary');
	save.type = 'submit';
	const details = el('dl', '', 'account-details');
	const roleLabels = {
		viewer: ['普通用户', 'Reader'],
		member: ['正式用户', 'Contributor'],
		superuser: ['超级用户', 'Moderator'],
		admin: ['超级管理员', 'Site owner']
	};
	for (const [key, value] of [
		['username', user.username || ''],
		['email', user.email]
	]) {
		details.append(el('dt', label(key)), el('dd', value));
	}
	details.append(
		el('dt', ['账户级别', 'Role']),
		el('dd', roleLabels[user.role] || user.role)
	);

	const hasLibrary = user.libraryAccess === true || user.restrictedAccess === true || user.role !== 'viewer';
	const accessBox = el('div', '', 'profile-access');
	const accessRow = el('div', '', 'profile-access__row');
	accessRow.append(
		el('span', ['书室在线阅读与下载', 'Library reading & download'], 'profile-access__label'),
		el(
			'span',
			hasLibrary ? ['已开通', 'Enabled'] : ['未开通', 'Not enabled'],
			`user-badge ${hasLibrary ? 'user-badge--granted' : 'user-badge--locked'}`
		)
	);
	accessBox.append(accessRow);
	if (hasLibrary) {
		const links = el('div', '', 'profile-access__links');
		const libLink = el('a', ['进入公开书室', 'Open library'], 'text-link');
		libLink.href = '/library/';
		links.append(libLink);
		if (user.restrictedAccess) {
			const invitedLink = el('a', ['进入受邀藏书', 'Open invited library'], 'text-link');
			invitedLink.href = '/library/invited/';
			links.append(invitedLink);
		}
		accessBox.append(links);
	} else {
		const hint = el(
			'p',
			[
				'普通用户可浏览书目并参与评论；电子书在线阅读与原文件下载需由站主开通正式用户权限。如需申请，请致信站主并附您的注册邮箱或用户名：',
				'Readers can browse the catalog and join discussions. Online reading and ebook downloads require owner-granted Contributor access. To request access, email the site owner with your registered email or username:'
			],
			'field-help profile-access__hint'
		);
		const subject = `申请书室阅读与下载权限 / Library Access Request (${user.username || user.email})`;
		const body = `您好，我希望申请开通 Telysta 书室的在线阅读与下载权限。\n\n注册邮箱：${user.email}\n用户名：${user.username || ''}\n说明：`;
		const mail = el('a', 'weiser@telysta.com', 'profile-access__email');
		mail.href = `mailto:weiser@telysta.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
		accessBox.append(hint, mail);
	}

	const saveActions = el('div', '', 'form-actions');
	saveActions.append(save);
	form.append(
		field(label('displayName'), name, label('profileHint')),
		saveActions
	);
	identityCard.append(avatarBlock, details, accessBox, form);
	grid.append(identityCard);
	container.append(status, grid);

	form.addEventListener('submit', async (event) => {
		event.preventDefault();
		save.disabled = true;
		try {
			const result = await api('profile', {
				method: 'PATCH',
				body: JSON.stringify({ displayName: name.value })
			});
			profileUpdated(result, user.id);
			report(label('savedProfile'));
		} catch (error) {
			report(authError(error), 'error');
		} finally {
			save.disabled = false;
		}
	});

	const securityCard = el('section', '', 'console-panel profile-card');
	securityCard.append(el('h2', ['登录安全', 'Security']));
	if (user.needsSetup) {
		const reset = el('a', label('reset'));
		reset.href = '?view=reset';
		reset.addEventListener('click', (event) => {
			event.preventDefault();
			onOpenReset(user.email);
		});
		securityCard.append(reset);
		grid.append(securityCard);
		return;
	}

	const change = el('form', '', 'account-password-form');
	change.method = 'post';
	change.action = './api/auth/password';
	function passwordField(key) {
		const input = el('input');
		input.type = 'password';
		input.autocomplete =
			key === 'currentPassword' ? 'current-password' : 'new-password';
		input.required = true;
		input.maxLength = 512;
		const wrap = el('div', '', 'password-field'),
			toggle = button('', () => {
				input.type = input.type === 'password' ? 'text' : 'password';
				syncPasswordEye(toggle, input);
			});
		syncPasswordEye(toggle, input);
		bind(
			toggle,
			() => authText()[input.type === 'password' ? 'show' : 'hide'],
			'aria-label'
		);
		wrap.append(input, toggle);
		const group = field(label(key), input);
		group.append(wrap);
		wrap.prepend(input);
		return { group, input };
	}

	const current = passwordField('currentPassword'),
		next = passwordField('newPassword'),
		confirm = passwordField('confirmNewPassword'),
		submit = button(label('changePassword'), () => {}, 'primary');
	submit.type = 'submit';
	const pwActions = el('div', '', 'form-actions');
	pwActions.append(submit);
	change.append(
		current.group,
		next.group,
		confirm.group,
		el('p', label('passwordHelp'), 'field-help'),
		pwActions
	);
	change.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (
			[...next.input.value].length < 6 ||
			[...next.input.value].length > 128
		) {
			next.input.setCustomValidity(authText().passwordHelp);
			next.input.reportValidity();
			return;
		}
		if (next.input.value !== confirm.input.value) {
			confirm.input.setCustomValidity(authText().passwordMismatch);
			confirm.input.reportValidity();
			return;
		}
		submit.disabled = true;
		try {
			const result = await api('auth/password', {
				method: 'POST',
				body: JSON.stringify({
					currentPassword: current.input.value,
					password: next.input.value
				})
			});
			current.input.value = '';
			next.input.value = '';
			confirm.input.value = '';
			profileUpdated(result.user, user.id);
			report(label('changedPassword'));
		} catch (error) {
			report(authError(error), 'error');
		} finally {
			submit.disabled = false;
		}
	});
	next.input.addEventListener('input', () => {
		next.input.setCustomValidity('');
		confirm.input.setCustomValidity('');
	});
	confirm.input.addEventListener('input', () =>
		confirm.input.setCustomValidity('')
	);
	securityCard.append(change);
	grid.append(securityCard);
	if (user.role === 'admin') {
		void import('./totp-settings.js').then(({ mountAdminTotpSection }) =>
			mountAdminTotpSection({ container: securityCard, api, report })
		);
	}
}
