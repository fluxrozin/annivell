import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { rulesFrom, type Anniversary } from '../domain/anniversaries/index.ts';
import { addDays, toEpochDay, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import type { Person } from '../domain/people/index.ts';
import { createI18n } from '../i18n/i18n.ts';
import { parseSettings, type Settings } from '../settings/settings.ts';
import { squareCrop } from './photoCrop.ts';
import { WIDGET_DAYS, widgetContent } from './widgetData.ts';

const now = new Date(2027, 0, 1, 9);
const today: CivilDate = { year: 2027, month: 1, day: 1 };
const settings = (change: Partial<Settings> = {}): Settings => ({ ...parseSettings(null), ...change });
const person = (id: string, birth: BirthDate): Person =>
  ({ id, name: id, organization: undefined, phoneticName: undefined, nickname: undefined, birth });
const event = (id: string, date: CivilDate, extra: Partial<Anniversary> = {}): Anniversary => ({
  id, title: id, note: '', date, endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased', notify: true, photo: '', photoFraming: null, background: null, personIds: [], favorite: false, tags: [],
  units: { years: false, months: false, weeks: false },
  ...rulesFrom({ yearly: true, dayInterval: undefined, exactDays: [] }), ...extra,
});

const people = [person('架空花', { year: 1967, month: 1, day: 4 })];
const events = [event('開店', { year: 2016, month: 1, day: 3 }), event('旅行', { year: 2026, month: 12, day: 22 }, { favorite: true, photo: 'a.jpg' })];
const content = (change: Partial<Settings> = {}, rest: Partial<Parameters<typeof widgetContent>[0]> = {}) =>
  widgetContent({ settings: settings(change), i18n: createI18n(['ja-JP']), contactsStatus: 'ready', people, events, now, ...rest });

test('選んでいないものは渡さない。今日の暦は渡す', () => {
  const { data, photos } = content()!;
  assert.equal(data.enabled, false);
  assert.deepEqual([data.upcoming, data.events, photos], [[], [], []]);
  assert.doesNotMatch(JSON.stringify(data), /架空|開店|旅行/);
  assert.equal(data.days.length, WIDGET_DAYS);
  assert.equal(data.days[0]?.year, '令和9年');
  assert.ok(data.days.every(({ season, phase }) => !/[()]/.test(season + phase))); // 読み方は省く
  const onlyPeople = content({ widgetPeople: true })!.data;
  assert.deepEqual(new Set(onlyPeople.upcoming.map(({ title }) => title)), new Set(['架空花']));
  assert.doesNotMatch(JSON.stringify(onlyPeople), /開店|旅行/);
});

test('近い順に、日ごとの文を渡す', () => {
  const { data, photos } = content({ widgetPeople: true, widgetEvents: true })!;
  assert.equal(data.start, toEpochDay(today));
  assert.deepEqual(data.upcoming.slice(0, 2).map(({ day, title, detail, path }) => [day - data.start, title, detail, path]), [
    [2, '開店', '11周年', `/anniversaries/${encodeURIComponent('開店')}`],
    [3, '架空花', '60歳 · 還暦', `/person/${encodeURIComponent('架空花')}`],
  ]);
  assert.deepEqual(data.until.slice(0, 3), ['今日', '明日', 'あと2日']);
  assert.equal(data.until.length, 367); // 1年先まで。それより先の予定は、後の日のために渡す
  assert.deepEqual(data.events.map(({ title }) => title), ['旅行', '開店']); // お気に入りが先
  assert.deepEqual(data.events[0]?.counts.slice(0, 2), ['10日', '11日']);
  assert.deepEqual(photos.map(({ name }) => name), [data.events[0]?.photo]);
});

test('記念日が多くても、経過日数のウィジェットで選べる', () => {
  const many = Array.from({ length: 150 }, (_, i) => event(`e${i}`, { year: 2016, month: 1, day: 3 }));
  const { data } = content({ widgetEvents: true }, { events: many })!;
  assert.deepEqual(new Set(data.events.map(({ id }) => id)), new Set(many.map(({ id }) => id)));
});

test('短い間隔の節目だけでも、渡す日数のどの日でも3件を出せる。ほかの予定は押し出さない', () => {
  for (const dayInterval of [1, 7, 10]) {
    const often = event('often', { year: 2017, month: 1, day: 15 }, rulesFrom({ yearly: false, dayInterval, exactDays: [] }));
    const { data } = content({ widgetPeople: true, widgetEvents: true }, { events: [often] })!;
    const days = data.upcoming.map(({ day }) => day - data.start);
    assert.deepEqual(days, [...days].sort((a, b) => a - b));
    for (let day = 0; day < WIDGET_DAYS; day++) assert.ok(days.filter((d) => d >= day).length >= 3, `${dayInterval}日ごとの${day}日目`);
    assert.ok(data.upcoming.some(({ birthday }) => birthday));
  }
  // 人が多く、件数の上限で先の日が切れるときも同じ。
  const many = Array.from({ length: 2000 }, (_, i) => { const { month, day } = addDays(today, i % 365); return person(`p${i}`, { month, day }); });
  const { upcoming, start } = content({ widgetPeople: true }, { people: many })!.data;
  assert.ok(upcoming.filter(({ day }) => day - start >= WIDGET_DAYS - 1).length >= 3);
  assert.ok(upcoming.length <= 200);
});

test('日数の前の言葉は、ロック画面で外せるよう別にも渡す', () => {
  const labeled = content({ widgetEvents: true }, { events: [event('出会い', { year: 2023, month: 8, day: 16 }, { countLabel: '架空花と出会って' })] })!.data.events[0]!;
  assert.deepEqual([labeled.label, labeled.counts[0]], ['架空花と出会って', `${labeled.label} 1,234日`]);
});

test('写真の位置を変えると、別の名前になる', () => {
  const nameOf = (photoFraming: Anniversary['photoFraming']) =>
    content({ widgetEvents: true }, { events: [event('旅行', today, { photo: 'a.jpg', photoFraming })] })!.photos[0]?.name;
  assert.notEqual(nameOf(null), nameOf({ aspect: 1.5, x: 0.4, y: 0.5, zoom: 2, rotation: 0 }));
});

test('読めていない内容があれば、今のものを残す', () => {
  for (const contactsStatus of ['loading', 'error'] as const) {
    assert.equal(content({ widgetPeople: true }, { contactsStatus }), undefined);
    assert.equal(content({}, { contactsStatus })?.answers, undefined);
  }
  assert.equal(content({ widgetEvents: true }, { events: undefined }), undefined);
  assert.equal(content({ widgetPeople: true }, { contactsStatus: 'denied', people: [] })?.data.upcoming.length, 0);
});

test('ショートカットは、その日か次の節目を答える', () => {
  const answers = content()!.answers!;
  assert.equal(answers.length, WIDGET_DAYS);
  assert.match(answers[0]!, /^今日の節目はありません。次はあと2日、1月3日 \(日\) の開店 \(11周年\)です。$/);
  assert.equal(answers[2], '今日の節目は、開店 (11周年)です。');
  assert.equal(answers[3], '今日の節目は、架空花 (誕生日, 60歳 · 還暦)です。');
  assert.equal(content({}, { people: [], events: [] })!.answers![0], 'これから1年の節目はありません。');
});

test('先の日の文は、その日に計算し直したものと同じ', () => {
  const [first, later] = [content({ widgetEvents: true })!, content({ widgetEvents: true }, { now: new Date(2027, 0, 11) })!];
  const tenth = toEpochDay(addDays(today, 10)) - first.data.start;
  assert.deepEqual(first.data.events.map(({ counts }) => counts[tenth]), later.data.events.map(({ counts }) => counts[0]));
  assert.deepEqual(first.data.days[tenth], later.data.days[0]);
  assert.equal(first.answers![tenth], later.answers![0]);
});

test('次の予定とショートカットの答えは、渡す日数のどの日に見ても、その日に計算し直したものと同じ', () => {
  const often = (dayInterval: number) => event('often', { year: 2017, month: 1, day: 15 }, rulesFrom({ yearly: false, dayInterval, exactDays: [] }));
  const many = (count: number) => Array.from({ length: count }, (_, i) => { const { month, day } = addDays(today, i % 365); return person(`p${i}`, { month, day }); });
  const near = [person('a', { month: 1, day: 5 })];
  const cases: readonly Readonly<{ people: readonly Person[]; events: readonly Anniversary[] }>[] = [
    { people: near, events: [] }, { people: [person('leap', { year: 2000, month: 2, day: 29 })], events: [] },
    { people: many(200), events: [often(1)] }, { people: many(2000), events: [] },
    ...[1, 7, 8, 10, 30].flatMap((days) => [{ people: near, events: [often(days)] }, { people: [person('far', { month: 12, day: 1 })], events: [often(days)] }]),
  ];
  const on = { widgetPeople: true, widgetEvents: true };
  for (const [index, source] of cases.entries()) {
    const first = content(on, source)!;
    for (let day = 0; day < WIDGET_DAYS; day++) {
      const later = content(on, { ...source, now: new Date(2027, 0, 1 + day, 9) })!;
      // WidgetData.swift の next(from:) と同じ絞り方
      const shown = ({ data }: typeof first, from: number) => data.upcoming.filter((item) => data.until[item.day - from] !== undefined).slice(0, 3);
      assert.deepEqual(shown(first, later.data.start), shown(later, later.data.start), `${index}番目の${day}日目`);
      assert.equal(first.answers![day], later.answers![0], `${index}番目の${day}日目の答え`);
    }
  }
});

test('写真の切り出しは、画像の中に収まる', () => {
  const image = { width: 1200, height: 800 };
  const plain = squareCrop(null, image, 480);
  assert.deepEqual(plain.resize, { width: 720, height: 480 });
  assert.deepEqual(plain.crop(plain.resize), { originX: 120, originY: 0, width: 480, height: 480 });
  const left = squareCrop({ aspect: 1.5, x: 0, y: 0.5, zoom: 1, rotation: 0 }, image, 480);
  assert.equal(left.crop(left.resize).originX, 0);
  // 90度回すと、縦横が入れ替わる。
  const turned = squareCrop({ aspect: 1.5, x: 0, y: 0.5, zoom: 1, rotation: 90 }, image, 480);
  assert.deepEqual(turned.crop({ width: turned.resize.height, height: turned.resize.width }), { originX: 0, originY: 0, width: 480, height: 480 });
});

test('共有の保管場所のコードは、アプリとウィジェットで同じ', () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}/SharedGroup.swift`, import.meta.url), 'utf8');
  assert.equal(read('targets/widget'), read('modules/shared-store/ios'));
});

test('本体とウィジェットが署名で宣言した App Group をキーチェーンに明示する', () => {
  const load = createRequire(import.meta.url);
  const { expo } = load('../../app.json');
  const widget = load('../../targets/widget/expo-target.config.js')(expo);
  const key = 'com.apple.security.application-groups';
  const groups = expo.ios.entitlements[key];
  assert.deepEqual(groups, ['group.com.hitokoyomi.app']);
  assert.deepEqual(widget.entitlements[key], groups);
  const swift = readFileSync(new URL('../../targets/widget/SharedGroup.swift', import.meta.url), 'utf8');
  assert.ok(swift.includes(`kSecAttrAccessGroup: "${groups[0]}"`));
  assert.doesNotMatch(swift, /embedded\.mobileprovision/);
});
