import { icon, locale } from './ui.js';

export const copy = {
	zh: {
		login: '登录',
		totp: '两步验证',
		register: '创建账户',
		reset: '找回密码',
		owner: '设置站主账户',
		identifier: '用户名或邮箱',
		username: '用户名',
		email: '邮箱',
		password: '密码',
		confirmPassword: '确认密码',
		newPassword: '新密码',
		confirmNewPassword: '确认新密码',
		code: '六位验证码',
		totpCode: '两步验证码',
		totpHelp: '请输入验证器 App 中的 6 位动态码，或 8 位备用恢复码（如 XXXX-XXXX）。',
		totpSubmit: '验证并登录',
		totpBack: '返回账号密码登录',
		send: '获取验证码',
		expiry: '5 分钟内有效',
		passwordHelp: '至少 6 个字符，可使用空格与中文。',
		passwordMismatch: '两次输入的密码不一致，请检查。',
		usernameHelp: '支持 1–24 位中文、字母、数字、下划线或短横线（纯英文至少 2 位且以字母开头）。',
		show: '显示密码',
		hide: '隐藏密码',
		registerSubmit: '验证邮箱并创建账户',
		resetNext: '验证并继续',
		resetSubmit: '重置密码',
		resetStep1: '验证邮箱',
		resetStep2: '设置新密码',
		resetVerified: '已验证邮箱：',
		resetEditEmail: '更换邮箱',
		ownerSubmit: '保存并进入控制台',
		back: '返回登录',
		backToAccount: '返回账户设置',
		sent: '验证码已发送，5 分钟内有效。若未收到，请检查邮箱拼写或垃圾箱。',
		sentTo: (email) => `验证码已发送至 ${email}（5 分钟内有效）。若 1 分钟内未收到，请核对邮箱拼写或检查垃圾箱。`,
		working: '正在处理…',
		sending: '正在发送验证码…',
		resetDone: '密码已重置，请使用新密码登录。',
		checking: '正在检查用户名…',
		available: '用户名可用',
		unavailable: '这个用户名不可使用，请换一个。',
		failed: '操作未完成，请检查输入或稍后重试。',
		setupHint: '首次设置请使用专属初始化入口。',
		loading: '正在读取账户…',
		profile: '账户设置',
		displayName: '昵称',
		profileHint: '公开署名使用昵称或用户名，不公开邮箱。',
		saveProfile: '保存昵称',
		savedProfile: '昵称已保存。',
		currentPassword: '当前密码',
		changePassword: '修改密码',
		changedPassword: '密码已修改，其他设备已退出。',
		remember: '保持登录（30 天）',
		avatar: '个人头像',
		uploadAvatar: '上传并裁切头像',
		removeAvatar: '移除头像',
		avatarHint: '支持 PNG、JPEG、WebP（上限 2 MB），站内直传并自动覆盖旧头像。',
		savedAvatar: '头像已更新。',
		removedAvatar: '头像已移除。'
	},
	en: {
		login: 'Sign in',
		totp: 'Two-factor verification',
		register: 'Create account',
		reset: 'Reset password',
		owner: 'Set up owner account',
		identifier: 'Username or email',
		username: 'Username',
		email: 'Email',
		password: 'Password',
		confirmPassword: 'Confirm password',
		newPassword: 'New password',
		confirmNewPassword: 'Confirm new password',
		code: 'Verification code',
		totpCode: 'Authenticator or recovery code',
		totpHelp: 'Enter the 6-digit code from your authenticator app, or an 8-character recovery code (XXXX-XXXX).',
		totpSubmit: 'Verify & sign in',
		totpBack: 'Back to password sign-in',
		send: 'Send code',
		expiry: 'Valid for 5 minutes',
		passwordHelp: 'At least 6 characters. Spaces and Unicode are welcome.',
		passwordMismatch: 'Passwords do not match.',
		usernameHelp:
			'1–24 Chinese characters, letters, numbers, underscores or hyphens (ASCII-only requires 2+ chars starting with a letter).',
		show: 'Show password',
		hide: 'Hide password',
		registerSubmit: 'Verify email and create account',
		resetNext: 'Verify & continue',
		resetSubmit: 'Reset password',
		resetStep1: 'Verify email',
		resetStep2: 'Set new password',
		resetVerified: 'Verified email: ',
		resetEditEmail: 'Change email',
		ownerSubmit: 'Save and enter console',
		back: 'Back to sign in',
		backToAccount: 'Back to account settings',
		sent: 'Code sent (valid for 5 minutes). Check spelling or spam if it does not arrive.',
		sentTo: (email) => `Code sent to ${email} (valid for 5 minutes). If it does not arrive within a minute, check the spelling or your spam folder.`,
		working: 'Working…',
		sending: 'Sending code…',
		resetDone: 'Password reset. Sign in with your new password.',
		checking: 'Checking username…',
		available: 'Username available',
		unavailable: 'This username is unavailable. Choose another.',
		failed:
			'Unable to complete this action. Check your details or try again later.',
		setupHint: 'Use your private initialization link for first-time setup.',
		loading: 'Loading your account…',
		profile: 'Account settings',
		displayName: 'Display name',
		profileHint:
			'Public credit uses your display name or username, never your email.',
		saveProfile: 'Save display name',
		savedProfile: 'Display name saved.',
		currentPassword: 'Current password',
		changePassword: 'Change password',
		changedPassword: 'Password changed. Other devices are signed out.',
		remember: 'Stay signed in for 30 days',
		avatar: 'Avatar',
		uploadAvatar: 'Upload & crop avatar',
		removeAvatar: 'Remove avatar',
		avatarHint:
			'PNG, JPEG or WebP up to 2 MB. Stored on-site and automatically replaces your previous avatar.',
		savedAvatar: 'Avatar updated.',
		removedAvatar: 'Avatar removed.'
	}
};

export const errors = {
	AVATAR_FORMAT_INVALID: 'Only PNG, JPEG or WebP images are supported.',
	USERNAME_INVALID:
		'Use 1–24 Chinese characters, letters, numbers, underscores or hyphens (ASCII-only requires 2+ chars starting with a letter).',
	USERNAME_TAKEN: 'This username is unavailable. Choose another.',
	USERNAME_REQUIRED: 'Choose a username to complete account recovery.',
	PASSWORD_INVALID: 'Use no more than 128 characters and no null characters.',
	PASSWORD_WEAK: 'Use at least 6 characters and avoid common passwords.',
	EMAIL_INVALID: 'Enter a valid email address.',
	EMAIL_DOMAIN_INVALID: 'This email domain does not appear to accept mail. Please check the spelling.',
	EMAIL_REJECTED: 'This email address was rejected by the mail server. Please check it and try again.',
	CODE_INVALID: 'This code is incorrect or expired. Request a new one.',
	TOTP_INVALID: 'This authenticator or recovery code is incorrect or already used.',
	TOTP_CHALLENGE_EXPIRED: 'Verification expired. Please sign in with your password again.',
	TOTP_ALREADY_ENABLED: 'Two-factor authentication is already enabled.',
	TOTP_NOT_ENABLED: 'Two-factor authentication is not enabled.',
	TOTP_SETUP_REQUIRED: 'Generate a setup QR code first.',
	LOGIN_INVALID: 'The username, email or password is incorrect.',
	CURRENT_PASSWORD_INVALID: 'Your current password is incorrect.',
	ACCOUNT_EXISTS:
		'This email already has an account. Sign in or reset its password.',
	OWNER_SETUP_REQUIRED:
		'Use your private initialization link to set up the owner account.',
	OWNER_INITIALIZED:
		'The owner account is already set up. Sign in with its password.',
	HTTP_400: 'Check the details you entered.',
	HTTP_401: 'Sign in again to continue.',
	HTTP_403: 'You do not have permission to do this.',
	HTTP_409: 'The account state changed. Check your details and try again.',
	HTTP_413: 'The request is too large.',
	HTTP_429: 'Too many attempts. Please wait and try again.',
	HTTP_503: 'The service is temporarily unavailable. Try again later.'
};

export const authError = (error) =>
	locale() === 'en'
		? errors[error.code] || copy.en.failed
		: error.message || copy.zh.failed;

export const authText = () => copy[locale()];
export const label = (key) => () => copy[locale()][key];

export function syncPasswordEye(toggle, input) {
	toggle.replaceChildren(icon(input.type === 'password' ? 'eye' : 'eyeOff'));
	toggle.setAttribute(
		'aria-label',
		copy[locale()][input.type === 'password' ? 'show' : 'hide']
	);
	toggle.setAttribute('aria-pressed', String(input.type !== 'password'));
}
