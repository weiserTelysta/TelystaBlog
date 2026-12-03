import { cp } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';

const publicDirectory = new URL('../public/', import.meta.url);
const sets = ['brand', 'patterns', 'featured'];
const mediaType = { png: 'image/png', webp: 'image/webp' };

/** @returns {import('astro').AstroIntegration} */
export function labPublicAssets() {
	return {
		name: 'telysta-lab-public-assets',
		hooks: {
			'astro:build:done': async ({ dir }) => {
				await Promise.all(sets.map((name) =>
					cp(new URL(name + '/', publicDirectory), new URL(name + '/', dir), { recursive: true }),
				));
			},
			'astro:server:setup': ({ server }) => {
				server.middlewares.use((request, response, next) => {
					const match = /^\/(brand|patterns|featured)\/([a-z0-9-]+\.(png|webp))(?:\?.*)?$/.exec(request.url ?? '');
					if (!match || (request.method !== 'GET' && request.method !== 'HEAD')) return next();
					const file = new URL(match[1] + '/' + match[2], publicDirectory);
					const stream = createReadStream(fileURLToPath(file));
					stream.once('open', () => {
						response.setHeader('Content-Type', mediaType[match[3]]);
						if (request.method === 'HEAD') {
							stream.destroy();
							response.end();
						} else stream.pipe(response);
					});
					stream.once('error', next);
				});
			},
		},
	};
}
