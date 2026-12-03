import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const modules = /\.(?:astro|tsx?|m?js|s?css)$/;
const repositoryPath = (file: string) => path.relative(root, file).split(path.sep).join('/');

async function imports(directory: string) {
	const entries = await readdir(path.join(root, directory), { recursive: true, withFileTypes: true });
	const dependencies: { from: string; target: string }[] = [];
	for (const entry of entries) {
		if (!entry.isFile() || !modules.test(entry.name)) continue;
		const file = path.join(entry.parentPath, entry.name);
		const code = await readFile(file, 'utf8');
		for (const match of code.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|@use\s*)['"]([^'"]+)['"]/g)) {
			const specifier = match[1];
			const resolved = specifier.startsWith('.') ? path.resolve(path.dirname(file), specifier)
				: specifier.startsWith('@site/') ? path.resolve(root, 'src', specifier.slice(6)) : undefined;
			if (resolved) dependencies.push({ from: repositoryPath(file), target: repositoryPath(resolved) });
		}
	}
	return dependencies;
}

test('根生产应用不依赖实验前端，实验可使用根模块', async () => {
	const deps = await imports('src');
	assert.deepEqual(deps.filter(({ target }) => /^(?:design-lab|workers)\//.test(target)), []);
});

test('Worker 运行时仅读取共享契约和现有内容登记', async () => {
	const deps = (await Promise.all(['workers/console/src', 'workers/library-gateway/src'].map(imports))).flat();
	const contentInputs = /^src\/(?:config\/(?:content\/(?:archiveIds|blogCategories|blogSeries|resourceTypes)|library)(?:\.ts)?|generated\/cdn-assets\.json)$/;
	assert.deepEqual(deps.filter(({ target }) =>
		/^(?:design-lab\/|shared\/browser\/)/.test(target) || (target.startsWith('src/') && !contentInputs.test(target))
	), []);
});

test('共享数据契约不耦合应用或浏览器代码', async () => {
	const deps = await imports('shared/contracts');
	assert.deepEqual(deps.filter(({ target }) => !target.startsWith('shared/contracts/')), []);
});
