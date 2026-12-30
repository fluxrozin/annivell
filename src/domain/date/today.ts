import { civilDate, type CivilDate } from './civilDate.ts';

export type Clock = () => Date;

/** 端末の現在のタイムゾーンでの今日。テストでは clock を差し替える。 */
export function localToday(clock: Clock = () => new Date()): CivilDate {
  const now = clock();
  return civilDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
