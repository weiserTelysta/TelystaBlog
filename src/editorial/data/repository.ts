import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceRoot = fileURLToPath(new URL('../../../', import.meta.url));
const rootMarker = 'src/content/weiser-posts';

function resolveRepositoryRoot() {
	let directory = process.cwd();
	for (let parent = path.dirname(directory); parent !== directory; parent = path.dirname(directory)) {
		if (existsSync(path.join(directory, rootMarker))) return directory;
		directory = parent;
	}
	if (existsSync(path.join(sourceRoot, rootMarker))) return sourceRoot;
	throw new Error('Cannot locate the Telysta content tree.');
}

export const repositoryRoot = resolveRepositoryRoot();
