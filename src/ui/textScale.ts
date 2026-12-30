export type TextScale = Readonly<{
  /** 上下の余白や行間を、文字の大きさに合わせて広げる。左右の余白は、文字の幅を確保するため変えない。 */
  space: (size: number) => number;
  avatar: (size: number) => number;
  /** 一覧の値を右側に並べる幅がなく、名前の下へ回す。 */
  stacked: boolean;
}>;

/** これより狭いと、名前と「あと123日」を横に並べたとき名前が数文字しか入らない。標準の文字サイズに換算した画面幅。 */
const MIN_SIDE_BY_SIDE_WIDTH = 260;

/** fontScale は iOS の文字サイズ設定の倍率。標準が1、最大で3を超える。 */
export function textScale(width: number, fontScale: number): TextScale {
  const scaled = (max: number) => (size: number) => Math.round(size * Math.min(Math.max(fontScale, 1), max));
  return { space: scaled(2), avatar: scaled(1.5), stacked: width / fontScale < MIN_SIDE_BY_SIDE_WIDTH };
}
