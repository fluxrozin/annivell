import assert from 'node:assert/strict';
import { test } from 'node:test';

import { textScale } from './textScale.ts';

test('余白とアイコンは文字に合わせて広がり、上限で止まる。小さい文字でも標準より詰めない', () => {
  const sizes = (fontScale: number) => [textScale(440, fontScale).space(10), textScale(440, fontScale).avatar(44)];
  assert.deepEqual(sizes(0.82), [10, 44]);
  assert.deepEqual(sizes(1), [10, 44]);
  assert.deepEqual(sizes(1.35), [14, 59]);
  assert.deepEqual(sizes(3.12), [20, 66]);
});

test('一覧を縦に積むのは、横に並べる幅がないときだけ', () => {
  assert.equal(textScale(440, 1.35).stacked, false);
  assert.equal(textScale(375, 1.35).stacked, false);
  assert.equal(textScale(440, 1.79).stacked, true);
  assert.equal(textScale(375, 3.12).stacked, true);
});
