import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toBirthDate, toPeople } from './toPeople.ts';

test('生年なしと仮の年1604は、生年不明として扱う', () => {
  assert.deepEqual(toBirthDate({ month: 2, day: 29 }), { month: 2, day: 29 });
  assert.deepEqual(toBirthDate({ year: null, month: 2, day: 14 }), { month: 2, day: 14 });
  assert.deepEqual(toBirthDate({ year: 1604, month: 2, day: 29 }), { month: 2, day: 29 });
  assert.deepEqual(toBirthDate({ year: 1990, month: 1, day: 5 }), { year: 1990, month: 1, day: 5 });
  assert.equal(toBirthDate({ year: 2025, month: 2, day: 29 }), undefined);
});

test('誕生日のある人だけを残し、表示できない誕生日は件数で知らせる', () => {
  const { people, everyone, unsupportedCount } = toPeople([
    { id: '1', fullName: ' 架空 太郎 ', phoneticFamilyName: 'かくう', phoneticGivenName: 'たろう', birthday: { month: 1, day: 5 } },
    { id: '2', fullName: '', company: 'サンプル商店', birthday: { year: 1990, month: 1, day: 5 } },
    { id: '3', fullName: '誕生日なし' },
    { id: '4', nonGregorianBirthday: { month: 8, day: 15 } },
    { id: '5', birthday: { month: 2, day: 30 } },
    { id: '6', birthday: { month: 9, day: 9 }, nonGregorianBirthday: { month: 8, day: 1 } },
  ]);
  assert.deepEqual(people.map((p) => p.id), ['1', '2', '6']);
  assert.deepEqual(everyone.map((p) => p.id), ['1', '2', '3', '4', '5', '6']);
  assert.deepEqual([everyone[2]!.name, everyone[2]!.birth], ['誕生日なし', undefined]);
  assert.equal(people[0]!.name, '架空 太郎');
  assert.equal(people[0]!.phoneticName, 'かくう たろう');
  assert.equal(people[1]!.name, undefined);
  assert.equal(people[1]!.organization, 'サンプル商店');
  assert.equal(unsupportedCount, 2);
});
