import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dismissCount } from './dismissCount.ts';

const [list, calendar] = [{ name: 'index' }, { name: 'calendar', params: {} }];
const person = (id: string) => ({ name: 'person/[id]', params: { id } });
const event = (id: string, screen = '[id]') => ({ name: `anniversary/${screen}`, params: { id } });

/** 戻った後に見える画面の番号 */
const landing = (...routes: Parameters<typeof dismissCount>[0]) => routes.length - 1 - dismissCount(routes, 'anniversary', 'x');

test('記念日を消したら、その記念日を開く前の画面に戻る', () => {
  assert.equal(landing(list, calendar, event('x'), event('x', 'edit')), 1);
  assert.equal(landing(list, person('a'), event('x'), event('x', 'details'), event('x', 'edit')), 1);
  assert.equal(landing(list, person('a'), event('y'), person('b'), event('x'), event('x', 'edit')), 3);
  // 同じ記念日を2度開いていたら、どちらも残さない。
  assert.equal(landing(list, person('a'), event('x'), person('b'), event('x'), event('x', 'edit')), 1);
  // 同じ ID の人物とは取り違えない。
  assert.equal(landing(list, person('x'), event('x'), event('x', 'edit')), 1);
});

test('人物を消したら、その人を開く前の画面に戻る', () => {
  const edit = { name: 'person/edit', params: { id: 'x' } };
  const landing = (...routes: Parameters<typeof dismissCount>[0]) => routes.length - 1 - dismissCount(routes, 'person', 'x');
  assert.equal(landing(list, person('x'), edit), 0);
  // 記念日を経て同じ人を開き直していたら、どちらも残さない。
  assert.equal(landing(list, calendar, person('x'), event('a'), person('x'), edit), 1);
  assert.equal(landing(list, event('x'), person('x'), edit), 1);
});
