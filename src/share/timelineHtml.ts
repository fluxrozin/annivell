/** 印刷する紙。大きさと余白はポイント（72分の1インチ） */
export const PAPERS = {
  postcard: { width: 283, height: 420, margin: 20 },
  a4: { width: 595, height: 842, margin: 44 },
} as const;
export type Paper = keyof typeof PAPERS;

export type PrintedRow = Readonly<{ date: string; title: string; note: string }>;

const TITLE_HEIGHT = 34;
const LINE = 1.55;
const MAX_TEXT = { postcard: 9.5, a4: 11 };
/** これより小さくすると読めないので、入りきらない分は次の紙へ送る */
const MIN_TEXT = 5.5;

/** 文字の幅。全角を1、英数字などを0.62とした、多めの見積もり */
const widthOf = (text: string) => Array.from(text).reduce((sum, char) => sum + (char.charCodeAt(0) < 0x2000 ? 0.62 : 1), 0);
const DATE_COLUMN = 0.42;

/** はがきは1枚に収まり、日付が途中で切れないよう、行が多いほど、日付が長いほど文字を小さくする。A4 は同じ大きさで、次の紙へ続ける。 */
export function printedTextSize(paper: Paper, rows: readonly Pick<PrintedRow, 'date'>[]): number {
  if (paper === 'a4') return MAX_TEXT.a4;
  const { width, height, margin } = PAPERS[paper];
  const byHeight = (height - margin * 2 - TITLE_HEIGHT) / Math.max(1, rows.length) / LINE;
  const byWidth = ((width - margin * 2) * DATE_COLUMN) / Math.max(1, ...rows.map(({ date }) => widthOf(date) + 0.5));
  const fitting = Math.min(byHeight, byWidth);
  return Math.floor(Math.min(MAX_TEXT[paper], Math.max(MIN_TEXT, fitting)) * 10) / 10;
}

const escaped = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** 印刷用の年表。past の後に区切りの線を引き、future を続ける。 */
export function timelineHtml(paper: Paper, title: string, past: readonly PrintedRow[], future: readonly PrintedRow[], language: string): string {
  const size = printedTextSize(paper, [...past, ...future]);
  const row = ({ date, title: name, note }: PrintedRow, first: boolean) =>
    `<tr${first ? ' class="next"' : ''}><td class="date">${escaped(date)}</td><td class="name">${escaped(name)}</td><td class="note">${escaped(note)}</td></tr>`;
  // はがきでは、長い題名を折り返さず省略し、行の数だけで高さを決められるようにする。
  const fixed = paper === 'postcard' ? 'td{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' : '';
  return `<!DOCTYPE html><html lang="${escaped(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>
*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#222;-webkit-text-size-adjust:none}
body{font:${size}px/${LINE} -apple-system,"Hiragino Sans",sans-serif}
h1{height:${TITLE_HEIGHT}px;margin:0;font-size:16px;line-height:22px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
table{width:100%;border-collapse:collapse;table-layout:fixed}tr{break-inside:avoid}td{padding:0;vertical-align:baseline}
.date{width:${DATE_COLUMN * 100}%;color:#666;font-variant-numeric:tabular-nums}.note{width:15%;text-align:right;color:#666}.next td{border-top:1px solid #999}${fixed}
</style></head><body>${title === '' ? '' : `<h1>${escaped(title)}</h1>`}<table>${[
    ...past.map((r) => row(r, false)), ...future.map((r, i) => row(r, i === 0 && past.length > 0)),
  ].join('')}</table></body></html>`;
}
