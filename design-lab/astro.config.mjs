// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const labRoot = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = path.resolve(labRoot, '..');

export default defineConfig({
	root: labRoot,
	srcDir: './src',
	publicDir: './public',
	outDir: path.join(repoRoot, '.tmp', 'design-lab-dist'),
	cacheDir: path.join(repoRoot, '.tmp', 'design-lab-cache'),
	devToolbar: { enabled: false },
	vite: {
		server: {
			fs: {
				allow: [repoRoot],
			},
		},
		resolve: {
			alias: {
				'@site': path.join(repoRoot, 'src'),
			},
		},
	},
});
