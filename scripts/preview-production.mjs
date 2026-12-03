import { resolve } from 'node:path';
import { preview } from 'astro';

const port = Number(process.env.TELYSTA_PRODUCTION_TEST_PORT ?? 4398);
const outDir = resolve(process.env.TELYSTA_PRODUCTION_OUTPUT ?? 'dist');
const server = await preview({
	outDir,
	server: { host: '127.0.0.1', port },
	vite: { preview: { strictPort: true } },
});

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.once(signal, async () => {
		await server.stop();
		process.exit(0);
	});
}
