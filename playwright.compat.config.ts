import baselineConfig from './playwright.config';

export default {
	...baselineConfig,
	testMatch: /(?:account-credentials|article-images|article-series|cloud-comments|console|library-access-reader|library-shelf|quote-selection|reader-navigation|wiki-links)\.spec\.ts$/,
};
