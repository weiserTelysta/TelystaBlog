// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import webFonts, { labFontDirectory } from '../scripts/web-fonts.mjs';
import { labPublicAssets } from '../scripts/lab-public-assets.mjs';

const labRoot = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = path.resolve(labRoot, '..');

export default defineConfig({
	root: labRoot,
	site: 'https://telysta.com',
	srcDir: './src',
	publicDir: './public',
	outDir: path.join(repoRoot, '.tmp', 'design-lab-dist'),
	cacheDir: path.join(repoRoot, '.tmp', 'design-lab-cache'),
	devToolbar: { enabled: false },
	integrations: [webFonts({ profile: 'lab', sourceRoot: repoRoot }), labPublicAssets()],
	vite: {
		define: { 'import.meta.env.PUBLIC_TELYSTA_DESIGN_LAB': 'true' },
		server: {
			fs: {
				allow: [repoRoot],
			},
		},
		resolve: {
			alias: {
				'@site/editorial/data/siteDisplay': path.join(labRoot, 'src/data/siteDisplay.ts'),
				'@site': path.join(repoRoot, 'src'),
				'@editorial-fonts.scss': path.join(repoRoot, labFontDirectory, 'fonts.scss'),
				'@editorial-layout': path.join(labRoot, 'src/components/LabLayout.astro'),
			},
		},
	},
});
