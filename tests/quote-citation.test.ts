import assert from 'node:assert/strict';
import test from 'node:test';
import { buildQuoteCitationUrl, decodeQuoteHash, encodeQuoteHash } from '../src/lib/annotations/anchor';
import type { QuoteSelector } from '../shared/contracts/quoteSelector';

const REVISION = 'a'.repeat(64);

test('encodeQuoteHash 与 decodeQuoteHash 支持中日英文选段往返并生成纯 URL 安全字符', () => {
	const quote: QuoteSelector = {
		revision: REVISION,
		block: 4,
		start: 12,
		exact: 'ずっと拝見しており、终于能够发出委托。',
		prefix: '0123456789abcdefghijklmnopqrstuvwxyz',
		suffix: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
	};

	const hash = encodeQuoteHash(quote);
	assert.match(hash, /^#q=[A-Za-z0-9_-]+$/);

	const decoded = decodeQuoteHash(hash, REVISION);
	assert.ok(decoded);
	assert.equal(decoded.revision, REVISION);
	assert.equal(decoded.block, 4);
	assert.equal(decoded.start, 12);
	assert.equal(decoded.exact, quote.exact);
	assert.equal(decoded.prefix, 'opqrstuvwxyz');
	assert.equal(decoded.suffix, 'ABCDEFGHIJKL');
});

test('buildQuoteCitationUrl 保留文章路径并替换旧锚点，拒绝非 HTTP(S) 协议', () => {
	const quote: QuoteSelector = {
		revision: REVISION,
		block: 0,
		start: 0,
		exact: '海洋商业共和国',
		prefix: '',
		suffix: '的旧贵族',
	};

	const url = buildQuoteCitationUrl(quote, 'https://telysta.com/blog/WEISER1e5a9b988c96/#old-anchor');
	assert.ok(url.startsWith('https://telysta.com/blog/WEISER1e5a9b988c96/#q='));
	assert.ok(!url.includes('#old-anchor'));

	const parsed = new URL(url);
	const restored = decodeQuoteHash(parsed.hash, REVISION);
	assert.ok(restored);
	assert.equal(restored.exact, '海洋商业共和国');
	assert.equal(restored.prefix, '');
	assert.equal(restored.suffix, '的旧贵族');

	assert.throws(() => buildQuoteCitationUrl(quote, 'javascript:alert(1)'));
});

test('decodeQuoteHash 严格拒绝超长、非法编码、控制字符、跨段换行或越界参数', () => {
	assert.equal(decodeQuoteHash('', REVISION), null);
	assert.equal(decodeQuoteHash('#discussion', REVISION), null);
	assert.equal(decodeQuoteHash('#q=' + 'A'.repeat(2049), REVISION), null);
	assert.equal(decodeQuoteHash('#q=not!valid@base64', REVISION), null);
	assert.equal(decodeQuoteHash('#q=////', REVISION), null);

	const encodeRaw = (obj: unknown) =>
		'#q=' + Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');

	assert.equal(decodeQuoteHash(encodeRaw({ b: -1, s: 0, t: '合法文本' }), REVISION), null);
	assert.equal(decodeQuoteHash(encodeRaw({ b: 0, s: 0, t: '第一行\n第二行' }), REVISION), null);
	assert.equal(decodeQuoteHash(encodeRaw({ b: 0, s: 0, t: 'a' }), REVISION), null);
	assert.equal(decodeQuoteHash(encodeRaw({ b: 0, s: 0, t: '含控制符\u0007文本' }), REVISION), null);
	assert.equal(decodeQuoteHash(encodeRaw(['array']), REVISION), null);
});
