import { defineConfig } from '@playwright/test';
import baseline from './playwright.config';

if (!process.env.TELYSTA_KINDLE_FIXTURES) {
	throw new Error('Prepare the real Kindle samples and set TELYSTA_KINDLE_FIXTURES before running this suite.');
}

export default defineConfig({
	...baseline,
	testMatch: /reader-navigation\.spec\.ts$/,
	grep: /original Kindle sample/,
	outputDir: './.tmp/kindle-browser-results',
	workers: 2,
	use: { ...baseline.use, channel: undefined },
	projects: [
		{ name: 'chromium', use: { browserName: 'chromium' } },
		{ name: 'webkit', use: { browserName: 'webkit' } },
	],
});
