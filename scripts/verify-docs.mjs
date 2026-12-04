import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import Slugger from 'github-slugger';
import { unified } from 'unified';
import remarkParse from 'remark-parse';

const root = process.cwd();
const names = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'])
	.toString().split('\0');
const documents = [...new Set(names)].filter((name) => name.endsWith('.md')
	&& !name.startsWith('src/content/') && existsSync(resolve(root, name))).sort();
const parser = unified().use(remarkParse);
const parsed = new Map();

function visit(node, callback) {
	callback(node);
	for (const child of node.children || []) visit(child, callback);
}

function text(node) {
	return node.value ?? node.alt ?? (node.children || []).map(text).join('');
}

function readDocument(path) {
	let index = parsed.get(path);
	if (index) return index;
	const tree = parser.parse(readFileSync(path, 'utf8'));
	const slugger = new Slugger();
	const anchors = new Set();
	visit(tree, (node) => {
		if (node.type === 'heading') anchors.add(slugger.slug(text(node)));
		if (node.type === 'html') {
			for (const match of node.value.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)) anchors.add(match[1]);
		}
	});
	index = { tree, anchors };
	parsed.set(path, index);
	return index;
}

let checked = 0;
const current = [];
const historical = [];
for (const name of documents) {
	const source = resolve(root, name);
	const issues = name.startsWith('docs/archive/') ? historical : current;
	visit(readDocument(source).tree, (node) => {
		if (!['link', 'image', 'definition'].includes(node.type)) return;
		const url = node.url;
		if (!url || /^[a-z][a-z\d+.-]*:/i.test(url) || url.startsWith('/')) return;
		const [path, hash] = url.split('#', 2);
		let issue;
		try {
			const target = path ? resolve(dirname(source), decodeURIComponent(path.split('?')[0])) : source;
			checked++;
			if (!existsSync(target)) issue = 'missing target ' + relative(root, target);
			else if (hash && target.endsWith('.md') && !readDocument(target).anchors.has(decodeURIComponent(hash))) {
				issue = 'missing section ' + url;
			}
		} catch {
			issue = 'invalid local reference ' + url;
		}
		if (issue) issues.push(`${name}:${node.position?.start.line} · ${issue}`);
	});
}

console.log(`Checked ${checked} repository-relative links in ${documents.length} Markdown documents.`);
for (const entry of historical) console.log('Historical · ' + entry);
for (const entry of current) console.error(entry);
if (current.length || (historical.length && process.argv.includes('--strict-archive'))) process.exitCode = 1;
