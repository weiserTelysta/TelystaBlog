import { cp, mkdir, readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const frontend = new URL('.tmp/public-frontend/', root);
const legacy = process.argv.includes('--legacy');

if (!legacy) {
	if (process.env.LAB_SCENARIO_B_VOCALOID === '1' || process.env.LAB_SCENARIO_C_MANY === '1') {
		throw new Error('The published site cannot include local resource fixtures.');
	}
	process.env.TELYSTA_PUBLIC_FRONTEND = '1';
}

// The existing build owns permalinks, robots, RSS, discussions and both readers.
await build({ root: fileURLToPath(root) });
if (!legacy) {
	await build({
		root: fileURLToPath(new URL('design-lab/', root)),
		outDir: fileURLToPath(frontend),
	});

	const landingPages = [
		'index.html', 'about/index.html', 'essays/index.html', 'gallery/index.html',
		'library/index.html', 'resources/index.html', 'series/index.html',
	];
	const pages = [...landingPages, '404.html', 'api/library-catalog.json', 'api/site-bulletin.json'];
	for (const section of ['series', 'resources']) {
		const folders = await readdir(new URL(`${section}/`, frontend), { withFileTypes: true });
		for (const folder of folders.filter((entry) => entry.isDirectory())) {
			pages.push(`${section}/${folder.name}/index.html`);
		}
	}

	for (const page of landingPages) {
		const html = await readFile(new URL(page, frontend), 'utf8');
		const path = page.slice(0, -'index.html'.length);
		if (/data-lab-dock|data-dock-show|name="robots" content="noindex/.test(html)
			|| !html.includes(`rel="canonical" href="https://telysta.com/${path}"`)) {
			throw new Error(`Invalid public metadata or lab controls in ${page}.`);
		}
	}

	for (const dir of ['_astro', 'brand', 'featured']) {
		await cp(new URL(`${dir}/`, frontend), new URL(`${dir}/`, dist), { recursive: true });
	}
	// Publish the background image files without the /patterns/ specimen page.
	const patterns = await readdir(new URL('patterns/', frontend));
	await mkdir(new URL('patterns/', dist), { recursive: true });
	for (const pattern of patterns.filter((name) => name.endsWith('.webp'))) {
		await cp(new URL(`patterns/${pattern}`, frontend), new URL(`patterns/${pattern}`, dist));
	}

	for (const page of pages) {
		const destination = new URL(page, dist);
		await mkdir(new URL('.', destination), { recursive: true });
		await cp(new URL(page, frontend), destination);
	}
	console.log(`Published ${pages.length} redesigned pages and endpoints alongside the existing permalinks.`);
}
