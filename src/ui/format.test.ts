import assert from 'node:assert/strict';
import { test } from 'node:test';

import { civilDate } from '../domain/date/index.ts';
import { STRINGS } from '../i18n/strings.ts';
import { exactAgeText, joinNames } from './format.ts';

test('細かい年齢は0の単位を省き、誕生日の当日は出さない', () => {
  const born = civilDate(1990, 5, 18);
  const at = (year: number, month: number, day: number, language: 'ja' | 'en' = 'ja') =>
    exactAgeText(born, civilDate(year, month, day), 'feb28', STRINGS[language]);
  assert.equal(at(2026, 12, 30), '36歳7か月12日');
  assert.equal(at(2026, 12, 30, 'en'), '36 years, 7 months, 12 days');
  assert.equal(at(2026, 6, 18), '36歳1か月');
  assert.equal(at(1990, 8, 23), '3か月5日');
  assert.equal(at(2026, 5, 18), undefined);
});

test('誕生石は12か月分ある', () => {
  for (const { birthstones } of [STRINGS.ja, STRINGS.en]) {
    assert.equal(birthstones.length, 12);
    assert.ok(birthstones.every((stones) => stones.length > 0));
  }
  assert.equal(STRINGS.ja.birthstones.flat().length, 29);
});

test('並べた名前は「·」の後だけで折り返せる', () => {
  const text = joinNames(['トルコ石', 'Blue zircon']);
  assert.equal(text.replaceAll('\u2060', '').replaceAll('\u00a0', ' '), 'トルコ石 · Blue zircon');
  assert.deepEqual(text.split(' ').length, 2);
});
