import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import ts from 'typescript';

const roots = ['src', 'shared', 'design-lab/src', 'workers/console/client', 'workers/console/public'];
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', ...roots])
	.toString().split('\0').filter((path) => /\.(?:ts|tsx|mjs|js|astro|css|scss|html)$/.test(path));
const sourcePaths = new Set(files);
const extensions = ['', '.ts', '.tsx', '.js', '.mjs', '.astro', '/index.ts', '/index.js'];
const edges = new Map();

function resolveImport(file, specifier) {
	const path = specifier.startsWith('@site/')
		? 'src/' + specifier.slice(6)
		: specifier.startsWith('.') ? posix.normalize(posix.join(dirname(file), specifier)) : null;
	return path && extensions.map((suffix) => path + suffix).find((candidate) => sourcePaths.has(candidate));
}

for (const file of files) {
	const source = readFileSync(file, 'utf8');
	const astro = file.endsWith('.astro');
	const code = astro
		? [source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1],
			...Array.from(source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g), (match) => match[1])].join('\n')
		: source;
	const specifiers = ts.preProcessFile(code, true, true).importedFiles.map((entry) => entry.fileName);
	for (const match of source.matchAll(/@(?:import|use)\s+(?:url\()?['"]([^'"]+)['"]/g)) specifiers.push(match[1]);
	if (file.endsWith('.html')) {
		for (const match of source.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:css|js))"/g)) {
			const relative = file.startsWith('workers/console/public/') && match[1] === './app.js'
				? '../client/app.js' : match[1];
			specifiers.push(relative);
		}
	}
	const dependencies = new Set(specifiers.map((specifier) => resolveImport(file, specifier)).filter(Boolean));
	edges.set(file, [...dependencies].sort());
}

const incoming = new Map();
for (const [consumer, dependencies] of edges) {
	for (const dependency of dependencies) {
		const consumers = incoming.get(dependency) || [];
		consumers.push(consumer);
		incoming.set(dependency, consumers);
	}
}

function entry(path) {
	return path.startsWith('src/pages/') || path === 'workers/console/public/index.html';
}

const production = new Set();
function visit(path) {
	if (production.has(path)) return;
	production.add(path);
	for (const dependency of edges.get(path) || []) visit(dependency);
}
for (const path of files.filter(entry)) visit(path);

const components = files.filter((path) => (
	(/^(src\/(?:layouts|components|editorial)\/).+\.(?:astro|tsx)$/.test(path)) ||
	/^workers\/console\/(?:client\/|public\/(?:index\.html|style\.css)$)/.test(path)
)).sort().map((path) => ({
	path,
	production: production.has(path),
	consumers: (incoming.get(path) || []).sort(),
	dependencies: edges.get(path),
}));

console.log(JSON.stringify({ components, edges: Object.fromEntries(edges) }, null, 2));
