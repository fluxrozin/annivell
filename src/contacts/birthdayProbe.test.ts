import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarize, toBirthDate } from './birthdayProbe.ts';

test('生年なしを仮の年で埋めない', () => {
  assert.deepEqual(toBirthDate({ month: 2, day: 29 }), { month: 2, day: 29 });
  assert.deepEqual(toBirthDate({ year: null, month: 2, day: 14 }), { month: 2, day: 14 });
  assert.deepEqual(toBirthDate({ year: 1990, month: 1, day: 5 }), { year: 1990, month: 1, day: 5 });
  assert.equal(toBirthDate({ year: 2025, month: 2, day: 29 }), undefined);
  assert.equal(toBirthDate(null), undefined);
});

test('件数を種類ごとに集計する', () => {
  assert.deepEqual(
    summarize([
      { id: '1', birthday: { year: 1990, month: 1, day: 5 } },
      { id: '2', birthday: { month: 2, day: 14 } },
      { id: '3', birthday: { year: 1604, month: 3, day: 3 } },
      { id: '4', birthday: { month: 2, day: 30 } },
      { id: '5', nonGregorianBirthday: { calendar: 'chinese', year: 7, month: 8, day: 15 } },
      { id: '6', birthday: { month: 9, day: 9 }, nonGregorianBirthday: { calendar: 'chinese', month: 8, day: 1 } },
      { id: '7' },
    ]),
    { total: 7, withYear: 2, withoutYear: 2, invalid: 1, year1604: 1, nonGregorian: { chinese: 2 }, nonGregorianOnly: 1 },
  );
});
