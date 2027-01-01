/**
 * 紙面の大きさと余白。ポイント（72分の1インチ）で、A4 に当たる。
 * 用紙は印刷の画面で選び、できた紙面がその大きさに拡大・縮小される。はがき（約0.48倍）に縮めても読める文字の大きさにする。
 */
export const PAGE = { width: 595, height: 842, margin: 44 } as const;

export type PrintedRow = Readonly<{
  year: string;
  /** 和暦の年。載せないときは空 */
  era: string;
  /** 月と日 */
  date: string;
  title: string;
  note: string;
  /** 誕生と記念日の始まり。節目より目立たせる */
  major: boolean;
}>;
export type PrintedTimeline = Readonly<{
  /** 空なら見出しを載せない */
  title: string;
  subtitle: string;
  past: readonly PrintedRow[];
  future: readonly PrintedRow[];
  /** past と future の間に置く言葉 */
  futureLabel: string;
  language: string;
}>;

const HEADER = 118;
const DIVIDER = 30;
const MAX_ROW = 50;
/** はがきに縮めて5.5ポイントほどの文字が入る高さ */
const MIN_ROW = 20.6;
const MAX_TEXT = 16;
const TEXT_PER_ROW = 0.56;
/** 端数で次の紙へあふれないよう、下に残す高さ */
const SLACK = 4;

/** 紙の高さを使い切るよう、行が多いほど詰める。MIN_ROW でも入らない分は次の紙へ送る。 */
export function printedRowSize(rows: number, withHeader: boolean): Readonly<{ height: number; text: number }> {
  const available = PAGE.height - PAGE.margin * 2 - (withHeader ? HEADER : 0) - DIVIDER - SLACK;
  const fitting = Math.min(MAX_ROW, Math.max(MIN_ROW, available / Math.max(1, rows)));
  const floor = (value: number) => Math.floor(value * 10) / 10;
  return { height: floor(fitting), text: floor(Math.min(MAX_TEXT, fitting * TEXT_PER_ROW)) };
}

const escaped = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const SERIF = '"Hiragino Mincho ProN","Times New Roman",serif';
const SANS = '-apple-system,"Hiragino Sans",sans-serif';

/** 印刷用の年表。1本の縦線に出来事を並べ、past は実線、future は破線でつなぐ。 */
export function timelineHtml({ title, subtitle, past, future, futureLabel, language }: PrintedTimeline): string {
  const rows = [...past, ...future];
  const withEra = rows.some(({ era }) => era !== '');
  const { height, text } = printedRowSize(rows.length, title !== '');
  const row = ({ year, era, date, title: name, note, major }: PrintedRow, index: number) => {
    const previous = index === past.length ? undefined : rows[index - 1];
    // 同じ年が続くときは、初めの行にだけ年を出す。年の途中で元号が変わったら、もう一度出す。
    const showYear = previous?.year !== year || previous.era !== era;
    const names = ['row', major && 'major', index >= past.length && 'future', index === 0 && 'first', index === rows.length - 1 && 'last'];
    return `<div class="${names.filter(Boolean).join(' ')}"><div class="year">${showYear ? `${escaped(year)}${era === '' ? '' : `<small>${escaped(era)}</small>`}` : ''}</div>`
      + `<div class="line"><i></i></div><div class="title">${escaped(name)}</div><div class="note">${escaped(note)}</div><div class="date">${escaped(date)}</div></div>`;
  };
  const yearWidth = withEra ? 6.4 : 3.5;
  const between = past.length > 0 && future.length > 0
    ? `<div class="divider"><div class="year"></div><div class="line"></div><div>${escaped(futureLabel)}</div></div>` : '';
  // 丸は、背景を省く印刷でも出るよう枠線で塗る。
  return `<!DOCTYPE html><html lang="${escaped(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#2b2a28;-webkit-text-size-adjust:none;-webkit-print-color-adjust:exact}
body{font:${text}px/1.3 ${SANS}}
header{height:${HEADER}px;overflow:hidden}h1,header p{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
h1{font:500 34px/1.3 ${SERIF};letter-spacing:.12em}header p{margin-top:8px;font-size:14px;letter-spacing:.08em;color:#7d776e}
.row,.divider{display:flex;align-items:center;break-inside:avoid}.row{min-height:${height}px}
.divider{height:${DIVIDER}px;break-after:avoid;font-size:.8em;letter-spacing:.2em;color:#a4573f}.divider .year,.divider .line{font-size:${text}px}
.year{flex:none;width:${yearWidth}em;white-space:nowrap;color:#a4573f;font-family:${SERIF}}.year small{margin-left:.5em;font-size:.72em}
.line{flex:none;align-self:stretch;position:relative;width:2em}.line:before{content:"";position:absolute;left:.35em;top:0;bottom:0;margin-left:-.5px;border-left:1px solid #cfc8bd}
.first .line:before{top:50%}.last .line:before{bottom:50%}.future .line:before,.divider .line:before{border-left-style:dashed}
.line i{position:absolute;left:.35em;top:50%;width:0;height:0;margin:-.21em 0 0 -.21em;border:.21em solid #b9b0a3;border-radius:50%}
.major .line i{margin:-.32em 0 0 -.32em;border:.32em solid #a4573f}
.future .line i{width:.54em;height:.54em;margin:-.27em 0 0 -.27em;border:1.5px solid #a4573f;background:#fff}
.title{flex:1;min-width:0;padding:.2em 0;overflow-wrap:anywhere;color:#55514b}.major .title{color:#2b2a28;font-weight:600}
.note,.date{flex:none;padding-left:.4em;text-align:right;white-space:nowrap;font-size:.82em;color:#7d776e;font-variant-numeric:tabular-nums}.note{min-width:3.6em}.date{width:5.4em}
</style></head><body>${title === '' ? '' : `<header><h1>${escaped(title)}</h1><p>${escaped(subtitle)}</p></header>`}${[
    ...past.map(row), between, ...future.map((r, i) => row(r, past.length + i)),
  ].join('')}</body></html>`;
}
