export class SmtpRejectedError extends Error {
	constructor(code = 550, message = 'Fixture SMTP rejection') {
		super(message);
		this.name = 'SmtpRejectedError';
		this.code = code;
	}
}

export async function sendCode(env, email, code) {
	if (email === 'smtp-fail@example.com') throw new Error('Fixture SMTP failure');
	if (email === 'smtp-reject@example.com') throw new SmtpRejectedError(550);
	await env.DB.prepare('INSERT INTO test_outbox(email,code) VALUES(?1,?2)').bind(email, code).run();
}

export async function sendAccessChangeNotice(env, notice) {
	if (notice.recipient === 'smtp-fail@example.com' || notice.recipient === 'notice-fail@example.com') {
		throw new Error('Fixture SMTP failure');
	}
	const summary = `access-notice:${notice.newRole}:${notice.newStatus}:${notice.newRestricted ? 1 : 0}`;
	await env.DB.prepare('INSERT INTO test_outbox(email,code) VALUES(?1,?2)').bind(notice.recipient, summary).run();
}
