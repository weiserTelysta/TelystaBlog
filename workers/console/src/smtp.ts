import { connect } from 'cloudflare:sockets';
import type { Role } from './permissions';

export class SmtpRejectedError extends Error {
	readonly code: number;
	constructor(code: number, message = 'Recipient rejected by mail server') {
		super(message);
		this.name = 'SmtpRejectedError';
		this.code = code;
	}
}

function encodeMimeHeader(value: string): string {
	if (/^[\x20-\x7e]*$/.test(value)) return value;
	const bytes = new TextEncoder().encode(value);
	let binary = '';
	for (const b of bytes) binary += String.fromCharCode(b);
	return `=?UTF-8?B?${btoa(binary)}?=`;
}

// Tencent Exmail uses implicit TLS on 465; this adapter never logs SMTP replies or credentials.
export async function sendMail(env: ConsoleEnv, { recipient, subject, text }: { recipient: string; subject: string; text: string }) {
	const socket = connect({ hostname: env.SMTP_HOST, port: 465 }, { secureTransport: 'on', allowHalfOpen: false });
	void socket.closed.catch(() => {});
	const timer = setTimeout(() => { void socket.close().catch(() => {}); }, 20_000);
	const reader = socket.readable.getReader(), writer = socket.writable.getWriter();
	const encoder = new TextEncoder(), decoder = new TextDecoder();
	let buffer = '';

	async function reply(expected: number, stage = 'cmd') {
		let count = 0;
		while (true) {
			let end = buffer.indexOf('\r\n');
			while (end < 0) {
				const part = await reader.read();
				if (part.done) throw new Error('SMTP connection closed');
				buffer += decoder.decode(part.value, { stream: true });
				if (buffer.length > 16384) throw new Error('SMTP response too large');
				end = buffer.indexOf('\r\n');
			}
			const line = buffer.slice(0, end);
			buffer = buffer.slice(end + 2);
			if (++count > 100 || !/^\d{3}[ -]/.test(line)) throw new Error('Invalid SMTP response');
			const status = Number(line.slice(0, 3));
			if (status !== expected) {
				if (stage === 'rcpt' && status >= 500 && status < 600) {
					throw new SmtpRejectedError(status);
				}
				throw new Error('SMTP command rejected');
			}
			if (line[3] === ' ') return;
		}
	}

	async function command(cmd: string, expected: number, stage = 'cmd') {
		await writer.write(encoder.encode(cmd + '\r\n'));
		await reply(expected, stage);
	}

	try {
		await socket.opened;
		await reply(220);
		await command('EHLO telysta.com', 250);
		await command('AUTH LOGIN', 334);
		await command(btoa(env.SMTP_USER), 334);
		await command(btoa(env.SMTP_PASSWORD), 235);
		await command(`MAIL FROM:<${env.SMTP_USER}>`, 250);
		await command(`RCPT TO:<${recipient}>`, 250, 'rcpt');
		await command('DATA', 354);
		// Dot-stuff lines starting with '.' per RFC 5321 §4.5.2.
		const safeBody = text.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
		const message = [
			`From: Telysta <${env.SMTP_USER}>`,
			`To: <${recipient}>`,
			`Date: ${new Date().toUTCString()}`,
			`Message-ID: <${crypto.randomUUID()}@telysta.com>`,
			`Subject: ${encodeMimeHeader(subject)}`,
			'MIME-Version: 1.0',
			'Content-Type: text/plain; charset=UTF-8',
			'Content-Transfer-Encoding: 8bit',
			'',
			safeBody,
			'',
			'.',
		].join('\r\n');
		await command(message, 250);
		// DATA acceptance means delivery was queued; a broken QUIT must not invalidate the sent mail.
		try { await command('QUIT', 221); } catch { /* The server already accepted the message. */ }
	} finally {
		clearTimeout(timer);
		reader.releaseLock();
		writer.releaseLock();
		await socket.close().catch(() => {});
	}
}

export async function sendCode(env: ConsoleEnv, recipient: string, code: string, purpose: 'login' | 'register' | 'reset' | 'publish' = 'login') {
	const action = purpose === 'reset'
		? 'password reset'
		: purpose === 'register'
			? 'email verification for registration'
			: purpose === 'publish'
				? 'publication verification'
				: 'sign-in verification';
	const text = `Your Telysta ${action} code is ${code}. It expires in 5 minutes. If you did not request it, ignore this email.`;
	await sendMail(env, { recipient, subject: 'Telysta verification code', text });
}

const ROLE_LABELS_ZH: Record<Role, string> = {
	viewer: '普通用户',
	member: '正式用户',
	superuser: '超级用户',
	admin: '超级管理员',
};
const ROLE_LABELS_EN: Record<Role, string> = {
	viewer: 'Reader',
	member: 'Member',
	superuser: 'Moderator',
	admin: 'Site Owner',
};

export interface AccessChangeNotice {
	recipient: string;
	displayName: string;
	oldRole: Role;
	newRole: Role;
	oldStatus: 'active' | 'suspended';
	newStatus: 'active' | 'suspended';
	oldRestricted: boolean;
	newRestricted: boolean;
	sessionsRevoked: boolean;
}

export async function sendAccessChangeNotice(env: ConsoleEnv, notice: AccessChangeNotice) {
	const site = env.SITE_ORIGIN || 'https://telysta.com';
	const zhChanges: string[] = [];
	const enChanges: string[] = [];

	if (notice.newStatus !== notice.oldStatus) {
		if (notice.newStatus === 'suspended') {
			zhChanges.push('• 账户状态：已停用（现有登录会话已自动退出）');
			enChanges.push('• Account status: Suspended (existing sessions have been signed out)');
		} else {
			zhChanges.push('• 账户状态：已恢复正常使用');
			enChanges.push('• Account status: Reactivated');
		}
	}

	if (notice.newRole !== notice.oldRole) {
		zhChanges.push(`• 账户级别：${ROLE_LABELS_ZH[notice.oldRole]} → ${ROLE_LABELS_ZH[notice.newRole]}`);
		enChanges.push(`• Account role: ${ROLE_LABELS_EN[notice.oldRole]} → ${ROLE_LABELS_EN[notice.newRole]}`);
		if (notice.newRole === 'member') {
			zhChanges.push(`  您现在可以在公开书室在线阅读与下载电子书：${site}/library/`);
			enChanges.push(`  You can now read online and download ebooks in the library: ${site}/library/`);
		} else if (notice.newRole === 'superuser') {
			zhChanges.push(`  您现在拥有公开书室全部阅读与下载权限，并可协助审核上传与管理社区评论：${site}/console/`);
			enChanges.push(`  You now have full library access plus upload review & comment moderation: ${site}/console/`);
		} else if (notice.newRole === 'viewer') {
			zhChanges.push('  当前可浏览公开页面与参与评论，书室在线阅读与原文件下载权限已收回。');
			enChanges.push('  You can browse public pages and join discussions; library file access has been removed.');
		}
	}

	if (notice.newRestricted !== notice.oldRestricted) {
		if (notice.newRestricted) {
			zhChanges.push(`• 受邀私密藏书：已开通访问权限 → ${site}/library/invited/`);
			enChanges.push(`• Invited private library: Access granted → ${site}/library/invited/`);
		} else {
			zhChanges.push('• 受邀私密藏书：访问权限已收回');
			enChanges.push('• Invited private library: Access removed');
		}
	}

	if (!zhChanges.length) return;

	if (notice.sessionsRevoked && notice.newStatus !== 'suspended') {
		zhChanges.push('• 安全提示：为使权限变动立即生效，现有登录设备已退出，请重新登录。');
		enChanges.push('• Security note: Existing sessions were signed out; please sign in again.');
	}

	const text = [
		`${notice.displayName}，您好：`,
		'',
		'您在 Telysta 的账户权限已由站主更新：',
		'',
		...zhChanges,
		'',
		`账户空间：${site}/console/`,
		'如有疑问，可直接回复此邮件联系站主。',
		'',
		'---',
		'',
		`Hello ${notice.displayName},`,
		'',
		'Your Telysta account access has been updated by the site owner:',
		'',
		...enChanges,
		'',
		`Account console: ${site}/console/`,
		'If you have any questions, simply reply to this email.',
	].join('\n');

	await sendMail(env, {
		recipient: notice.recipient,
		subject: 'Telysta 账户权限变更通知 / Account Access Updated',
		text,
	});
}
