import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilDate } from '../domain/date/index.ts';
import { createI18n } from './i18n.ts';

test('表示言語を選ぶ', () => {
  assert.equal(createI18n('system', ['ja-JP']).s.birthdays, '誕生日');
  assert.equal(createI18n('system', ['fr-FR', 'ja-JP']).s.birthdays, 'Birthdays');
  assert.equal(createI18n('system', []).s.birthdays, 'Birthdays');
  assert.equal(createI18n('en', ['ja-JP']).label('birthdays'), 'Birthdays');
  const both = createI18n('both', ['en-US']);
  assert.equal(both.label('birthdays'), '誕生日 Birthdays');
  assert.equal(both.label('languageBoth'), '日本語＋English');
  assert.equal(both.s.inDays(6), 'あと6日');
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
      assert.equal(ja.monthDayWeekday(civilDate(2027, 1, 5)), '1月5日(火)');
      assert.equal(ja.fullDate(civilDate(1990, 1, 5)), '1990年1月5日(金)');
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
