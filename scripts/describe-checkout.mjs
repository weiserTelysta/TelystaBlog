import { execFileSync } from 'node:child_process';

function git(args) {
	try {
		return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
	} catch {
		return '';
	}
}

const revision = git(['rev-parse', '--short', 'HEAD']);
const branch = git(['branch', '--show-current']);
console.log(`[telysta] Production frontend · ${process.cwd()}`);
if (revision) console.log(`[telysta] ${branch || 'detached HEAD'} · ${revision}`);
