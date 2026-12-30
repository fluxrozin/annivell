import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rulesFrom, type Anniversary, type DisplayFormat } from '../domain/anniversaries/index.ts';
import { civilDate, nextOccurrences } from '../domain/date/index.ts';
import { STRINGS } from '../i18n/strings.ts';
import { conversions, headline, occurrencesText } from './anniversaryText.ts';

const today = civilDate(2026, 12, 30);
const event: Anniversary = {
  id: 'x', title: 'x', note: '', date: civilDate(2016, 12, 11), countKind: 'ongoing', countStartMode: 'zeroBased',
  displayFormat: 'days', notify: true, ...rulesFrom({ yearly: true, dayInterval: 100, exactDays: [] }),
};
const show = (language: 'ja' | 'en', displayFormat: DisplayFormat, extra: Partial<Anniversary> = {}) =>
  headline({ ...event, displayFormat, ...extra }, today, 'feb28', STRINGS[language]);

test('経過日数の書き方。0の単位は省く', () => {
  const formats = ['days', 'weeksDays', 'monthsDays', 'yearsMonthsDays', 'years'] as const;
  assert.deepEqual(formats.map((f) => show('ja', f)), ['3,671日', '524週3日', '120か月19日', '10年19日', '10年']);
  assert.deepEqual(formats.map((f) => show('en', f)), ['3,671 days', '524 weeks, 3 days', '120 months, 19 days', '10 years, 19 days', '10 years']);
  assert.equal(show('ja', 'days', { countStartMode: 'oneBased' }), '3,672日目');
  assert.equal(show('en', 'days', { countStartMode: 'oneBased' }), 'Day 3,672');
});

test('当日・未来・1年未満', () => {
  assert.equal(show('ja', 'yearsMonthsDays', { date: today }), '0日');
  assert.equal(show('ja', 'days', { date: today, countStartMode: 'oneBased' }), '1日目');
  assert.equal(show('ja', 'years', { date: today, countKind: 'scheduled' }), '今日');
  assert.equal(show('ja', 'years', { date: civilDate(2027, 1, 5) }), 'あと6日');
  assert.equal(show('ja', 'years', { date: civilDate(2026, 1, 5) }), '1年未満');
});

test('過ぎた予定日は、経過した日数だと分かるように書く', () => {
  const past = { date: civilDate(2026, 12, 29), countKind: 'scheduled' } as const;
  assert.equal(show('ja', 'days', past), '1日経過');
  assert.equal(show('en', 'days', past), '1 day ago');
  assert.equal(show('ja', 'days', { ...past, countStartMode: 'oneBased' }), '2日目');
  assert.equal(show('ja', 'years', past), '1年未満');
});

test('ほかの単位への換算。同じ表記の繰り返しと、来ていない日の換算は出さない', () => {
  const convert = (date: Anniversary['date'], extra: Partial<Anniversary> = {}) =>
    conversions({ ...event, date, ...extra }, today, 'feb28', STRINGS.ja).map(([, text]) => text);
  assert.deepEqual(convert(event.date), ['524週3日', '120か月19日', '10年19日']);
  assert.deepEqual(convert(event.date, { displayFormat: 'years' }), ['3,671日', '524週3日', '120か月19日', '10年19日']);
  assert.deepEqual(convert(civilDate(2026, 12, 29)), []);
  assert.deepEqual(convert(civilDate(2027, 1, 5)), []);
});

test('節目の名前。英語の序数、同じ日の重なり', () => {
  const next = (language: 'ja' | 'en', extra: Partial<Anniversary> = {}) => {
    const e = { ...event, ...extra };
    return nextOccurrences(e, today).map((o) => occurrencesText([o], e, STRINGS[language]));
  };
  assert.deepEqual(next('ja'), ['3,700日', '11周年']);
  assert.deepEqual(next('ja', { countStartMode: 'oneBased' }), ['3,700日目', '11周年']);
  assert.deepEqual(next('en', { countStartMode: 'oneBased' }), ['Day 3,700', '11th anniversary']);
  const both = { ...event, date: civilDate(2025, 12, 30), ...rulesFrom({ yearly: true, dayInterval: 365, exactDays: [365] }) };
  assert.equal(occurrencesText(nextOccurrences(both, today), both, STRINGS.ja), '1周年 · 365日');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map((n) => STRINGS.en.yearAnniversary(n).split(' ')[0]),
    ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']);
});
