/**
 * 写真のどこを、どの大きさと向きで見せるか。枠の形によらないので、全画面・正方形・一覧で同じ値を使える。
 * 'worklet' の付いた関数は、指の動きに遅れず追従するため、画面側のスレッドでも動かす。呼ばれる関数を先に書く。
 */
export type PhotoFraming = Readonly<{
  /** 写真の幅 ÷ 高さ */
  aspect: number;
  /** 枠の中央に来る、写真の中の位置（左上が0、右下が1） */
  x: number;
  y: number;
  /** 枠をちょうど覆う大きさに対する倍率 */
  zoom: number;
  /** 時計回りの角度 */
  rotation: number;
}>;

export type Size = Readonly<{ width: number; height: number }>;
/** 枠の中央からの位置 */
export type Point = Readonly<{ x: number; y: number }>;

export const MAX_ZOOM = 5;
/** 傾きを調整できる範囲（度）。これより大きくは、90度の回転と組み合わせる。 */
export const MAX_TILT = 45;
/** 傾きを0にそろえる範囲（度） */
const SNAP_DEGREES = 0.5;

export const initialFraming = (aspect: number): PhotoFraming => ({ aspect, x: 0.5, y: 0.5, zoom: 1, rotation: 0 });

function between(value: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

function rotate({ x, y }: Point, degrees: number): Point {
  'worklet';
  const angle = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

/** 傾けた写真の向きで測った、枠の幅と高さ。 */
function rotatedFrame({ width, height }: Size, degrees: number): Size {
  'worklet';
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  return { width: width * cos + height * sin, height: width * sin + height * cos };
}

/** 写真（幅 aspect、高さ1）が、枠をちょうど覆う拡大率。 */
function coverScale(aspect: number, frame: Size, rotation: number): number {
  'worklet';
  const needed = rotatedFrame(frame, rotation);
  return Math.max(needed.width / aspect, needed.height);
}

/** 枠の中に、写真のない隙間ができないようにする。 */
function clamp(framing: PhotoFraming, frame: Size): PhotoFraming {
  'worklet';
  const { aspect } = framing;
  const rotation = framing.rotation - 360 * Math.round(framing.rotation / 360);
  const zoom = between(framing.zoom, 1, MAX_ZOOM);
  const scale = coverScale(aspect, frame, rotation) * zoom;
  const needed = rotatedFrame(frame, rotation);
  const [marginX, marginY] = [Math.min(0.5, needed.width / 2 / scale / aspect), Math.min(0.5, needed.height / 2 / scale)];
  return { aspect, rotation, zoom, x: between(framing.x, marginX, 1 - marginX), y: between(framing.y, marginY, 1 - marginY) };
}

export type Gesture = Readonly<{
  /** 指（2本なら中間）の、動く前と後の位置 */
  from: Point;
  to: Point;
  scale: number;
}>;

/** 指の下にある写真の位置を保ったまま、移動・拡大する。 */
export function applyGesture(framing: PhotoFraming, frame: Size, { from, to, scale: ratio }: Gesture): PhotoFraming {
  'worklet';
  const { aspect, rotation } = framing;
  const cover = coverScale(aspect, frame, rotation);
  const zoom = between(framing.zoom * ratio, 1, MAX_ZOOM);
  const before = rotate(from, -rotation);
  const after = rotate(to, -rotation);
  return clamp({
    aspect, rotation, zoom,
    x: framing.x + (before.x / framing.zoom - after.x / zoom) / cover / aspect,
    y: framing.y + (before.y / framing.zoom - after.y / zoom) / cover,
  }, frame);
}

export const MOVES = ['left', 'right', 'up', 'down'] as const;
/** 写真を動かす向き */
export type Move = (typeof MOVES)[number];
/** 1回の操作で動かす、枠の大きさに対する割合と、拡大する倍率 */
const MOVE_STEP = 0.1;
const ZOOM_STEP = 1.1;

/** 指の代わりに、写真を決まった分だけ動かす。 */
export function stepMove(framing: PhotoFraming, frame: Size, move: Move): PhotoFraming {
  'worklet';
  const x = move === 'left' ? -1 : move === 'right' ? 1 : 0;
  const y = move === 'up' ? -1 : move === 'down' ? 1 : 0;
  const to = { x: x * frame.width * MOVE_STEP, y: y * frame.height * MOVE_STEP };
  return applyGesture(framing, frame, { from: { x: 0, y: 0 }, to, scale: 1 });
}

/** 枠の中央を軸に、決まった分だけ拡大、縮小する。 */
export function stepZoom(framing: PhotoFraming, frame: Size, larger: boolean): PhotoFraming {
  'worklet';
  const center = { x: 0, y: 0 };
  return applyGesture(framing, frame, { from: center, to: center, scale: larger ? ZOOM_STEP : 1 / ZOOM_STEP });
}

/** 読み上げに使う、丸めた倍率と、枠の中央に見えている位置（%）。 */
export function roundPlace({ zoom, x, y }: PhotoFraming): Readonly<{ zoom: number; x: number; y: number }> {
  'worklet';
  return { zoom: Math.round(zoom * 10) / 10, x: Math.round(x * 100), y: Math.round(y * 100) };
}

/** 向きを、90度ごとの回転と、そこからの傾きに分ける。 */
export function splitRotation(rotation: number): Readonly<{ quarter: number; tilt: number }> {
  const quarter = Math.round(rotation / 90) * 90;
  return { quarter, tilt: rotation - quarter };
}

/** 枠の中央に見えている位置を軸に、向きを変える。 */
export function withRotation(framing: PhotoFraming, frame: Size, rotation: number): PhotoFraming {
  'worklet';
  return clamp({ ...framing, rotation }, frame);
}

/** 傾きを範囲に収め、0.1度単位にする。0に近ければ0にそろえる。 */
export function roundTilt(degrees: number): number {
  'worklet';
  if (Math.abs(degrees) <= SNAP_DEGREES) return 0;
  return Math.round(between(degrees, -MAX_TILT, MAX_TILT) * 10) / 10;
}

export type Placement = Size & Readonly<{ translateX: number; translateY: number; rotation: number }>;

/** 枠の中央に置いた写真を、どの大きさにして、どれだけずらし、何度回すか。 */
export function placePhoto(framing: PhotoFraming, frame: Size): Placement {
  'worklet';
  const { aspect, x, y, zoom, rotation } = clamp(framing, frame);
  const scale = coverScale(aspect, frame, rotation) * zoom;
  const offset = rotate({ x: (0.5 - x) * aspect * scale, y: (0.5 - y) * scale }, rotation);
  return { width: aspect * scale, height: scale, translateX: offset.x, translateY: offset.y, rotation };
}

/** 保存した文字列を読む。空や壊れた値は null（写真の中央を、枠いっぱいに見せる）。 */
export function parseFraming(text: unknown): PhotoFraming | null {
  try {
    const { aspect, x, y, zoom, rotation } = JSON.parse(String(text)) as Record<keyof PhotoFraming, unknown>;
    const values = [aspect, x, y, zoom, rotation];
    if (!values.every((v) => typeof v === 'number' && Number.isFinite(v)) || Number(aspect) <= 0) return null;
    return { aspect, x, y, zoom, rotation } as PhotoFraming;
  } catch {
    return null;
  }
}
