import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const originalModules = path.resolve('node_modules');
const scenarios = [
	{
		name: 'Production without Design Lab',
		exclude: ['design-lab', 'docs/archive'],
		args: ['run', 'build'],
		output: 'dist',
		assertPage: (html) => assert.doesNotMatch(html, /\bdata-lab-dock\b/),
		assertCatalog: (catalog) => assert(catalog.books.length > 0 && catalog.books.every(({ id }) => !id.startsWith('preview-book-'))),
	},
	{
		name: 'Design Lab without production content or catalog data',
		exclude: ['src/content', 'src/generated', 'data', 'docs/archive'],
		args: ['run', 'astro', '--', 'build', '--root', 'design-lab'],
		output: '.tmp/design-lab-dist',
		checkDist: true,
		assertPage: (html) => assert.match(html, /\bdata-lab-dock\b/),
		assertCatalog: (catalog) => assert(catalog.books.length > 0 && catalog.books.every(({ id }) => id.startsWith('preview-book-'))),
	},
];

await access(originalModules);
for (const scenario of scenarios) {
	const directory = await mkdtemp(path.join(tmpdir(), 'telysta-isolation-'));
	try {
		const archive = execFileSync('git', ['archive', '--format=tar', 'HEAD', '--', '.', ...scenario.exclude.map((entry) => ':(exclude)' + entry)], {
			maxBuffer: 192 * 1024 * 1024,
		});
		execFileSync('tar', ['-xf', '-', '-C', directory], { input: archive });
		await symlink(originalModules, path.join(directory, 'node_modules'), 'junction');
		for (const excluded of scenario.exclude) await assert.rejects(access(path.join(directory, excluded)), { code: 'ENOENT' });
		// Exercise the local Lab shell even when the parent environment is CI.
		execFileSync('npm', scenario.args, { cwd: directory, stdio: 'inherit', env: { ...process.env, CF_PAGES: '0' } });
		scenario.assertCatalog(JSON.parse(await readFile(path.join(directory, scenario.output, 'api/library-catalog.json'), 'utf8')));
		scenario.assertPage(await readFile(path.join(directory, scenario.output, 'index.html'), 'utf8'));
		if (scenario.checkDist) await assert.rejects(access(path.join(directory, 'dist')), { code: 'ENOENT' });
		console.log(scenario.name + ' passed');
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}
