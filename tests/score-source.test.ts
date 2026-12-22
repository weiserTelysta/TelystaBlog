import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScoreSource, readGeneratedScore } from '../scripts/lib/score-utils.mjs';

test('score metadata retains flat keys and dotted pickups without mixing them into music', () => {
	const score = parseScoreSource('title=慈光歌\r\n1=Ab\r\n3/4,4.\r\nq5 q1\' q2\' |\r\nH: 恳求慈光');
	assert.equal(score.key, 'Ab');
	assert.equal(score.meter, '3/4');
	assert.equal(score.music, "q5 q1' q2' |");
	assert.deepEqual(score.lyrics, ['恳求慈光']);
});

test('published score artifacts match their source and provide readable fallback metadata', async () => {
	for (const [id, key, meter] of [['guihui', 'Eb', '6/8'], ['jesus-source-of-life', 'C', '4/4'], ['lead-kindly-light', 'Ab', '3/4']]) {
		const score = await readGeneratedScore(process.cwd(), id);
		assert.equal(score.parsed.key, key);
		assert.equal(score.parsed.meter, meter);
		assert.ok(score.parsed.lyrics.length >= 2);
		assert.match(score.svg, /viewBox="[^"]+"/);
		assert.doesNotMatch(score.svg, /(?:NaN|Infinity)/);
	}
});

test('grouped Chinese syllables remain readable in the text score', () => {
	assert.deepEqual(parseScoreSource('H: 2. 主_愿在沙漠').lyrics, ['2. 主愿在沙漠']);
});

test('L: lyrics, chord line and LPH spacing stay out of the readable fallback music', async () => {
	const score = await readGeneratedScore(process.cwd(), 'huochu-ai');
	assert.equal(score.parsed.title, '活出爱');
	assert.equal(score.parsed.key, 'C');
	assert.equal(score.parsed.meter, '12/8');
	assert.equal(score.parsed.tempo, '63');
	assert.match(score.parsed.chords, /^s1\. c2\. g2\. .*c2\.\/e .*d2\.:m .*e2\.:m a2\.:m .*c1\.$/);
	assert.doesNotMatch(score.parsed.music, /\\break|\\bar|LPH:|\\paper/);
	assert.equal(score.parsed.lyrics.length, 1);
	assert.match(score.parsed.lyrics[0], /^有一份爱从天而来，比山高、比海深。测不透、摸不着、却看得见。/);
	assert.match(score.parsed.lyrics[0], /耶稣的爱点燃我，心中熊熊爱火，我们一起向世界活出爱。$/);
	assert.match(score.svg, /viewBox="[^"]+"/);
	assert.doesNotMatch(score.svg, /(?:NaN|Infinity)/);
});

test('explicit L: lyrics drop skip placeholders and keep punctuation readable', () => {
	const parsed = parseScoreSource('1=C\n4/4\nq1 q2 q3 q4 |\nL: 甲 _ 乙， 丙。');
	assert.deepEqual(parsed.lyrics, ['甲乙，丙。']);
});
