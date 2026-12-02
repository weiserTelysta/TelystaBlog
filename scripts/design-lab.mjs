import { fileURLToPath } from 'node:url';
import { dev, build } from 'astro';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../design-lab', import.meta.url));
const cloudflarePreview = process.argv.includes('--cloudflare-preview');
if (cloudflarePreview && (process.env.CF_PAGES !== '1' || process.env.CF_PAGES_BRANCH !== 'redesign/design-lab')) {
	process.exit(0);
}

const portIndex = process.argv.indexOf('--port');
const port = portIndex > -1 && process.argv[portIndex + 1] ? Number(process.argv[portIndex + 1]) : 4329;

if (cloudflarePreview || process.argv.includes('--build')) {
	if (cloudflarePreview) {
		if (process.env.LAB_SCENARIO_B_VOCALOID === '1' || process.env.LAB_SCENARIO_C_MANY === '1') {
			throw new Error('Design Lab resource fixtures are for local verification only.');
		}
		execFileSync('npm', ['run', 'lab:check'], { stdio: 'inherit' });
	}
	const outDir = cloudflarePreview ? fileURLToPath(new URL('../dist/', import.meta.url)) : undefined;
	await build({ root, ...(outDir ? { outDir } : {}) });
	console.log(`Design Lab static preview built to ${outDir ?? '.tmp/design-lab-dist'}`);
	process.exit(0);
}

const server = await dev({
	root,
	server: { host: '127.0.0.1', port },
	vite: { server: { strictPort: true } },
});

console.log(`Vademecum Telystae · Design Lab running at http://127.0.0.1:${port}/`);
for (const signal of ['SIGINT', 'SIGTERM']) {
	process.once(signal, async () => {
		await server.stop();
		process.exit(0);
	});
}
