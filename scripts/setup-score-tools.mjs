import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { arch } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const toolRoot = path.join(root, '.tmp');
const jianpuDirectory = path.join(toolRoot, 'jianpu-ly');
const lilypondDirectory = path.join(toolRoot, 'lilypond-2.24.4');
const lilypondExecutable = path.join(
	lilypondDirectory,
	'bin',
	process.platform === 'win32' ? 'lilypond.exe' : 'lilypond',
);

function run(command, args, options = {}) {
	const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', windowsHide: true, ...options });
	if (result.error) throw result.error;
	if (result.status !== 0) throw new Error(`${command} exited with code ${result.status}`);
}

function defaultPython() {
	const candidates = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'];
	for (const candidate of candidates) {
		const probe = spawnSync(candidate, ['--version'], { encoding: 'utf8', windowsHide: true });
		if (!probe.error && probe.status === 0) return candidate;
	}
	throw new Error('Python 3 was not found. Install Python 3 or set PYTHON_BIN.');
}

if (process.platform === 'win32') {
	run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'scripts', 'setup-score-tools.ps1')]);
	process.exit(0);
}

await mkdir(toolRoot, { recursive: true });

if (existsSync(jianpuDirectory)) {
	console.log('jianpu-ly already exists; skipping.');
} else {
	const python = process.env.PYTHON_BIN?.trim() || defaultPython();
	console.log('Installing jianpu-ly 1.889 into .tmp/jianpu-ly...');
	run(python, [
		'-m',
		'pip',
		'install',
		'--disable-pip-version-check',
		'--no-warn-script-location',
		'--target',
		jianpuDirectory,
		'jianpu-ly==1.889',
	]);
}

if (existsSync(lilypondExecutable)) {
	console.log('LilyPond already exists; skipping.');
} else {
	const platform = process.platform === 'darwin' ? 'darwin-x86_64' : process.platform === 'linux' ? 'linux-x86_64' : null;
	if (!platform) throw new Error(`No portable LilyPond download is configured for ${process.platform}. Install LilyPond 2.24.4 and set LILYPOND_BIN.`);
	const archiveName = `lilypond-2.24.4-${platform}.tar.gz`;
	const archive = path.join(toolRoot, archiveName);
	const url = `https://gitlab.com/api/v4/projects/lilypond%2Flilypond/packages/generic/lilypond/2.24.4/${archiveName}`;
	if (!existsSync(archive)) {
		console.log(`Downloading ${archiveName}...`);
		const response = await fetch(url, { signal: AbortSignal.timeout(300_000) });
		if (!response.ok) throw new Error(`LilyPond download failed: ${response.status}`);
		await writeFile(archive, Buffer.from(await response.arrayBuffer()));
	}
	console.log('Extracting LilyPond 2.24.4...');
	run('tar', ['-xzf', archive, '-C', toolRoot]);
	if (process.platform === 'darwin' && arch() !== 'x64') {
		console.log('Apple Silicon uses the official x86_64 build; Rosetta 2 is required (softwareupdate --install-rosetta).');
	}
}

if (!existsSync(lilypondExecutable)) throw new Error('LilyPond executable was not found: ' + lilypondExecutable);
console.log('Score tools are ready. Run: npm run score:render -- SCORE_ID');
