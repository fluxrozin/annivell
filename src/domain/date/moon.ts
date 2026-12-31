import type { CivilDate } from './civilDate.ts';
import { millennia, nutation, solarLongitude } from './season.ts';

export type MoonPhase =
  | 'newMoon' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous' | 'fullMoon' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent';

/** 黄経の差が0度、90度、180度、270度になる日と、その次までの間の呼び名。 */
const PHASES: readonly (readonly [MoonPhase, MoonPhase])[] = [
  ['newMoon', 'waxingCrescent'], ['firstQuarter', 'waxingGibbous'], ['fullMoon', 'waningGibbous'], ['lastQuarter', 'waningCrescent'],
];

/**
 * 月の黄経の級数（Meeus『Astronomical Algorithms』47章の主な項）。
 * 太陽との離角、太陽の近点角、月の近点角、昇交点からの角度の係数と、振幅（100万分の1度）。
 */
const LONGITUDE_TERMS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720], [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
];

const RADIAN = Math.PI / 180;
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

/** 月が太陽から東へ離れた角度（度、0以上360未満）。0が新月、180が満月。 */
function elongation(date: CivilDate, hours: number): number {
  const t = millennia(date, hours);
  const c = t * 10; // 100年単位
  const mean = 218.3164477 + 481267.88123421 * c - 0.0015786 * c * c;
  const d = 297.8501921 + 445267.1114034 * c - 0.0018819 * c * c;
  const sun = 357.5291092 + 35999.0502909 * c;
  const moon = 134.9633964 + 477198.8675055 * c + 0.0087414 * c * c;
  const node = 93.272095 + 483202.0175233 * c - 0.0036539 * c * c;
  // 太陽の近点角を含む項は、地球の軌道の離心率の変化に合わせて小さくする。
  const eccentricity = 1 - 0.002516 * c;
  const periodic = LONGITUDE_TERMS.reduce((sum, [kd, ks, km, kn, amplitude]) =>
    sum + (ks === 0 ? 1 : eccentricity) * amplitude * Math.sin((kd * d + ks * sun + km * moon + kn * node) * RADIAN), 0) / 1e6;
  return wrap(mean + periodic + nutation(t) - solarLongitude(date, hours));
}

/** 新月から次の新月までの平均の日数 */
export const LUNAR_MONTH = 29.530589;
/** 1時間に開く角度の平均 */
const DEGREES_PER_HOUR = 360 / (LUNAR_MONTH * 24);

/** 直前の新月から正午までの日数 */
function ageAtNoon(date: CivilDate): number {
  let hours = 12 - elongation(date, 12) / DEGREES_PER_HOUR;
  // 月の速さは一定でないため、見積もった時刻での残りの角度だけ直すことを繰り返す。
  for (let i = 0; i < 5; i += 1) hours -= (wrap(elongation(date, hours) + 180) - 180) / DEGREES_PER_HOUR;
  return (12 - hours) / 24;
}

/** その日（日本時間）の月。新月・上弦・満月・下弦は、その瞬間を含む日だけ。age は正午の月齢。 */
export function moonOf(date: CivilDate): Readonly<{ phase: MoonPhase; age: number }> {
  const quarterAt = (hours: number) => Math.floor(elongation(date, hours) / 90);
  const quarter = quarterAt(24);
  const [event, between] = PHASES[quarter]!;
  return { phase: quarterAt(0) === quarter ? between : event, age: ageAtNoon(date) };
}

const SYMBOLS: Record<MoonPhase, string> = {
  newMoon: '🌑', waxingCrescent: '🌒', firstQuarter: '🌓', waxingGibbous: '🌔', fullMoon: '🌕', waningGibbous: '🌖', lastQuarter: '🌗', waningCrescent: '🌘',
};

/** 北半球から見た月の形 */
export const moonSymbol = (phase: MoonPhase): string => SYMBOLS[phase];

export type MoonRow = Readonly<{ left: number; width: number }>;

/** 月の光っている部分を、上から順に rows 本の横線で表す。位置と幅は、直径を1とする割合。北半球の見え方で、満ちる間は右が光る。 */
export function moonShape(age: number, rows: number): readonly MoonRow[] {
  const phase = (((age / LUNAR_MONTH) % 1) + 1) % 1;
  const edge = Math.cos(phase * 2 * Math.PI);
  return Array.from({ length: rows }, (_, i) => {
    const y = ((i + 0.5) / rows) * 2 - 1;
    const half = Math.sqrt(1 - y * y);
    const [from, to] = phase < 0.5 ? [half * edge, half] : [-half, -half * edge];
    return { left: (from + 1) / 2, width: (to - from) / 2 };
  });
}
