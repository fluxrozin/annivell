import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { ACCENTS } from '../domain/accent.ts';
import { BACKGROUNDS, TEXT_SHADE } from '../domain/photo/background.ts';
import { TAB_COLORS, themeOf } from './palette.ts';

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
    const pairs = [[t.accent, t.card], [t.accent, t.background], [t.accentText, t.accent], [t.text, t.avatar], [t.placeholder, t.card]] as const;
    for (const [text, behind] of pairs) assert.ok(contrast(text, behind) >= 4.5, `${accent} ${scheme}: ${text} / ${behind}`);
  }
});

test('選択中のタブは、ガラス越しの背景が灰色に寄っても小さい文字が読める', () => {
  // ガラスの合成は iOS が行う。ここでは背景の許容範囲を確認し、実際の色は撮影して確かめる。
  for (const accent of ACCENTS) {
    const { light, dark } = TAB_COLORS[accent];
    assert.ok(contrast(light, '#aaaaaa') >= 4.5, accent);
    assert.ok(contrast(dark, '#5a5a5a') >= 4.5, accent);
  }
});

test('写真のない記念日の、どの色でも白い文字が読める', () => {
  const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  for (const [name, { top, bottom }] of Object.entries(BACKGROUNDS)) {
    // 文字は、画面でもウィジェットでも、上の色から下の色へ4割以上変わったところから下に載る。
    for (const at of [0.4, 0.7, 1]) {
      const behind = channels(top).map((from, i) => Math.round((from + (channels(bottom)[i]! - from) * at) * (1 - TEXT_SHADE)));
      const color = `#${behind.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      assert.ok(contrast('#ffffff', color) >= 4.5, `${name} ${at}: ${contrast('#ffffff', color)}`);
    }
  }
});

test('ウィジェットの背景も、同じ濃さで暗くする', () => {
  const swift = readFileSync(new URL('../../targets/widget/CounterWidget.swift', import.meta.url), 'utf8');
  assert.ok(swift.includes(`.black.opacity(${TEXT_SHADE}), location: 0.4`));
});
