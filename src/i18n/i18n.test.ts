import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilDate } from '../domain/date/index.ts';
import { createI18n } from './i18n.ts';
import { sexagenaryYear } from '../domain/people/index.ts';
import { STRINGS } from './strings.ts';

test('表示言語を選ぶ', () => {
  assert.equal(createI18n('system', ['ja-JP']).s.birthdays, '誕生日');
  assert.equal(createI18n('system', ['fr-FR', 'ja-JP']).s.birthdays, 'Birthdays');
  assert.equal(createI18n('system', []).s.birthdays, 'Birthdays');
  assert.equal(createI18n('en', ['ja-JP']).s.birthdays, 'Birthdays');
  assert.equal(createI18n('ja', ['en-US']).s.birthdays, '誕生日');
});

test('単数・複数と桁区切り', () => {
  const { s } = createI18n('en', []);
  assert.equal(s.inDays(1), 'in 1 day');
  assert.equal(s.days(2), '2 days');
  assert.equal(s.days(13508), '13,508 days');
  assert.equal(createI18n('ja', []).s.days(1000000), '1,000,000日');
  assert.equal(s.days(999), '999 days');
});

test('日付は端末のタイムゾーンや和暦の設定に左右されず、地域の並びに従う', () => {
  const original = process.env.TZ;
  try {
    for (const tz of ['Pacific/Honolulu', 'Asia/Tokyo', 'Pacific/Kiritimati']) {
      process.env.TZ = tz;
      const ja = createI18n('ja', ['ja-JP-u-ca-japanese']);
      assert.equal(ja.monthDayWeekday(civilDate(2027, 1, 5)), '1月5日 (火)');
      assert.equal(ja.fullDate(civilDate(1990, 1, 5)), '1990年1月5日 (金)');
      assert.equal(ja.yearMonth(civilDate(2027, 1, 1)), '2027年1月');
      assert.equal(ja.monthDay({ month: 2, day: 29 }), '2月29日');
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
  const date = civilDate(2027, 1, 5);
  assert.equal(createI18n('en', ['en-US']).monthDay(date), 'Jan 5');
  assert.equal(createI18n('en', ['ja-JP', 'en-GB']).monthDay(date), '5 Jan');
});

test('文言の約物は欧文のものを使う（日本語の句読点を除く）', () => {
  const texts = (value: unknown): string[] =>
    typeof value === 'string' ? [value]
    : typeof value === 'function' ? [String(value === STRINGS.ja.joinUnits || value === STRINGS.en.joinUnits ? value([]) : value(1))]
    : Object.values(value as object).flatMap(texts);
  for (const mode of ['ja', 'en'] as const) {
    const { s } = createI18n(mode, []);
    assert.deepEqual(texts(s).filter((text) => /[（）［］｛｝【】「」『』：；！？・…〜～＋％／　]/.test(text)), []);
    assert.deepEqual(texts(s).filter((text) => /\S\(/.test(text)), [], '括弧の前は半角スペースを空ける');
  }
});

test('十干と干支の名前。日本語は読みと動物を添え、英語は五行と動物', () => {
  const names = (language: 'ja' | 'en') => [1924, 1966, 1990, 2024, 2043].map(sexagenaryYear)
    .map((index) => [STRINGS[language].stem(index), STRINGS[language].branch(index)].join(' '));
  assert.deepEqual(names('ja'), ['甲 (きのえ) 子 (ね : 鼠)', '丙 (ひのえ) 午 (うま : 馬)', '庚 (かのえ) 午 (うま : 馬)', '甲 (きのえ) 辰 (たつ : 龍)', '癸 (みずのと) 亥 (い : 猪)']);
  assert.deepEqual(names('en'), ['Wood Rat', 'Fire Horse', 'Metal Horse', 'Wood Dragon', 'Water Boar']);
});
