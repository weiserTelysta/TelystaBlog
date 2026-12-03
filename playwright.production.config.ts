import { defineConfig } from '@playwright/test';

const port = Number(process.env.TELYSTA_PRODUCTION_TEST_PORT ?? 4398);

export default defineConfig({
	testDir: './tests/production-browser',
	outputDir: './.tmp/production-browser-results',
	workers: 2,
	use: {
		baseURL: 'http://127.0.0.1:' + port,
		reducedMotion: 'reduce',
		trace: 'retain-on-failure',
	},
	projects: [
		{ name: 'chromium', use: { browserName: 'chromium' } },
		{ name: 'webkit', use: { browserName: 'webkit' } },
	],
	webServer: {
		command: 'node scripts/preview-production.mjs',
		url: 'http://127.0.0.1:' + port,
		timeout: 30_000,
		reuseExistingServer: false,
	},
});
