import baseline from './playwright.config';

export default {
	...baseline,
	testMatch: /(?:console-quality|publication-verification)\.spec\.ts$/,
	outputDir: './.tmp/console-browser-results',
	workers: 2,
	use: { ...baseline.use, channel: undefined },
	projects: [
		{ name: 'chromium', use: { browserName: 'chromium' } },
		{ name: 'webkit', use: { browserName: 'webkit' } },
	],
};
