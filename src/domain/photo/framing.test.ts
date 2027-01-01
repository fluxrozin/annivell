import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyGesture, initialFraming, MAX_ZOOM, parseFraming, placePhoto, roundTilt, roundPlace, splitRotation, stepMove, stepZoom, withRotation,
  type PhotoFraming, type Point, type Size,
} from './framing.ts';

const screen = { width: 400, height: 800 };
const square = { width: 400, height: 400 };
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);

/** 枠の中の位置に見えている、写真の中の位置（0〜1）。表示の計算を逆にたどる。 */
function photoAt(framing: PhotoFraming, frame: Size, point: Point): Point {
  const { width, height, translateX, translateY, rotation } = placePhoto(framing, frame);
  const angle = (-rotation * Math.PI) / 180;
  const [dx, dy] = [point.x - translateX, point.y - translateY];
  return {
    x: (dx * Math.cos(angle) - dy * Math.sin(angle)) / width + 0.5,
    y: (dx * Math.sin(angle) + dy * Math.cos(angle)) / height + 0.5,
  };
}

function assertCovered(framing: PhotoFraming, frame: Size) {
  for (const x of [-frame.width / 2, frame.width / 2]) {
    for (const y of [-frame.height / 2, frame.height / 2]) {
      const at = photoAt(framing, frame, { x, y });
      for (const v of [at.x, at.y]) assert.ok(v > -1e-6 && v < 1 + 1e-6, JSON.stringify({ framing, frame, at }));
    }
  }
}

test('最初は写真の中央を、枠をちょうど覆う大きさで見せる', () => {
  assert.deepEqual(placePhoto(initialFraming(1.5), screen), { width: 1200, height: 800, translateX: 0, translateY: 0, rotation: 0 });
  assert.deepEqual(placePhoto(initialFraming(0.25), square), { width: 400, height: 1600, translateX: 0, translateY: 0, rotation: 0 });
});

test('指の下の写真の位置が、移動・拡大の後も指の下に残る', () => {
  const start = { ...initialFraming(1.5), zoom: 2, rotation: 10 };
  const from = { x: 60, y: -90 };
  const to = { x: 75, y: -70 };
  const moved = applyGesture(start, screen, { from, to, scale: 1.2 });
  const [a, b] = [photoAt(start, screen, from), photoAt(moved, screen, to)];
  near(a.x, b.x);
  near(a.y, b.y);
  near(moved.rotation, 10);
});

test('どう動かしても隙間ができず、拡大は範囲に収まる。形の違う枠でも同じ', () => {
  let seed = 7;
  const random = (min: number, max: number) => {
    seed = (seed * 16807) % 2147483647;
    return min + (seed / 2147483647) * (max - min);
  };
  for (const aspect of [0.4, 0.75, 1, 1.5, 3]) {
    let framing = initialFraming(aspect);
    for (let i = 0; i < 300; i += 1) {
      const point = () => ({ x: random(-200, 200), y: random(-400, 400) });
      framing = applyGesture(framing, screen, { from: point(), to: point(), scale: random(0.5, 2) });
      framing = withRotation(framing, screen, framing.rotation + random(-60, 60));
      assert.ok(framing.zoom >= 1 && framing.zoom <= MAX_ZOOM && Math.abs(framing.rotation) <= 180);
      assertCovered(framing, screen);
      assertCovered(framing, square);
    }
  }
});

test('枠の中央を軸に傾け、元の向きに戻せば元の見え方に戻る', () => {
  const start = { ...initialFraming(1.5), x: 0.45, zoom: 3 };
  const tilted = withRotation(start, screen, 12.3);
  const [a, b] = [photoAt(start, screen, { x: 0, y: 0 }), photoAt(tilted, screen, { x: 0, y: 0 })];
  near(a.x, b.x);
  near(a.y, b.y);
  assert.deepEqual(withRotation(tilted, screen, 0), start);
  near(withRotation(start, screen, 270).rotation, -90);
});

test('向きを、90度ごとの回転と傾きに分ける', () => {
  for (const [rotation, quarter, tilt] of [[0, 0, 0], [3, 0, 3], [88, 90, -2], [-100, -90, -10], [178, 180, -2]] as const) {
    const split = splitRotation(rotation);
    near(split.quarter, quarter);
    near(split.tilt, tilt);
  }
});

test('傾きは0.1度単位で、前後45度まで。0の近くだけそろえる', () => {
  assert.deepEqual([0.4, -0.5, 0.6, 1.04, -3.26, 60, -60].map(roundTilt), [0, 0, 0.6, 1, -3.3, 45, -45]);
});

test('保存した位置を読む。空や壊れた値は null', () => {
  const framing = { ...initialFraming(1.5), zoom: 1.5, rotation: -12 };
  assert.deepEqual(parseFraming(JSON.stringify(framing)), framing);
  for (const text of ['', '{', 'null', '{"aspect":1}', JSON.stringify({ ...framing, aspect: 0 }), JSON.stringify({ ...framing, x: '1' })]) {
    assert.equal(parseFraming(text), null);
  }
});

test('指を使わない操作は、写真を言葉どおりの向きへ動かし、端と倍率の範囲で止まる', () => {
  const start = stepZoom(stepZoom(initialFraming(1), screen, true), screen, true);
  near(start.zoom, 1.21);
  // 傾けていても、画面の上での向きに動く。
  for (const framing of [start, withRotation({ ...start, zoom: 3 }, screen, 30)]) {
    const before = placePhoto(framing, screen);
    const right = placePhoto(stepMove(framing, screen, 'right'), screen);
    near(right.translateX - before.translateX, 40);
    near(right.translateY, before.translateY);
  }
  const up = placePhoto(stepMove({ ...start, zoom: 3 }, screen, 'up'), screen);
  near(up.translateY, -80);
  let framing = start;
  for (let i = 0; i < 50; i++) framing = stepMove(framing, screen, 'left');
  assert.deepEqual(stepMove(framing, screen, 'left'), framing, '端では動かない');
  for (let i = 0; i < 50; i++) framing = stepZoom(framing, screen, true);
  near(framing.zoom, MAX_ZOOM);
  for (let i = 0; i < 50; i++) framing = stepZoom(framing, screen, false);
  near(framing.zoom, 1);
  assert.deepEqual(roundPlace({ ...start, x: 0.333 }), { zoom: 1.2, x: 33, y: 50 });
});
