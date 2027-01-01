import assert from 'node:assert/strict';
import { test } from 'node:test';

import { selectionContent } from '../backup/selection.ts';
import { rulesFrom, type Anniversary, type YearRecord } from '../domain/anniversaries/index.ts';
import { civilDate, moonShape, type CivilDate } from '../domain/date/index.ts';
import { personOccasions } from '../domain/insights/index.ts';
import { createI18n } from '../i18n/i18n.ts';
import { parseSettings, type Settings } from '../settings/settings.ts';
import { eventCard, occasionCard } from '../ui/cardText.ts';
import { toCalendarFile } from './calendarFile.ts';
import { printedRowSize, timelineHtml, type PrintedRow } from './timelineHtml.ts';

const event = (date: CivilDate, extra: Partial<Anniversary> = {}): Anniversary => ({
  id: 'a'.repeat(32), title: '出会った日', note: '秘密のメモ', date, endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased',
  notify: false, photo: 'p.jpg', photoFraming: null, background: null, personIds: ['X'], favorite: true, tags: ['家族'],
  units: { years: false, months: false, weeks: false }, ...rulesFrom({ yearly: true, dayInterval: 100, exactDays: [] }), ...extra,
});
const settings = (change: Partial<Settings> = {}): Settings => ({ ...parseSettings(null), ...change });
const ja = createI18n(['ja-JP']);
const EVERYTHING = { cardJapaneseYear: true, cardAgeThen: true, cardAgeNow: true, cardSeason: true, cardMoon: true } as const;
const NOTHING = { cardTitle: false, cardNames: false, cardCount: false, cardAge: false, cardDate: false } as const;

test('記念画像：初めは題名、日数、日付だけ。選んだものを足せる', () => {
  const met = event(civilDate(2015, 11, 20));
  const people = [{ name: '花子', birth: { year: 1990, month: 1, day: 5 } }, { name: '太郎', birth: { month: 3, day: 1 } }];
  const plain = eventCard(met, people, civilDate(2027, 1, 1), settings(), ja);
  assert.deepEqual([plain.title, plain.count, plain.details, plain.moon], ['出会った日', '4,060日', [], undefined]);
  const full = eventCard(met, people, civilDate(2027, 1, 1), settings(EVERYTHING), ja);
  assert.deepEqual(full.details, ['花子 25歳 → 36歳', '平成27年 · 立冬']);
  assert.equal(full.moon?.name, '満ちていく月');
  // 先の日付では、その日の日数と年齢になる
  const later = eventCard(met, people, civilDate(2030, 11, 20), settings({ cardAgeNow: true }), ja);
  assert.deepEqual([later.count, later.details], ['5,479日', ['花子 現在40歳']]);
});

test('記念画像：題名、名前、日付、日数を別々に隠せ、すべて隠せば何も残らない', () => {
  const met = event(civilDate(2015, 11, 20));
  const people = [{ name: '花子', birth: { year: 1990, month: 1, day: 5 } }];
  const card = (change: Partial<Settings>) => eventCard(met, people, civilDate(2027, 1, 1), settings(change), ja);
  assert.deepEqual(card(NOTHING), { title: '', count: '', period: '', details: [] });
  assert.deepEqual(card({ cardNames: false, cardAgeThen: true }).details, ['当時25歳']);
  // 日付を隠せば、和暦からも年がわからない
  assert.deepEqual(card({ cardDate: false, cardJapaneseYear: true }).details, []);
  // 命日では、今の年齢を数えない
  assert.deepEqual(eventCard({ ...met, memorial: true }, people, civilDate(2027, 1, 1), settings({ cardAgeThen: true, cardAgeNow: true }), ja).details, ['花子 当時25歳']);
});

test('人物の画像：過ぎたばかりのものと次のものを、早い順に選べる', () => {
  const list = (birth: Parameters<typeof personOccasions>[0], today: CivilDate, longevity = true) =>
    personOccasions(birth, today, { policy: 'feb28', longevity }).map((o) => `${o.key} ${o.date.year}-${o.date.month}-${o.date.day}`);
  assert.deepEqual(list({ year: 1966, month: 12, day: 20 }, civilDate(2027, 1, 1)),
    ['birthday-2026 2026-12-20', 'longevity-60 2026-12-20', 'birthday-2027 2027-12-20', 'days-30000 2049-2-7', 'longevity-70 2036-12-20'].sort((a, b) => {
      const at = (t: string) => { const [y, m, d] = t.split(' ')[1]!.split('-').map(Number) as [number, number, number]; return y * 372 + m * 31 + d; };
      return at(a) - at(b);
    }));
  assert.deepEqual(list({ month: 1, day: 5 }, civilDate(2027, 1, 1)), ['birthday-2027 2027-1-5']);
  // 生まれた当日と、その直後にも、0歳の誕生日は出さない
  for (const day of [1, 3]) assert.ok(!list({ year: 2027, month: 1, day: 1 }, civilDate(2027, 1, day)).some((t) => t.startsWith('birthday-2027')));
  const occasion = personOccasions({ year: 1967, month: 1, day: 5 }, civilDate(2027, 1, 1), { policy: 'feb28', longevity: true });
  const birthday = occasionCard(occasion.find((o) => o.kind === 'birthday')!, '花子', settings(), ja);
  assert.deepEqual([birthday.title, birthday.count, birthday.period], ['花子', '60歳', '誕生日 · 2027年1月5日 (火)']);
  const hidden = occasionCard(occasion.find((o) => o.kind === 'birthday')!, '花子', settings(NOTHING), ja);
  assert.deepEqual([hidden.title, hidden.count, hidden.period], ['', '誕生日', '']);
  // 記念日の日数を隠しても、年齢は変わらない
  assert.equal(occasionCard(occasion.find((o) => o.kind === 'birthday')!, '花子', settings({ cardCount: false }), ja).count, '60歳');
});

test('月の形：満ちる間は右、欠ける間は左が光り、新月は細く、満月は丸い', () => {
  const lit = (age: number) => moonShape(age, 200).reduce((sum, { width }) => sum + width, 0) / 200 / (Math.PI / 4);
  const middle = (age: number) => moonShape(age, 201)[100]!;
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.02, `${a} ${b}`);
  near(lit(0), 0); near(lit(7.38), 0.5); near(lit(14.77), 1); near(lit(22.15), 0.5);
  near(middle(7.38).left, 0.5); near(middle(22.15).left, 0); near(middle(22.15).width, 0.5);
  assert.ok(moonShape(3, 50).every(({ left, width }) => left >= 0 && width >= 0 && left + width <= 1.0001));
});

test('カレンダー用のファイル：周年は毎年くり返し、メモは選んだときだけ入れる', () => {
  const now = new Date('2027-01-01T01:02:03.456Z');
  const file = (e: Anniversary, notes = false, policy: 'feb28' | 'mar1' = 'feb28') => toCalendarFile([e], { notes, policy, now });
  const text = file(event(civilDate(2015, 11, 20), { title: '海, 山; 川\\' }));
  assert.match(text, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  for (const line of ['DTSTAMP:20270101T010203Z', 'DTSTART;VALUE=DATE:20151120', 'DTEND;VALUE=DATE:20151121', 'RRULE:FREQ=YEARLY', 'SUMMARY:海\\, 山\\; 川\\\\']) assert.ok(text.split('\r\n').includes(line), line);
  assert.doesNotMatch(text, /秘密/);
  assert.match(file(event(civilDate(2015, 11, 20), { note: 'a\nb' }), true), /DESCRIPTION:a\\nb\r\n/);
  assert.doesNotMatch(file(event(civilDate(2027, 5, 1), rulesFrom({ yearly: false, dayInterval: undefined, exactDays: [] }))), /RRULE/);
  assert.match(file(event(civilDate(2015, 1, 1), { endDate: civilDate(2020, 3, 4) })), /RRULE:FREQ=YEARLY;UNTIL=20200304\r\n/);
  assert.match(file(event(civilDate(2016, 2, 29))), /FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1\r\n/);
  assert.match(file(event(civilDate(2016, 2, 29)), false, 'mar1'), /FREQ=YEARLY;BYYEARDAY=60\r\n/);
  // 長い題名は、文字の途中で切らずに75バイトで折り返す
  const long = '記念日'.repeat(40);
  const folded = file(event(civilDate(2015, 11, 20), { title: long }));
  assert.ok(folded.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(folded.replaceAll('\r\n ', '').includes(`SUMMARY:${long}\r\n`));
});

test('印刷用の年表：入力した文字をタグとして扱わず、行が多いほど詰める', () => {
  const row = { year: '2015', era: '', date: '11月20日', title: '<img src=x onerror="a">&', note: '', major: true };
  const print = (past: readonly PrintedRow[], future: readonly PrintedRow[], title = "<b>'") =>
    timelineHtml({ title, subtitle: '<i>', past, future, futureLabel: 'これから', language: 'ja-JP' });
  const html = print([row], [row]);
  assert.doesNotMatch(html, /<img|<b>|<p><i>/);
  assert.match(html, /&#60;img src=x/);
  // 続く同じ年は省き、「これから」の初めと、元号が変わった行では出し直す
  const years = (page: string) => page.match(/class="year">\d+/g)?.length;
  assert.equal(years(print([row, row], [row, row])), 2);
  assert.equal(years(print([{ ...row, era: '昭和64年' }, { ...row, era: '平成元年' }], [])), 2);
  // 過ぎた行がなければ区切らず、名前を載せなければ見出しも誕生日も出さない
  assert.doesNotMatch(print([], [row]), /これから/);
  assert.doesNotMatch(print([row], [], ''), /<header>/);

  const text = (rows: number) => printedRowSize(rows, true).text;
  assert.deepEqual([text(5), text(500)], [16, 11.5]);
  assert.ok(text(25) < 16);
  assert.ok(printedRowSize(20, true).height * 20 <= 842 - 88 - 118 - 30);
});

test('渡す記念日から、人物、タグ、選んでいない日数の前の言葉、メモ、写真、記録を除く', () => {
  const met = { ...event(civilDate(2015, 11, 20)), countLabel: '花子と出会って' };
  const record = (id: string, note: string, photo: string): YearRecord =>
    ({ owner: { kind: 'anniversary', id }, year: 2026, note, photo, photoFraming: null, takenOn: photo === '' ? null : civilDate(2026, 11, 20) });
  const records = [record(met.id, '海へ', 'r.jpg'), record('b'.repeat(32), '別', 'x.jpg'), { ...record(met.id, '', 'only.jpg'), year: 2025 }];
  const none = selectionContent([met], records, { labels: false, notes: false, photos: false, records: false });
  assert.deepEqual(none, { anniversaries: [{ ...met, countLabel: '', note: '', photo: '', personIds: [], tags: [], favorite: false, notify: true }], records: [] });
  const noted = selectionContent([met], records, { labels: true, notes: true, photos: false, records: true });
  assert.equal(noted.anniversaries[0]?.countLabel, '花子と出会って');
  assert.deepEqual(noted.records, [{ ...records[0], photo: '', takenOn: null }]);
  assert.deepEqual(selectionContent([met], records, { labels: false, notes: false, photos: true, records: true }).records.map((r) => [r.note, r.photo]), [['', 'r.jpg'], ['', 'only.jpg']]);
});
