import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

test('crawler-policy.json 声明欢迎 AI 访问与训练并排除非正文 JSON 与受邀目录', async () => {
	const raw = await fs.readFile(path.join(root, 'data/seo/crawler-policy.json'), 'utf8');
	const policy = JSON.parse(raw) as {
		contentSignal: string;
		crawlDelaySeconds: number;
		excludedPaths: string[];
	};
	assert.equal(policy.contentSignal, 'search=yes,ai-input=yes,ai-train=yes');
	assert.equal(policy.crawlDelaySeconds, 0);
	for (const excluded of [
		'/console',
		'/telysta-console',
		'/blog/search-index.json',
		'/api/library-catalog.json',
		'/api/site-bulletin.json',
		'/ebooks/search-index.json',
		'/library/invited/',
		'/ebooks/read/',
	]) {
		assert.ok(policy.excludedPaths.includes(excluded), `Missing excluded path: ${excluded}`);
	}
	assert.ok(!policy.excludedPaths.includes('/ebooks/'), 'Public /ebooks/ pages should not be globally disallowed in robots.txt');
});

test('public/llms.txt 清晰导览公开内容并声明二进制书库抓取边界', async () => {
	const content = await fs.readFile(path.join(root, 'public/llms.txt'), 'utf8');
	assert.match(content, /https:\/\/telysta\.com\/essays\//);
	assert.match(content, /https:\/\/telysta\.com\/series\//);
	assert.match(content, /https:\/\/telysta\.com\/resources\/quintessence\//);
	assert.match(content, /https:\/\/telysta\.com\/rss\.xml/);
	assert.match(content, /https:\/\/telysta\.com\/sitemap\.xml/);
	assert.match(content, /library-files\.telysta\.com\/books\//);
});

test('public/_headers 为静态资源配置长效缓存且严禁包含 X-Robots-Tag: noindex', async () => {
	const headers = await fs.readFile(path.join(root, 'public/_headers'), 'utf8');
	assert.match(headers, /\/_astro\/\*/);
	assert.match(headers, /max-age=31536000,\s*immutable/);
	assert.match(headers, /\/patterns\/\*/);
	assert.doesNotMatch(headers, /X-Robots-Tag:\s*noindex/i);
});
