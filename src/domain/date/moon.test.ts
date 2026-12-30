import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, civilDate, moonOf } from './index.ts';

/** 国立天文台「暦要項」の朔弦望（日本時間）。0が朔、1が上弦、2が望、3が下弦。 */
const PUBLISHED: Readonly<Record<number, string>> = {
  2021: '3 1/6 18:37,0 1/13 14:00,1 1/21 6:02,2 1/29 4:16,3 2/5 2:37,0 2/12 4:06,1 2/20 3:47,2 2/27 17:17,'
    + '3 3/6 10:30,0 3/13 19:21,1 3/21 23:40,2 3/29 3:48,3 4/4 19:02,0 4/12 11:31,1 4/20 15:59,2 4/27 12:32,'
    + '3 5/4 4:50,0 5/12 4:00,1 5/20 4:13,2 5/26 20:14,3 6/2 16:24,0 6/10 19:53,1 6/18 12:54,2 6/25 3:40,'
    + '3 7/2 6:11,0 7/10 10:17,1 7/17 19:11,2 7/24 11:37,3 7/31 22:16,0 8/8 22:50,1 8/16 0:20,2 8/22 21:02,'
    + '3 8/30 16:13,0 9/7 9:52,1 9/14 5:39,2 9/21 8:55,3 9/29 10:57,0 10/6 20:05,1 10/13 12:25,2 10/20 23:57,'
    + '3 10/29 5:05,0 11/5 6:15,1 11/11 21:46,2 11/19 17:57,3 11/27 21:28,0 12/4 16:43,1 12/11 10:36,2 12/19 13:36,'
    + '3 12/27 11:24',
  2026: '2 1/3 19:03,3 1/11 0:48,0 1/19 4:52,1 1/26 13:47,2 2/2 7:09,3 2/9 21:43,0 2/17 21:01,1 2/24 21:28,'
    + '2 3/3 20:38,3 3/11 18:39,0 3/19 10:23,1 3/26 4:18,2 4/2 11:12,3 4/10 13:52,0 4/17 20:52,1 4/24 11:32,'
    + '2 5/2 2:23,3 5/10 6:10,0 5/17 5:01,1 5/23 20:11,2 5/31 17:45,3 6/8 19:01,0 6/15 11:54,1 6/22 6:55,'
    + '2 6/30 8:57,3 7/8 4:29,0 7/14 18:44,1 7/21 20:06,2 7/29 23:36,3 8/6 11:21,0 8/13 2:37,1 8/20 11:46,'
    + '2 8/28 13:19,3 9/4 16:51,0 9/11 12:27,1 9/19 5:44,2 9/27 1:49,3 10/3 22:25,0 10/11 0:50,1 10/19 1:13,'
    + '2 10/26 13:12,3 11/2 5:28,0 11/9 16:02,1 11/17 20:48,2 11/24 23:54,3 12/1 15:09,0 12/9 9:52,1 12/17 14:43,'
    + '2 12/24 10:28,3 12/31 3:59',
};
const EVENTS = ['newMoon', 'firstQuarter', 'fullMoon', 'lastQuarter'] as const;
const BETWEEN = ['waxingCrescent', 'waxingGibbous', 'waningGibbous', 'waningCrescent'] as const;

test('朔弦望の日が国立天文台の公表値とすべて一致し、その間は満ち欠けの途中になる', () => {
  for (const [year, list] of Object.entries(PUBLISHED)) {
    const events = new Map(list.split(',').map((text) => {
      const [kind, month, day] = text.split(/\D/).map(Number) as [number, number, number];
      return [`${month}/${day}`, kind] as const;
    }));
    let last: number | undefined;
    for (let date = civilDate(Number(year), 1, 1); date.year === Number(year); date = addDays(date, 1)) {
      const kind = events.get(`${date.month}/${date.day}`);
      if (kind !== undefined) last = kind;
      if (last === undefined) continue;
      assert.equal(moonOf(date).phase, kind === undefined ? BETWEEN[last] : EVENTS[kind], `${year}/${date.month}/${date.day}`);
    }
  }
});

test('正午の月齢が国立天文台の公表値と一致する', () => {
  const ages = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => moonOf(civilDate(2026, 1, from + i)).age.toFixed(1));
  assert.deepEqual(ages(1, 18), Array.from({ length: 18 }, (_, i) => `${12 + i}.1`));
  assert.deepEqual(ages(19, 31), Array.from({ length: 13 }, (_, i) => `${i}.3`));
});
