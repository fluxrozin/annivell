// 人物・日付はすべて架空。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilDate, type BirthDate } from '../date/index.ts';
import {
  birthChoices, birthdateSections, birthdaySections, birthDecades, fitBirth, fitPartialBirth, isChosenBirth, newPersonDraft, parsePersonDraft, personDraftOf, searchPeople, sexagenaryYear, toPerson, zodiacSign, zodiacSymbol, ZODIAC_SIGNS,
  type Person,
} from './index.ts';
import { normalizeForSearch } from '../search.ts';

const today = civilDate(2026, 12, 30);
const person = (id: string, birth: BirthDate, rest: Partial<Person> = {}): Person => ({
  id, birth, name: id, organization: undefined, phoneticName: undefined, nickname: undefined, ...rest,
});
const ids = (sections: readonly { data: readonly { person: Person }[] }[]) =>
  sections.map((s) => s.data.map((i) => i.person.id));
const birthdays = { range: 'year', order: 'asc', query: '', leapDayPolicy: 'feb28' } as const;
const birthdates = { order: 'asc', yearKind: 'calendar', query: '', decade: undefined, leapDayPolicy: 'feb28' } as const;

test('誕生日：次回の年月でまとめ、昇順・降順を切り替える', () => {
  const people = [
    person('dec29', { year: 1990, month: 12, day: 29 }),
    person('jan', { month: 1, day: 5 }),
    person('today', { year: 2000, month: 12, day: 30 }),
    person('dec31', { month: 12, day: 31 }),
  ];
  const asc = birthdaySections(people, today, birthdays);
  assert.deepEqual(ids(asc), [['today', 'dec31'], ['jan'], ['dec29']]);
  assert.deepEqual(asc.map((s) => s.key), ['2026-12', '2027-1', '2027-12']);
  assert.deepEqual(ids(birthdaySections(people, today, { ...birthdays, order: 'desc' })), [['dec29'], ['jan'], ['dec31', 'today']]);
});

test('誕生日：期間は両端を含む', () => {
  const people = [
    person('d0', { month: 12, day: 30 }), person('d7', { month: 1, day: 6 }), person('d8', { month: 1, day: 7 }),
    person('d30', { month: 1, day: 29 }), person('d31', { month: 1, day: 30 }),
    person('d90', { month: 3, day: 30 }), person('d91', { month: 3, day: 31 }), person('d364', { month: 12, day: 29 }),
  ];
  const within = (range: 'days7' | 'days30' | 'days90' | 'year') =>
    ids(birthdaySections(people, today, { ...birthdays, range })).flat();
  assert.deepEqual(within('days7'), ['d0', 'd7']);
  assert.deepEqual(within('days30'), ['d0', 'd7', 'd8', 'd30']);
  assert.deepEqual(within('days90'), ['d0', 'd7', 'd8', 'd30', 'd31', 'd90']);
  assert.equal(within('year').length, 8);
});

test('誕生日：半年以内は、暦の6か月後の同じ日まで。同じ日がなければ月末まで', () => {
  const within = (from: ReturnType<typeof civilDate>, ...births: [string, number, number][]) =>
    ids(birthdaySections(births.map(([id, month, day]) => person(id, { month, day })), from, { ...birthdays, range: 'halfYear' })).flat();
  assert.deepEqual(within(today, ['today', 12, 30], ['last', 6, 30], ['over', 7, 1], ['yesterday', 12, 29]), ['today', 'last']);
  assert.deepEqual(within(civilDate(2026, 8, 31), ['last', 2, 28], ['over', 3, 1]), ['last']);
});

test('誕生日：2月29日に見ても、2月28日生まれが1年間から漏れない', () => {
  const people = [person('a', { month: 2, day: 28 }), person('b', { month: 2, day: 29 })];
  assert.deepEqual(ids(birthdaySections(people, civilDate(2028, 2, 29), birthdays)), [['b'], ['a']]);
});

test('同じ日は、ふりがな・氏名・IDの順で、並び順や入力順によらず安定する', () => {
  const birth = { year: 1990, month: 1, day: 5 };
  const people = [
    person('3', birth, { name: '同名' }), person('1', birth, { name: '同名' }),
    person('2', birth, { name: '山田', phoneticName: 'やまだ' }), person('4', birth, { name: '青木', phoneticName: 'アオキ' }),
  ];
  const expected = ids(birthdaySections(people, today, birthdays));
  assert.deepEqual(expected[0]!.filter((id) => id === '4' || id === '2'), ['4', '2']);
  assert.ok(expected[0]!.indexOf('1') < expected[0]!.indexOf('3'));
  assert.deepEqual(ids(birthdaySections([...people].reverse(), today, birthdays)), expected);
  assert.deepEqual(ids(birthdaySections(people, today, { ...birthdays, order: 'desc' })), expected);
  assert.deepEqual(ids(birthdateSections(people, today, { ...birthdates, order: 'desc' })), expected);
});

test('生年月日：年でまとめ、同じ年の中は並び順によらず月日順。生年不明は常に最後', () => {
  const people = [
    person('unknownMay', { month: 5, day: 1 }), person('unknownJan', { month: 1, day: 1 }),
    person('nov90', { year: 1990, month: 11, day: 2 }), person('feb90', { year: 1990, month: 2, day: 3 }),
    person('y85', { year: 1985, month: 12, day: 31 }),
  ];
  const asc = birthdateSections(people, today, birthdates);
  assert.deepEqual(ids(asc), [['y85'], ['feb90', 'nov90'], ['unknownJan', 'unknownMay']]);
  assert.deepEqual(asc.map((s) => s.year), [1985, 1990, undefined]);
  assert.deepEqual(asc[0]!.data[0]!.age, 40);
  assert.equal(asc[2]!.data[0]!.age, undefined);
  assert.deepEqual(ids(birthdateSections(people, today, { ...birthdates, order: 'desc' })), [['feb90', 'nov90'], ['y85'], ['unknownJan', 'unknownMay']]);
});

test('生年月日：年代で絞り込む', () => {
  const people = [
    person('a', { year: 1989, month: 1, day: 1 }), person('b', { year: 1990, month: 1, day: 1 }),
    person('c', { year: 1999, month: 1, day: 1 }), person('d', { month: 1, day: 1 }),
  ];
  assert.deepEqual(birthDecades(people, 'calendar'), [1980, 1990]);
  assert.deepEqual(ids(birthdateSections(people, today, { ...birthdates, decade: 1990 })), [['b'], ['c']]);
});

test('生年月日：年度は4月2日から翌年4月1日まで。年代も年度で数える', () => {
  const people = [
    person('apr1', { year: 1990, month: 4, day: 1 }), person('apr2', { year: 1990, month: 4, day: 2 }),
    person('dec', { year: 1990, month: 12, day: 31 }), person('jan', { year: 1991, month: 1, day: 1 }),
    person('nextApr1', { year: 1991, month: 4, day: 1 }), person('nextApr2', { year: 1991, month: 4, day: 2 }),
    person('unknown', { month: 1, day: 1 }),
  ];
  const school = { ...birthdates, yearKind: 'school' } as const;
  const asc = birthdateSections(people, today, school);
  assert.deepEqual(ids(asc), [['apr1'], ['apr2', 'dec', 'jan', 'nextApr1'], ['nextApr2'], ['unknown']]);
  assert.deepEqual(asc.map((s) => s.year), [1989, 1990, 1991, undefined]);
  assert.deepEqual(ids(birthdateSections(people, today, { ...school, order: 'desc' })),
    [['nextApr2'], ['apr2', 'dec', 'jan', 'nextApr1'], ['apr1'], ['unknown']]);
  assert.deepEqual(birthDecades(people, 'school'), [1980, 1990]);
  assert.deepEqual(birthDecades(people, 'calendar'), [1990]);
  assert.deepEqual(ids(birthdateSections(people, today, { ...school, decade: 1980 })), [['apr1']]);
});

test('検索：かな・全半角・大小文字・アクセント・空白の違いを吸収する', () => {
  const birth = { month: 1, day: 1 };
  const people = [
    person('1', birth, { name: '架空 太郎', phoneticName: 'カクウ タロウ', nickname: 'たろちゃん' }),
    person('2', birth, { name: 'Zoë Example' }),
    person('3', birth, { name: undefined, organization: 'サンプル商店' }),
    person('4', birth, { name: 'ハナ' }),
  ];
  const find = (q: string) => searchPeople(people, q).map((p) => p.id);
  assert.deepEqual(find('かくう'), ['1']);
  assert.deepEqual(find('ｶｸｳ'), ['1']);
  assert.deepEqual(find('たろう　かくう'), ['1']);
  assert.deepEqual(find('架空太郎'), ['1']);
  assert.deepEqual(find('タロチャン'), ['1']);
  assert.deepEqual(find('ZOE'), ['2']);
  assert.deepEqual(find('ｅｘａｍｐｌｅ'), ['2']);
  assert.deepEqual(find('さんぷる'), ['3']);
  assert.deepEqual(find('ばな'), []);
  assert.deepEqual(find('  '), ['1', '2', '3', '4']);
  assert.equal(normalizeForSearch('ガ'), 'が');
});

test('検索と期間を併用する', () => {
  const people = [person('sora', { month: 1, day: 1 }), person('soraFar', { month: 6, day: 1 }), person('umi', { month: 1, day: 2 })];
  assert.deepEqual(ids(birthdaySections(people, today, { ...birthdays, range: 'days7', query: 'SORA' })), [['sora']]);
});

test('星座の境界', () => {
  const sign = (month: number, day: number) => zodiacSign({ month, day });
  const starts = [
    [1, 20, 'aquarius', 'capricorn'], [2, 19, 'pisces', 'aquarius'], [3, 21, 'aries', 'pisces'], [4, 20, 'taurus', 'aries'],
    [5, 21, 'gemini', 'taurus'], [6, 22, 'cancer', 'gemini'], [7, 23, 'leo', 'cancer'], [8, 23, 'virgo', 'leo'],
    [9, 23, 'libra', 'virgo'], [10, 24, 'scorpio', 'libra'], [11, 23, 'sagittarius', 'scorpio'], [12, 22, 'capricorn', 'sagittarius'],
  ] as const;
  for (const [month, day, from, before] of starts) {
    assert.equal(sign(month, day), from);
    assert.equal(sign(month, day - 1), before);
  }
  assert.equal(sign(12, 31), 'capricorn');
  assert.equal(sign(1, 1), 'capricorn');
});

test('干支は西暦の年で決まり、60年で一巡する', () => {
  assert.deepEqual([1984, 2020, 2026, 2043, 2044].map(sexagenaryYear), [0, 36, 42, 59, 0]);
  assert.equal(sexagenaryYear(1), 57);
});

test('5,000人でも一覧の計算が実用的な速さで終わる', () => {
  const people = Array.from({ length: 5000 }, (_, i) =>
    person(`p${i}`, { year: 1940 + (i % 80), month: (i % 12) + 1, day: (i % 28) + 1 }, { name: `架空 ${i % 700}`, phoneticName: `カクウ ${i % 700}` }));
  const started = performance.now();
  assert.equal(ids(birthdaySections(people, today, birthdays)).flat().length, 5000);
  birthdateSections(people, today, birthdates);
  birthdaySections(people, today, { ...birthdays, query: 'かくう 1' });
  assert.ok(performance.now() - started < 2000);
});

test('星座記号は12種類とも異なり、絵文字ではなく文字として表示する', () => {
  const symbols = ZODIAC_SIGNS.map(zodiacSymbol);
  assert.equal(new Set(symbols).size, 12);
  assert.ok(symbols.every((symbol) => /^[\u2648-\u2653]\uFE0E$/.test(symbol)));
  assert.equal(zodiacSymbol('aries'), '♈\uFE0E');
  assert.equal(zodiacSymbol('pisces'), '♓\uFE0E');
});

const names = { familyName: '架空', givenName: '花', phoneticFamilyName: 'かくう', phoneticGivenName: 'はな', nickname: 'はなちゃん' };
const noNames = { familyName: '', givenName: '', phoneticFamilyName: '', phoneticGivenName: '', nickname: '' };

test('連絡先にない人の入力。どれか1つの名前と、選んだ誕生日があれば保存できる', () => {
  assert.deepEqual(parsePersonDraft(newPersonDraft), { errors: ['name', 'birth'] });
  assert.deepEqual(parsePersonDraft({ ...newPersonDraft, ...names }), { errors: ['birth'] });
  const birth = { month: 2, day: 29 };
  assert.deepEqual(parsePersonDraft({ ...newPersonDraft, nickname: ' はな ', birth }), { content: { ...noNames, nickname: 'はな', birth } });
  assert.deepEqual(parsePersonDraft(personDraftOf({ ...names, birth })), { content: { ...names, birth } });
});

test('誕生日のホイール。ない日付とこれから来る日を並べず、選べなくなった月日は近い日に直す', () => {
  const now = civilDate(2026, 3, 10);
  const last = (birth: BirthDate) => {
    const { years, months, days } = birthChoices(birth, now);
    return [years.at(-1), months.at(-1), days.at(-1)];
  };
  assert.deepEqual(last({ month: 2, day: 1 }), [2026, 12, 29]);
  assert.deepEqual(last({ year: 2025, month: 2, day: 1 }), [2026, 12, 28]);
  assert.deepEqual(last({ year: 2026, month: 2, day: 1 }), [2026, 3, 28]);
  assert.deepEqual(last({ year: 2026, month: 3, day: 1 }), [2026, 3, 10]);
  assert.equal(birthChoices({ year: 1750, month: 1, day: 1 }, now).years[0], 1750);
  assert.deepEqual(fitBirth({ month: 2, day: 31 }, now), { month: 2, day: 29 });
  assert.deepEqual(fitBirth({ year: 2025, month: 2, day: 29 }, now), { year: 2025, month: 2, day: 28 });
  assert.deepEqual(fitBirth({ year: 2026, month: 12, day: 31 }, now), { year: 2026, month: 3, day: 10 });
  assert.deepEqual(fitBirth({ year: 2000, month: 2, day: 29 }, now), { year: 2000, month: 2, day: 29 });
});

test('選びかけの誕生日。月と日の両方を選ぶまでは、誕生日にならない', () => {
  const now = civilDate(2026, 3, 10);
  for (const part of [{}, { year: 1990 }, { year: 1990, month: 1 }, { day: 1 }]) {
    assert.deepEqual(fitPartialBirth(part, now), part);
    assert.equal(isChosenBirth(part), false);
  }
  assert.equal(isChosenBirth({ month: 1, day: 1 }), true);
  assert.deepEqual(fitPartialBirth({ year: 2026, month: 12 }, now), { year: 2026, month: 3 });
  assert.deepEqual(fitPartialBirth({ year: 1990, month: 2, day: 31 }, now), { year: 1990, month: 2, day: 28 });
});

test('連絡先にない人の氏名。日本語は姓、欧文は名を先にし、氏名がなければニックネームを使う', () => {
  const show = (part: object) => {
    const { name, phoneticName, nickname } = toPerson({ ...noNames, id: 'local:a', birth: { month: 1, day: 1 }, ...part });
    return [name, phoneticName, nickname];
  };
  assert.deepEqual(show(names), ['架空 花', 'かくう はな', 'はなちゃん']);
  assert.deepEqual(show({ familyName: 'Doe', givenName: 'Jane' }), ['Jane Doe', undefined, undefined]);
  assert.deepEqual(show({ familyName: '架空' }), ['架空', undefined, undefined]);
  assert.deepEqual(show({ nickname: 'はな' }), ['はな', undefined, 'はな']);
});
