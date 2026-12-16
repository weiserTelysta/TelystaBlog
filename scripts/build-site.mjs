import { fileURLToPath } from 'node:url';
import { build } from 'astro';

if (process.argv.includes('--legacy')) {
	throw new Error('The legacy dual build has been retired; use git history to inspect historical builds.');
}

await build({ root: fileURLToPath(new URL('../', import.meta.url)) });
