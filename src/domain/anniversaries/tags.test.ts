import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addTags, matchingTags, normalizeTags, parseTags, tagsOf, takeTags } from './index.ts';

test('タグ：空白・空・重複を除いて名前順にする', () => {
  assert.deepEqual(normalizeTags([' b ', 'a', '', 'Ｂ', 'A']), ['a', 'b']);
  assert.deepEqual(tagsOf([{ tags: ['旅行'] }, { tags: [] }, { tags: ['旅行', '10'] }, { tags: ['2'] }]), ['2', '10', '旅行']);
});

test('タグ：読点やカンマで区切って足せ、使っているタグの表記に合わせる', () => {
  assert.deepEqual(parseTags('live、 cafe，new', ['Live', 'Cafe']), ['Cafe', 'Live', 'new']);
  assert.deepEqual(parseTags(' 、', []), []);
});

test('入力中のタグ：カンマまで入力すると取り出し、続きを残す', () => {
  assert.deepEqual(takeTags('旅', []), { taken: [], rest: '旅' });
  assert.deepEqual(takeTags('おでかけ,', []), { taken: ['おでかけ'], rest: '' });
  assert.deepEqual(takeTags('LIVE, ca', ['Live']), { taken: ['Live'], rest: 'ca' });
  assert.deepEqual(takeTags('旅行、', []), { taken: ['旅行'], rest: '' });
  assert.deepEqual(takeTags(',', []), { taken: [], rest: '' });
});

test('入力中のタグ：変換前かもしれないひらがなは、「、」では取り出さない', () => {
  assert.deepEqual(takeTags('りょこう、', []), { taken: [], rest: 'りょこう、' });
  assert.deepEqual(takeTags('旅行、かぞく、', []), { taken: ['旅行'], rest: 'かぞく、' });
});

test('編集中のタグ：足した順に並べ、付けたものを候補から外す', () => {
  assert.deepEqual(addTags(['b'], ['a', 'B']), ['b', 'a']);
  assert.deepEqual(matchingTags(['カフェ', '家族', '旅行'], ['旅行'], ''), ['カフェ', '家族']);
  assert.deepEqual(matchingTags(['カフェ', '家族', '旅行'], [], 'かふ'), ['カフェ']);
});
