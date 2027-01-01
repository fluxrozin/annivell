import assert from 'node:assert/strict';
import { test } from 'node:test';

import { forEachMark, MARK_KINDS, marksOf, NOBODY_MARKED, UNLUCKY_MARKS, unluckyKindOf } from './index.ts';

test('印の名前は、作成済みのバックアップの項目名と一致する', () => {
  assert.deepEqual(Object.keys(NOBODY_MARKED), ['favorite', 'hidden', 'muted', 'growth', 'unluckyMen', 'unluckyWomen', 'self']);
});

test('足す人の印だけを選び、「自分」は含めない', () => {
  const people = { self: 'a', favorite: ['a', 'x'], hidden: ['x', 'b'], muted: ['a'], growth: [], unluckyMen: ['b'], unluckyWomen: ['x'] };
  assert.deepEqual(marksOf(people, ['a', 'b']), { favorite: ['a'], hidden: ['b'], muted: ['a'], growth: [], unluckyMen: ['b'], unluckyWomen: [] });
});

test('厄年を男女どちらの年齢で数えるかを、印から読む', () => {
  const marks = forEachMark((kind) => new Set(kind === UNLUCKY_MARKS.women ? ['a'] : kind === UNLUCKY_MARKS.men ? ['b'] : ['c']));
  assert.deepEqual(['a', 'b', 'c'].map((id) => unluckyKindOf(marks, id)), ['women', 'men', undefined]);
  assert.equal(Object.values(UNLUCKY_MARKS).every((kind) => MARK_KINDS.includes(kind)), true);
});
