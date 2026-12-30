import { compareDates, type CivilDate } from './civilDate.ts';

/** 元号と、その最初の日。新しい順。 */
const ERAS: readonly (readonly [string, CivilDate])[] = [
  ['令和', { year: 2019, month: 5, day: 1 }],
  ['平成', { year: 1989, month: 1, day: 8 }],
  ['昭和', { year: 1926, month: 12, day: 25 }],
  ['大正', { year: 1912, month: 7, day: 30 }],
  ['明治', { year: 1868, month: 1, day: 25 }],
];

/** 日本が西暦と同じ日付を使い始めた日。それより前は月日がずれるため、和暦にしない。 */
const GREGORIAN_START: CivilDate = { year: 1873, month: 1, day: 1 };

/** 「平成2年」のような和暦の年。改元の日は新しい元号にする。 */
export function japaneseYear(date: CivilDate): string | undefined {
  if (compareDates(date, GREGORIAN_START) < 0) return undefined;
  const era = ERAS.find(([, start]) => compareDates(date, start) >= 0);
  if (!era) return undefined;
  const year = date.year - era[1].year + 1;
  return `${era[0]}${year === 1 ? '元' : year}年`;
}

const MONTH_NAMES = ['睦月', '如月', '弥生', '卯月', '皐月', '水無月', '文月', '葉月', '長月', '神無月', '霜月', '師走'];

/** 「平成2年 皐月」。和風月名は旧暦の月の名前だが、今の慣習どおり新暦の月にそのまま当てる。 */
export function japaneseYearMonth(date: CivilDate): string | undefined {
  const year = japaneseYear(date);
  return year && `${year} ${MONTH_NAMES[date.month - 1]}`;
}
