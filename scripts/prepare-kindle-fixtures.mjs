import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const revision = '9552eac8c463b08a3112986eeb477d92ee9161fb';
const source = 'https://codeload.github.com/regueiro/spring-reference-ebook/tar.gz/' + revision;
const prefix = 'spring-reference-ebook-' + revision + '/';
const samples = {
	mobi: '329366d521dac4cb637c62cac01bca1aed6bb39830e57ca8a1e3d328b970b6e6',
	azw3: 'e330fdbeeb0635c3ccc366e7aadf89a1e61a6ab2510cca77246fe9122ec015c7',
};

const archiveDir = await mkdtemp(path.join(tmpdir(), 'telysta-kindle-'));
const output = path.resolve(process.argv[2] ?? '.tmp/kindle-fixtures');
try {
	const archive = path.join(archiveDir, 'samples.tar.gz');
	execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--retry', '2',
		'--max-time', '40', '--output', archive, source], { stdio: 'inherit' });

	function readMember(name) {
		return execFileSync('tar', ['-xOf', archive, prefix + name], { maxBuffer: 16 * 1024 * 1024 });
	}

	const notice = readMember('README.md');
	const verified = Object.entries(samples).map(([format, sha256]) => {
		const data = readMember('Spring Framework Reference Documentation 4.0.6.' + format);
		if (createHash('sha256').update(data).digest('hex') !== sha256) throw new Error('Wrong checksum for ' + format);
		return { format, data };
	});
	await mkdir(output, { recursive: true });
	await writeFile(path.join(output, 'README.upstream.md'), notice);
	for (const { format, data } of verified) await writeFile(path.join(output, 'sample.' + format), data);
	console.log(output);
} finally {
	await rm(archiveDir, { recursive: true, force: true });
}
