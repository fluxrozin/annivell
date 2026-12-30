import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BACKGROUND_NAMES, BACKGROUNDS, defaultBackground, parseBackground, randomBackground } from './background.ts';

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const value = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('白い文字を載せる下の色は、決めた濃さを下回らない', () => {
  for (const { bottom } of Object.values(BACKGROUNDS)) {
    const contrast = 1.05 / (luminance(bottom) + 0.05);
    assert.ok(contrast >= 2.6, `${bottom} = ${contrast}`);
  }
});

test('同じ記念日はいつも同じ色で、全体ではどの色も使われる', () => {
  assert.equal(defaultBackground('0f3a'), defaultBackground('0f3a'));
  const ids = Array.from({ length: 500 }, (_, i) => (i * 2654435761 % 4294967296).toString(16).padStart(8, '0'));
  assert.equal(new Set(ids.map(defaultBackground)).size, BACKGROUND_NAMES.length);
});

test('最初の色はどれかを無作為に選び、保存した名前だけを読む', () => {
  assert.deepEqual([randomBackground(() => 0), randomBackground(() => 0.999999)], [BACKGROUND_NAMES[0], BACKGROUND_NAMES.at(-1)]);
  assert.deepEqual(['mint', '', 'unknown', null].map(parseBackground), ['mint', null, null, null]);
});
