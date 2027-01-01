import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allSelected, countOutOfSight, toggled, toggledAll } from './selection.ts';

test('押すたびに選択が切り替わり、元の集まりは変えない', () => {
  const before = new Set(['a']);
  assert.deepEqual([...toggled(before, 'b')], ['a', 'b']);
  assert.deepEqual([...toggled(before, 'a')], []);
  assert.deepEqual([...before], ['a']);
});

test('すべて選択は見えているものだけを足し、すべて解除は隠れているものも外す', () => {
  const chosen = new Set(['hidden', 'a']);
  assert.equal(allSelected(chosen, ['a', 'b']), false);
  const all = toggledAll(chosen, ['a', 'b']);
  assert.deepEqual([...all], ['hidden', 'a', 'b']);
  assert.equal(allSelected(all, ['a', 'b']), true);
  assert.deepEqual([...toggledAll(all, ['a', 'b'])], []);
  assert.equal(allSelected(new Set(), []), false);
});

test('選んだうち、検索などで隠れている数を数える', () => {
  assert.equal(countOutOfSight(new Set(['a', 'b', 'c']), ['b', 'd']), 2);
  assert.equal(countOutOfSight(new Set(['a']), ['a']), 0);
  assert.equal(countOutOfSight(new Set(), []), 0);
});
