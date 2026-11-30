import { createReadStream } from 'node:fs';
import { access } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { dev } from 'astro';

const directory = resolve(process.argv[2] ?? '../the-code-of-quintessence/local');
await access(join(directory, 'volume-1.json'));
process.env.TELYSTA_LOCAL_ARCHIVE_DIR = directory;

const mediaType = {
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	avif: 'image/avif',
	bmp: 'image/bmp',
};

const site = await dev({
	server: { host: '127.0.0.1', port: 4326 },
	vite: {
		server: { strictPort: true },
		plugins: [{
			name: 'telysta-local-archive-media',
			configureServer(server) {
				server.middlewares.use('/__local-archive-media/', (request, response) => {
					const match = /^\/([a-f0-9]{64}\.(png|jpe?g|gif|webp|avif|bmp))$/.exec(request.url ?? '');
					if (request.method !== 'GET' || !match) {
						response.writeHead(404).end();
						return;
					}
					const stream = createReadStream(join(directory, 'media', match[1]));
					stream.once('open', () => {
						response.writeHead(200, {
							'Content-Type': mediaType[match[2]],
							'Cache-Control': 'private, no-store',
							'X-Content-Type-Options': 'nosniff',
						});
						stream.pipe(response);
					});
					stream.once('error', () => {
						if (response.headersSent) response.destroy();
						else response.writeHead(404).end();
					});
					response.once('close', () => stream.destroy());
				});
			},
		}],
	},
});
console.log('本地档案预览 http://127.0.0.1:4326/resources/quintessence/');
for (const signal of ['SIGINT', 'SIGTERM']) {
	process.once(signal, async () => {
		await site.stop();
		process.exit(0);
	});
}
