import baselineConfig from './playwright.config';

export default {
	...baselineConfig,
	testMatch: /(?:account-credentials|cloud-comments|console|library-shelf|quote-selection|reader-navigation|wiki-links)\.spec\.ts$/,
};
