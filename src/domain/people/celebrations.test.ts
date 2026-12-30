// 日付はすべて架空。
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { civilDate } from '../date/index.ts';
import { longevityCelebration, nextDayMilestone, traditionalAge } from './celebrations.ts';

test('次の日数の節目は、100日、500日、その後は1,000日ごと。当日はその日を返す', () => {
  const born = civilDate(2020, 1, 1);
  const next = (year: number, month: number, day: number) => {
    const { days, daysUntil } = nextDayMilestone(born, civilDate(year, month, day));
    return [days, daysUntil];
  };
  assert.deepEqual(next(2020, 1, 1), [100, 100]);
  assert.deepEqual(next(2020, 4, 10), [100, 0]);
  assert.deepEqual(next(2020, 4, 11), [500, 399]);
  assert.deepEqual(next(2021, 5, 16), [1000, 499]);
  assert.deepEqual(next(2022, 9, 27), [1000, 0]);
  assert.deepEqual(next(2022, 9, 28), [2000, 999]);
  assert.deepEqual(nextDayMilestone(born, civilDate(2022, 1, 1)).date, civilDate(2022, 9, 27));
});

test('数え年は1月1日に増える', () => {
  const born = civilDate(1990, 5, 18);
  assert.equal(traditionalAge(born, born), 1);
  assert.equal(traditionalAge(born, civilDate(2026, 12, 31)), 37);
  assert.equal(traditionalAge(born, civilDate(2027, 1, 1)), 38);
});

test('長寿のお祝いは、迎える1年前から、その年齢でいる間だけ', () => {
  const born = civilDate(1960, 2, 29);
  const at = (year: number, month: number, day: number) => {
    const found = longevityCelebration(born, civilDate(year, month, day), 'feb28');
    return found && [found.name, found.age, found.daysUntil];
  };
  assert.equal(at(2019, 2, 28), undefined); // 59歳の誕生日
  assert.deepEqual(at(2019, 3, 1), ['還暦', 60, 365]);
  assert.deepEqual(at(2020, 2, 29), ['還暦', 60, 0]);
  assert.deepEqual(at(2021, 2, 27), ['還暦', 60, -364]);
  assert.equal(at(2021, 3, 1), undefined);
  assert.deepEqual(at(2059, 2, 28), ['白寿', 99, 0]);
  assert.deepEqual(at(2059, 3, 1), ['百寿', 100, 365]); // 99歳の間は、次の百寿を出す
});
