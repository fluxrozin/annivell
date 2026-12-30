import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilDate } from './civilDate.ts';
import { japaneseYear, japaneseYearMonth } from './japaneseYear.ts';

test('改元の前日と当日で元号が変わる', () => {
  const cases: [number, number, number, string | undefined][] = [
    [1872, 12, 31, undefined], [1873, 1, 1, '明治6年'],
    [1912, 7, 29, '明治45年'], [1912, 7, 30, '大正元年'],
    [1926, 12, 24, '大正15年'], [1926, 12, 25, '昭和元年'], [1927, 1, 1, '昭和2年'],
    [1989, 1, 7, '昭和64年'], [1989, 1, 8, '平成元年'],
    [2019, 4, 30, '平成31年'], [2019, 5, 1, '令和元年'], [2020, 1, 1, '令和2年'],
  ];
  for (const [y, m, d, expected] of cases) assert.equal(japaneseYear(civilDate(y, m, d)), expected);
});

test('和暦の年に和風月名を続ける。和暦にしない日には付けない', () => {
  assert.equal(japaneseYearMonth(civilDate(1990, 5, 18)), '平成2年 皐月');
  assert.equal(japaneseYearMonth(civilDate(2019, 5, 1)), '令和元年 皐月');
  assert.equal(japaneseYearMonth(civilDate(2026, 12, 31)), '令和8年 師走');
  assert.equal(japaneseYearMonth(civilDate(1872, 12, 31)), undefined);
});
