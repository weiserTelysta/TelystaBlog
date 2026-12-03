import { fileURLToPath } from 'node:url';
import { build } from 'astro';

if (process.argv.includes('--legacy')) {
	throw new Error('Use the refactor/unified-frontend-baseline checkpoint for the historical dual build.');
}
if (process.env.LAB_SCENARIO_B_VOCALOID === '1' || process.env.LAB_SCENARIO_C_MANY === '1') {
	throw new Error('Resource scenarios belong to the Design Lab preview.');
}

await build({ root: fileURLToPath(new URL('../', import.meta.url)) });
