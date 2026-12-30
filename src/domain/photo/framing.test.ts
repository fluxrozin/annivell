import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyGesture, gestureBetween, initialFraming, MAX_ZOOM, parseFraming, placePhoto, snapRotation, turnRight,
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

test('指の下の写真の位置が、移動・拡大・回転の後も指の下に残る', () => {
  const start = { ...initialFraming(1.5), zoom: 2, rotation: 10 };
  const from = { x: 60, y: -90 };
  const to = { x: 75, y: -70 };
  const moved = applyGesture(start, screen, { from, to, scale: 1.2, rotation: 7 });
  const [a, b] = [photoAt(start, screen, from), photoAt(moved, screen, to)];
  near(a.x, b.x);
  near(a.y, b.y);
  near(moved.rotation, 17);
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
      framing = applyGesture(framing, screen, { from: point(), to: point(), scale: random(0.5, 2), rotation: random(-60, 60) });
      if (i % 20 === 0) framing = turnRight(framing, screen);
      assert.ok(framing.zoom >= 1 && framing.zoom <= MAX_ZOOM && Math.abs(framing.rotation) <= 180);
      assertCovered(framing, screen);
      assertCovered(framing, square);
    }
  }
});

test('指の動きから、移動・拡大・回転を求める', () => {
  const p = (x: number, y: number) => ({ x, y });
  assert.deepEqual(gestureBetween([p(0, 0)], [p(5, 6)]), { from: p(0, 0), to: p(5, 6), scale: 1, rotation: 0 });
  assert.deepEqual(gestureBetween([p(-10, 0), p(10, 0)], [p(0, -20), p(0, 20)]), { from: p(0, 0), to: p(0, 0), scale: 2, rotation: 90 });
  near(gestureBetween([p(0, 0), p(-10, 1)], [p(0, 0), p(-10, -1)])?.rotation ?? NaN, 2 * (Math.atan(0.1) * 180) / Math.PI); // ±180度をまたぐ
  assert.equal(gestureBetween([p(0, 0)], [p(0, 0), p(1, 1)]), undefined);
});

test('まっすぐに近ければそろえ、ボタンでは次の直角へ回す', () => {
  const at = (rotation: number) => ({ ...initialFraming(1), rotation });
  assert.deepEqual([3, 5, 88, -177].map((r) => Math.abs(snapRotation(at(r), screen).rotation)), [0, 5, 90, 180]);
  assert.equal(turnRight(at(0), screen).rotation, 90);
  assert.equal(turnRight(at(20), screen).rotation, 90);
  assert.equal(Math.abs(turnRight(at(-90), screen).rotation), 0);
});

test('保存した位置を読む。空や壊れた値は null', () => {
  const framing = { ...initialFraming(1.5), zoom: 1.5, rotation: -12 };
  assert.deepEqual(parseFraming(JSON.stringify(framing)), framing);
  for (const text of ['', '{', 'null', '{"aspect":1}', JSON.stringify({ ...framing, aspect: 0 }), JSON.stringify({ ...framing, x: '1' })]) {
    assert.equal(parseFraming(text), null);
  }
});
