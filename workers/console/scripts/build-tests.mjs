import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const fixture = (name) => fileURLToPath(new URL('../tests/fixtures/' + name, import.meta.url));

await build({
	entryPoints: [fixture('worker.ts')],
	outfile: '.tmp/test-build/index.js',
	bundle: true,
	format: 'esm',
	platform: 'browser',
	conditions: ['workerd'],
	target: 'es2022',
	external: ['cloudflare:*', 'node:*'],
	plugins: [{
		name: 'test-mail-adapter',
		setup(build) {
			build.onResolve({ filter: /\.\/smtp$/ }, () => ({ path: fixture('smtp.mjs') }));
		},
	}],
});
