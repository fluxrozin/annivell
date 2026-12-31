import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listsWithAnyOf, toLists } from './lists.ts';

test('リストは名前順に並べ、同じ名前は1つにまとめ、名前のないものは除く', () => {
  const lists = toLists([
    { name: 'リスト10', members: ['a'] }, { name: 'リスト2', members: ['b'] }, { name: ' リスト10 ', members: ['a', 'c'] },
    { name: null, members: ['a'] }, { name: ' ', members: ['a'] },
  ]);
  assert.deepEqual(lists, [{ name: 'リスト2', members: new Set(['b']) }, { name: 'リスト10', members: new Set(['a', 'c']) }]);
});

test('一覧に出せる人がいるリストだけを残す', () => {
  const lists = toLists([{ name: '家族', members: ['a', 'x'] }, { name: '仕事', members: ['x'] }, { name: '空', members: [] }]);
  assert.deepEqual(listsWithAnyOf(lists, [{ id: 'a' }, { id: 'b' }]).map((l) => l.name), ['家族']);
  assert.deepEqual(listsWithAnyOf(lists, []), []);
});
