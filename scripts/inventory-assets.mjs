import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const roots = ['public', 'src/assets', 'src/generated', 'data', 'design-lab/public', 'design-lab/src/assets'];
const files = execFileSync('git', ['ls-files', '--cached', '-z', '--', ...roots])
	.toString().split('\0').filter(Boolean).sort();
const byDigest = new Map();
const entries = files.map((path) => {
	const bytes = readFileSync(path);
	const sha256 = createHash('sha256').update(bytes).digest('hex');
	const group = byDigest.get(sha256) || [];
	group.push(path);
	byDigest.set(sha256, group);
	return { path, bytes: bytes.length, sha256 };
});

console.log(JSON.stringify({
	entries,
	byteIdentical: [...byDigest.values()].filter((paths) => paths.length > 1),
}, null, 2));
