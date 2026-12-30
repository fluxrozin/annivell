import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSettings } from './settings.ts';

const defaults = {
  languageMode: 'system', appearance: 'system', showContactPhotos: true, leapDayPolicy: 'feb28',
  birthdayRange: 'year', birthdayOrder: 'asc', birthdateOrder: 'asc',
  anniversaryView: 'elapsed', elapsedOrder: 'desc', upcomingRange: 'year', upcomingOrder: 'asc',
};

test('保存がない・壊れているときは既定値', () => {
  for (const json of [null, '', '{', 'null', '[]', '"x"', '1']) assert.deepEqual(parseSettings(json), defaults);
});

test('正しい項目だけを引き継ぐ', () => {
  assert.deepEqual(
    parseSettings(JSON.stringify({ languageMode: 'en', appearance: 'dark', showContactPhotos: false, birthdayRange: 'days999', unknown: 1 })),
    { ...defaults, languageMode: 'en', appearance: 'dark', showContactPhotos: false },
  );
});

test('廃止した日英併記モードは、iPhone の設定に合わせる', () => {
  assert.deepEqual(parseSettings(JSON.stringify({ languageMode: 'both', birthdayOrder: 'desc' })), { ...defaults, birthdayOrder: 'desc' });
});
