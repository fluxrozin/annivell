import { addMonths, diffDays, type CivilDate, type LeapDayPolicy } from './date/index.ts';

/**
 * 「N日以内」は、今日（0日後）から N 日後までの両端を含む。halfYear は暦の6か月後の同じ日（なければ月末）まで。
 * year は日付で切らず、すべてを1件ずつ含む。
 */
export const DATE_RANGES = ['days7', 'days30', 'days90', 'halfYear', 'year'] as const;
export type DateRange = (typeof DATE_RANGES)[number];

export function rangeDays(range: DateRange, today: CivilDate, policy: LeapDayPolicy): number {
  switch (range) {
    case 'days7': return 7;
    case 'days30': return 30;
    case 'days90': return 90;
    case 'halfYear': return diffDays(today, addMonths(today, 6, policy));
    case 'year': return Infinity;
  }
}

/** 強調表示する「近い日」。 */
export const SOON_DAYS = 7;
