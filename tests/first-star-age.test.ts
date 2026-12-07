import assert from 'node:assert/strict';
import test from 'node:test';
import { computeFirstStarAge } from '../src/editorial/scripts/firstStarAge';

const DAY_MS = 86_400_000;

test('建站夜数按北京时间（+08:00）跨零点翻转且默认为含首日 1-based 口径', () => {
	const beforeMidnight = Date.parse('2026-05-25T23:59:59+08:00');
	const atMidnight = Date.parse('2026-05-26T00:00:00+08:00');
	const dec7Midnight = Date.parse('2026-12-07T00:00:00+08:00');

	const firstDayEnd = computeFirstStarAge('2026-05-25', beforeMidnight);
	assert.equal(firstDayEnd.nights, 1);
	assert.equal(firstDayEnd.untilNextMidnightMs, 1050);

	const secondDayStart = computeFirstStarAge('2026-05-25', atMidnight);
	assert.equal(secondDayStart.nights, 2);
	assert.equal(secondDayStart.untilNextMidnightMs, DAY_MS + 50);

	// 2026-05-25 to 2026-12-07 inclusive: 7(May)+30(Jun)+31(Jul)+31(Aug)+30(Sep)+31(Oct)+30(Nov)+7(Dec) = 197
	const dec7 = computeFirstStarAge('2026-05-25', dec7Midnight);
	assert.equal(dec7.nights, 197);
});

test('支持 0-based（非含首日）口径并兼容跨时区 UTC 时间戳', () => {
	// 2026-05-25T16:00:00Z === 2026-05-26T00:00:00+08:00 (NYC 12:00 PM EDT)
	const nycNoonUtc = Date.parse('2026-05-25T16:00:00Z');
	assert.equal(computeFirstStarAge('2026-05-25', nycNoonUtc, true).nights, 2);
	assert.equal(computeFirstStarAge('2026-05-25', nycNoonUtc, false).nights, 1);

	// Before startDate clamps cleanly without negative nights
	const beforeOrigin = Date.parse('2026-05-24T12:00:00+08:00');
	assert.equal(computeFirstStarAge('2026-05-25', beforeOrigin, true).nights, 1);
	assert.equal(computeFirstStarAge('2026-05-25', beforeOrigin, false).nights, 0);
});

test('无效起始日期安全回退而不返回 NaN', () => {
	const invalid = computeFirstStarAge('not-a-date', Date.parse('2026-12-07T00:00:00+08:00'), true);
	assert.equal(invalid.nights, 1);
	assert.equal(invalid.untilNextMidnightMs, DAY_MS);
});
