import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leadDaysOf, parseSettings, toggleLeadDays } from './settings.ts';

const defaults = {
  appearance: 'system', accentColor: 'green', showContactPhotos: true, showContactLists: true, preferNickname: false, leapDayPolicy: 'feb28',
  showJapaneseYear: true, showTraditionalAge: true, showNextMilestone: true, showLongevity: true, showBirthstone: true, showSeason: true, showMoon: true,
  showZodiac: true, showChineseZodiac: true, showDaysSinceBirth: true, showContactMethods: true, showMemorialServices: true,
  notifyMilestones: false, hideNamesInNotices: false, widgetPeople: false, widgetEvents: false, hideNamesOnLock: true,
  cardTitle: true, cardNames: true, cardCount: true, cardAge: true, cardDate: true, cardJapaneseYear: false, cardAgeThen: false, cardAgeNow: false, cardSeason: false, cardMoon: false,
  birthdayRange: 'year', birthdayOrder: 'asc', birthdateOrder: 'asc', birthdateYearKind: 'calendar',
  anniversaryView: 'elapsed', elapsedOrder: 'desc', upcomingRange: 'year', upcomingOrder: 'asc',
  notifyBirthdays: false, birthdayLeadDays: '1,0', notifyAnniversaries: false, anniversaryLeadDays: '1,0', notifyMinutes: 540,
};

test('保存がない・壊れているときは既定値', () => {
  for (const json of [null, '', '{', 'null', '[]', '"x"', '1']) assert.deepEqual(parseSettings(json), defaults);
});

test('正しい項目だけを引き継ぐ', () => {
  assert.deepEqual(
    parseSettings(JSON.stringify({ appearance: 'dark', showContactPhotos: false, birthdayRange: 'days999', unknown: 1 })),
    { ...defaults, appearance: 'dark', showContactPhotos: false },
  );
});

test('廃止した表示言語の設定は読み飛ばす', () => {
  assert.deepEqual(parseSettings(JSON.stringify({ languageMode: 'en', birthdayOrder: 'desc' })), { ...defaults, birthdayOrder: 'desc' });
});

test('お祝いの画像の年齢は、分ける前に日数と一緒に隠していれば、隠したままにする', () => {
  const ages = (saved: object) => { const { cardCount, cardAge } = parseSettings(JSON.stringify(saved)); return [cardCount, cardAge]; };
  assert.deepEqual([ages({ cardCount: false }), ages({ cardCount: false, cardAge: true }), ages({ cardAge: false })], [[false, false], [false, true], [true, false]]);
});

test('知らせる日の組み合わせは、どれも保存して読み直せる', () => {
  for (const seven of [true, false]) for (const one of [true, false]) for (const zero of [true, false]) {
    const choice = toggleLeadDays(toggleLeadDays(toggleLeadDays('1,0', 7, seven), 1, one), 0, zero);
    assert.equal(parseSettings(JSON.stringify({ birthdayLeadDays: choice })).birthdayLeadDays, choice);
    assert.deepEqual(leadDaysOf(choice), [seven && 7, one && 1, zero && 0].filter((d) => d !== false));
  }
  assert.equal(parseSettings(JSON.stringify({ notifyMinutes: 1440 })).notifyMinutes, 540);
  assert.equal(parseSettings(JSON.stringify({ notifyMinutes: 0 })).notifyMinutes, 0);
});
