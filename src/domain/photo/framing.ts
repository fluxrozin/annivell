/**
 * 写真のどこを、どの大きさと向きで見せるか。枠の形によらないので、全画面・正方形・一覧で同じ値を使える。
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
/** 指を離したとき、縦横のまっすぐな向きにそろえる範囲（度） */
const SNAP_DEGREES = 4;

export const initialFraming = (aspect: number): PhotoFraming => ({ aspect, x: 0.5, y: 0.5, zoom: 1, rotation: 0 });

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function rotate({ x, y }: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

/** 傾けた写真の向きで測った、枠の幅と高さ。 */
function rotatedFrame({ width, height }: Size, degrees: number): Size {
  const angle = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  return { width: width * cos + height * sin, height: width * sin + height * cos };
}

/** 写真（幅 aspect、高さ1）が、枠をちょうど覆う拡大率。 */
function coverScale(aspect: number, frame: Size, rotation: number): number {
  const needed = rotatedFrame(frame, rotation);
  return Math.max(needed.width / aspect, needed.height);
}

/** 枠の中に、写真のない隙間ができないようにする。 */
function clamp(framing: PhotoFraming, frame: Size): PhotoFraming {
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
  rotation: number;
}>;

/** 指の下にある写真の位置を保ったまま、移動・拡大・回転する。 */
export function applyGesture(framing: PhotoFraming, frame: Size, { from, to, scale: ratio, rotation: turn }: Gesture): PhotoFraming {
  const { aspect } = framing;
  const scale = coverScale(aspect, frame, framing.rotation) * framing.zoom;
  const rotation = framing.rotation + turn;
  const cover = coverScale(aspect, frame, rotation);
  const zoom = between((scale * ratio) / cover, 1, MAX_ZOOM);
  const before = rotate(from, -framing.rotation);
  const after = rotate(to, -rotation);
  return clamp({
    aspect, rotation, zoom,
    x: framing.x + (before.x / scale - after.x / (cover * zoom)) / aspect,
    y: framing.y + before.y / scale - after.y / (cover * zoom),
  }, frame);
}

/** 2点の動きから、移動・拡大・回転を求める。1点なら移動だけ。指の数が変わった瞬間は undefined。 */
export function gestureBetween(before: readonly Point[], after: readonly Point[]): Gesture | undefined {
  const [a1, a2] = before;
  const [b1, b2] = after;
  if (!a1 || !b1 || before.length !== after.length) return undefined;
  if (!a2 || !b2) return { from: a1, to: b1, scale: 1, rotation: 0 };
  const middle = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const angle = (p: Point, q: Point) => (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
  const distance = (p: Point, q: Point) => Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
  const turn = angle(b1, b2) - angle(a1, a2);
  return {
    from: middle(a1, a2), to: middle(b1, b2), scale: distance(b1, b2) / distance(a1, a2),
    rotation: turn - 360 * Math.round(turn / 360),
  };
}

export function snapRotation(framing: PhotoFraming, frame: Size): PhotoFraming {
  const straight = Math.round(framing.rotation / 90) * 90;
  return Math.abs(framing.rotation - straight) <= SNAP_DEGREES ? clamp({ ...framing, rotation: straight }, frame) : framing;
}

/** 時計回りに、次のまっすぐな向きへ回す。 */
export function turnRight(framing: PhotoFraming, frame: Size): PhotoFraming {
  return clamp({ ...framing, rotation: (Math.round(framing.rotation / 90) + 1) * 90 }, frame);
}

export type Placement = Size & Readonly<{ translateX: number; translateY: number; rotation: number }>;

/** 枠の中央に置いた写真を、どの大きさにして、どれだけずらし、何度回すか。 */
export function placePhoto(framing: PhotoFraming, frame: Size): Placement {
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
