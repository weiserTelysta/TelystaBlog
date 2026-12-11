import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.length !== 1 || !['--remote', '--local'].includes(args[0])) {
	console.log('Usage: node scripts/prepare-publication-key.mjs --remote | --local');
	process.exit(args.length ? 1 : 0);
}

const root = fileURLToPath(new URL('../', import.meta.url));
const consoleDirectory = path.join(root, 'workers/console');
const output = path.join(root, '.tmp/publication-key');
await mkdir(output, { recursive: true, mode: 0o700 });
await chmod(output, 0o700);
const directory = await mkdtemp(path.join(output, 'enrollment-'));
const token = randomBytes(32).toString('hex');
const digest = createHash('sha256').update(token).digest('hex');
const expires = Math.floor(Date.now() / 1000) + 15 * 60;
const sql = path.join(directory, 'issue.sql');
await writeFile(sql, `INSERT INTO publication_key_recovery(user_id,token_hash,expires_at,used_at)
SELECT id,'${digest}',${expires},NULL FROM users WHERE email='weiser@telysta.com'
AND role='admin' AND status='active' AND email_verified_at IS NOT NULL
ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,used_at=NULL
RETURNING expires_at;`, { mode: 0o600 });

try {
	const stdout = execFileSync(process.execPath, [
		path.join(consoleDirectory, 'node_modules/wrangler/bin/wrangler.js'),
		'd1', 'execute', 'DB', args[0], '--file', sql, '--json',
	], { cwd: consoleDirectory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
	const rows = JSON.parse(stdout.slice(stdout.indexOf('[')));
	if (!rows.some(row => row.results?.some(value => value.expires_at === expires))) {
		throw new Error('The active owner account was not found.');
	}
	const file = path.join(directory, 'enrollment-code.txt');
	await writeFile(file, token + '\n', { mode: 0o600, flag: 'wx' });
	console.log('One-time code expires in 15 minutes. Private file: ' + path.relative(root, file));
} finally {
	await unlink(sql);
}
