import { fileURLToPath } from 'node:url';
import { dev, build } from 'astro';

const root = fileURLToPath(new URL('../design-lab', import.meta.url));
const mode = process.argv.includes('--build') ? 'build' : 'dev';
const portIndex = process.argv.indexOf('--port');
const port = portIndex > -1 && process.argv[portIndex + 1] ? Number(process.argv[portIndex + 1]) : 4329;

if (mode === 'build') {
	await build({ root });
	console.log('Design Lab static preview built to .tmp/design-lab-dist');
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
