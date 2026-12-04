export async function sendCode(env, email, code) {
	if (email === 'smtp-fail@example.com') throw new Error('Fixture SMTP failure');
	await env.DB.prepare('INSERT INTO test_outbox(email,code) VALUES(?1,?2)').bind(email, code).run();
}
