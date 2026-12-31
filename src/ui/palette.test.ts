import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ACCENTS, mixColors, themeOf } from './palette.ts';

/** WCAG の明るさの比 */
function contrast(a: string, b: string): number {
  const luminance = (color: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

test('どのテーマカラーでも、明るい画面と暗い画面の文字が読める', () => {
  for (const accent of ACCENTS) for (const scheme of ['light', 'dark'] as const) {
    const t = themeOf(accent, scheme);
    const pairs = [[t.accent, t.card], [t.accent, t.background], [t.accentText, t.accent], [t.text, t.avatar]] as const;
    for (const [text, behind] of pairs) assert.ok(contrast(text, behind) >= 4.5, `${accent} ${scheme}: ${text} / ${behind}`);
  }
});

test('2色を混ぜた色は、端で元の色になる', () => {
  assert.deepEqual([0, 0.5, 1].map((ratio) => mixColors('#ffffff', '#1f0058', ratio)), ['#ffffff', '#8f80ac', '#1f0058']);
});
