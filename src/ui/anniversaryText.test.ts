import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rulesFrom, type Anniversary } from '../domain/anniversaries/index.ts';
import { civilDate, nextOccurrences } from '../domain/date/index.ts';
import { createI18n } from '../i18n/i18n.ts';
import { STRINGS } from '../i18n/strings.ts';
import { conversions, headline, labeledHeadline, occurrencesText, periodText, splitNumbers } from './anniversaryText.ts';

const today = civilDate(2026, 12, 30);
const event: Anniversary = {
  id: 'x', title: 'x', note: '', date: civilDate(2015, 11, 20), endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased',
  units: { years: false, months: false, weeks: false }, notify: true, photo: '', photoFraming: null, background: null, personIds: [], favorite: false, tags: [], ...rulesFrom({ yearly: true, dayInterval: 100, exactDays: [] }),
};
const units = (names: string) =>
  ({ years: names.includes('y'), months: names.includes('m'), weeks: names.includes('w') });
const show = (language: 'ja' | 'en', names = '', extra: Partial<Anniversary> = {}) =>
  headline({ ...event, units: units(names), ...extra }, today, 'feb28', STRINGS[language]);

test('経過日数の書き方。選んだ単位に分け、0の単位は省く', () => {
  const choices = ['', 'w', 'm', 'y', 'ym', 'ymw'];
  assert.deepEqual(choices.map((c) => show('ja', c)), ['4,058日', '579週5日', '133か月10日', '11年40日', '11年1か月10日', '11年1か月1週3日']);
  assert.deepEqual(choices.map((c) => show('en', c)),
    ['4,058 days', '579 weeks, 5 days', '133 months, 10 days', '11 years, 40 days', '11 years, 1 month, 10 days', '11 years, 1 month, 1 week, 3 days']);
  assert.equal(show('ja', 'y', { date: civilDate(2016, 12, 30) }), '10年');
  assert.equal(show('ja', 'ym', { date: civilDate(2026, 12, 20) }), '10日');
});

test('当日・未来・当日を含む設定', () => {
  assert.equal(show('ja', 'ym', { date: today }), '今日');
  assert.equal(show('en', '', { date: today, countStartMode: 'oneBased' }), 'Today');
  assert.equal(show('ja', '', { countStartMode: 'oneBased' }), '4,059日目');
  assert.equal(show('en', '', { countStartMode: 'oneBased' }), 'Day 4,059');
  assert.equal(show('ja', 'y', { date: civilDate(2027, 1, 5) }), 'あと6日');
});

test('期間は、過ぎた日だけ今日までを添える', () => {
  const i18n = createI18n(['ja-JP']);
  assert.equal(periodText(event, today, i18n), '2015年11月20日 (金) – 2026年12月30日 (水)');
  assert.equal(periodText({ ...event, date: today }, today, i18n), '2026年12月30日 (水)');
  assert.equal(periodText({ ...event, date: civilDate(2027, 1, 5) }, today, i18n), '2027年1月5日 (火)');
});

test('節目の名前。英語の序数、同じ日の重なり', () => {
  const next = (language: 'ja' | 'en', extra: Partial<Anniversary> = {}) => {
    const e = { ...event, ...extra };
    return nextOccurrences(e, today).map((o) => occurrencesText([o], e, STRINGS[language]));
  };
  assert.deepEqual(next('ja'), ['4,100日', '12周年']);
  assert.deepEqual(next('ja', { countStartMode: 'oneBased' }), ['4,100日目', '12周年']);
  assert.deepEqual(next('en', { countStartMode: 'oneBased' }), ['Day 4,100', '12th anniversary']);
  const both = { ...event, date: civilDate(2025, 12, 30), ...rulesFrom({ yearly: true, dayInterval: 365, exactDays: [365] }) };
  assert.equal(occurrencesText(nextOccurrences(both, today), both, STRINGS.ja), '1周年 · 365日');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map((n) => STRINGS.en.yearAnniversary(n).split(' ')[0]),
    ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '101st', '111th']);
});

test('写真に重ねる日数を、数字と単位に分ける', () => {
  const split = (count: string) => splitNumbers(count).map(({ text, isNumber }) => (isNumber ? `[${text}]` : text.replaceAll('\u2009', '_'))).join('');
  assert.equal(split('11年40日'), '[11]_年_[40]_日');
  assert.equal(split('あと1,234日'), 'あと_[1,234]_日');
  assert.equal(split('11 years, 40 days'), '[11] years, [40] days');
  assert.equal(split('今日'), '今日');
});

test('終わった期間、命日、日数の前の言葉', () => {
  const i18n = createI18n(['ja-JP']);
  const ended = { ...event, endDate: civilDate(2016, 11, 20), countLabel: '付き合って' };
  assert.equal(periodText(ended, today, i18n), '2015年11月20日 (金) – 2016年11月20日 (日)');
  assert.equal(labeledHeadline(ended, today, 'feb28', STRINGS.ja), '付き合って 366日');
  assert.equal(labeledHeadline({ ...ended, date: today, endDate: null }, today, 'feb28', STRINGS.ja), '今日');
  const memorial = { ...event, memorial: true, ...rulesFrom({ yearly: true, dayInterval: undefined, exactDays: [] }) };
  assert.equal(occurrencesText(nextOccurrences(memorial, today), memorial, STRINGS.ja), '12年');
});
