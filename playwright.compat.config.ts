import baselineConfig from './playwright.config';

export default {
	...baselineConfig,
	testMatch: /(?:account-credentials|archive-reading|article-images|article-series|blog-category-and-links|cloud-comments|console|library-access-reader|library-shelf|loading-stability|music-scores|post-permalinks|quote-selection|reader-navigation|seo-about|share-metadata|wiki-links)\.spec\.ts$/,
};
