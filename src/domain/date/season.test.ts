import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, civilDate, seasonOf, solarLongitude } from './index.ts';

/** 国立天文台「暦要項」の節気の日時（日本時間）。小寒（黄経285度）から順に、月・日・時・分。 */
const PUBLISHED: Readonly<Record<number, string>> = {
  2021: '1/5 12:23,1/20 5:40,2/3 23:59,2/18 19:44,3/5 17:54,3/20 18:37,4/4 22:35,4/20 5:33,5/5 15:47,5/21 4:37,6/5 19:52,6/21 12:32,'
    + '7/7 6:05,7/22 23:26,8/7 15:54,8/23 6:35,9/7 18:53,9/23 4:21,10/8 10:39,10/23 13:51,11/7 13:59,11/22 11:34,12/7 6:57,12/22 0:59',
  2024: '1/6 5:49,1/20 23:07,2/4 17:27,2/19 13:13,3/5 11:23,3/20 12:06,4/4 16:02,4/19 23:00,5/5 9:10,5/20 22:00,6/5 13:10,6/21 5:51,'
    + '7/6 23:20,7/22 16:44,8/7 9:09,8/22 23:55,9/7 12:11,9/22 21:44,10/8 4:00,10/23 7:15,11/7 7:20,11/22 4:56,12/7 0:17,12/21 18:21',
  2026: '1/5 17:23,1/20 10:45,2/4 5:02,2/19 0:52,3/5 22:59,3/20 23:46,4/5 3:40,4/20 10:39,5/5 20:49,5/21 9:37,6/6 0:48,6/21 17:25,'
    + '7/7 10:57,7/23 4:13,8/7 20:43,8/23 11:19,9/7 23:41,9/23 9:05,10/8 15:29,10/23 18:38,11/7 18:52,11/22 16:23,12/7 11:53,12/22 5:50',
};

test('太陽の位置が、国立天文台の節気の時刻と2分以内で合い、日付はすべて一致する', () => {
  let worst = 0;
  for (const [year, list] of Object.entries(PUBLISHED)) {
    list.split(',').forEach((text, i) => {
      const [month, day, hour, minute] = text.split(/\D/).map(Number) as [number, number, number, number];
      const date = civilDate(Number(year), month, day);
      const difference = ((solarLongitude(date, hour + minute / 60) - (285 + i * 15) + 540) % 360) - 180;
      worst = Math.max(worst, Math.abs(difference) / 360 * 365.25 * 1440); // 度を分に直す
      assert.notEqual(seasonOf(date).term, seasonOf(addDays(date, -1)).term, `${year} ${text}`);
    });
  }
  assert.ok(worst < 2, `${worst.toFixed(2)}分`);
});

test('生まれた日の季節', () => {
  assert.deepEqual(seasonOf(civilDate(1990, 5, 18)), { term: '立夏 (りっか)', phase: '竹笋生 (たけのこしょうず)' });
  assert.deepEqual(seasonOf(civilDate(2021, 2, 2)), { term: '大寒 (だいかん)', phase: '鶏始乳 (にわとりはじめてとやにつく)' });
  assert.deepEqual(seasonOf(civilDate(2021, 2, 3)), { term: '立春 (りっしゅん)', phase: '東風解凍 (はるかぜこおりをとく)' });
  assert.equal(seasonOf(civilDate(2026, 7, 2)).phase, '半夏生 (はんげしょうず)');
});

test('1年で72の候を1つずつ順に巡る', () => {
  const phases: string[] = [];
  for (let date = civilDate(1955, 2, 4); date.year < 1956 || date.month < 2; date = addDays(date, 1)) {
    const { phase } = seasonOf(date);
    if (phases.at(-1) !== phase) phases.push(phase);
  }
  assert.equal(phases.length, 72);
  assert.equal(new Set(phases).size, 72);
});

test('昔の立春。国立天文台の解説にある、節分が2月3日でなかった年', () => {
  const firstDay = (year: number) => [2, 3, 4, 5].find((day) => seasonOf(civilDate(year, 2, day)).term.startsWith('立春'));
  assert.equal(firstDay(1897), 3); // 節分は2月2日
  assert.equal(firstDay(1984), 5); // 節分は2月4日
});
