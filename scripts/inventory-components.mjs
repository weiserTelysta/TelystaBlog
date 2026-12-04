import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import ts from 'typescript';

const roots = ['src', 'shared', 'design-lab', 'workers', 'scripts', 'tests'];
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', ...roots])
	.toString().split('\0').filter((path) => /\.(?:ts|tsx|mjs|js|astro|css|scss|html)$/.test(path) && existsSync(path));
const sourcePaths = new Set(files);
const extensions = ['', '.ts', '.tsx', '.js', '.mjs', '.astro', '/index.ts', '/index.js'];
const edges = new Map();

function resolveImport(file, specifier) {
	let path;
	if (specifier.startsWith('@site/')) path = 'src/' + specifier.slice(6);
	else if (specifier.startsWith('@editorial-preview/')) {
		const directory = file.startsWith('design-lab/') ? 'design-lab/src/components/' : 'src/editorial/preview/';
		path = directory + specifier.slice('@editorial-preview/'.length);
	} else if (specifier.startsWith('.')) path = posix.normalize(posix.join(dirname(file), specifier));
	if (!path) return;
	return extensions.map((suffix) => path + suffix).find((candidate) => sourcePaths.has(candidate))
		?? (path.endsWith('.js') && sourcePaths.has(path.slice(0, -3) + '.ts') ? path.slice(0, -3) + '.ts' : undefined);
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

const visited = new Set();
const stack = [];
const cycles = [];
function trace(path) {
	const ancestor = stack.indexOf(path);
	if (ancestor >= 0) {
		cycles.push([...stack.slice(ancestor), path]);
		return;
	}
	if (visited.has(path)) return;
	visited.add(path);
	stack.push(path);
	for (const target of edges.get(path) || []) trace(target);
	stack.pop();
}
for (const path of files) trace(path);

console.log(JSON.stringify({ components, edges: Object.fromEntries(edges), cycles }, null, 2));
