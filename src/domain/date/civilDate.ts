/** 時刻もタイムゾーンも持たない、グレゴリオ暦の年月日。 */
export type CivilDate = Readonly<{ year: number; month: number; day: number }>;

/** 2月29日を平年のどの日として扱うか。 */
export type LeapDayPolicy = 'feb28' | 'mar1';
export const DEFAULT_LEAP_DAY_POLICY: LeapDayPolicy = 'feb28';

export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

export function isValidCivilDate({ year, month, day }: CivilDate): boolean {
  return (
    Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR &&
    Number.isInteger(month) && month >= 1 && month <= 12 &&
    Number.isInteger(day) && day >= 1 && day <= daysInMonth(year, month)
  );
}

/** 不正な年月日なら RangeError を投げる。 */
export function civilDate(year: number, month: number, day: number): CivilDate {
  const date = { year, month, day };
  if (!isValidCivilDate(date)) throw new RangeError(`Invalid date: ${year}-${month}-${day}`);
  return date;
}

/** 1970-01-01 を 0 とする通算日。3月始まりの年で数え、閏日を年末に置く。 */
export function toEpochDay({ year, month, day }: CivilDate): number {
  const y = month <= 2 ? year - 1 : year;
  const monthFromMarch = (month + 9) % 12;
  const dayOfYear = Math.floor((153 * monthFromMarch + 2) / 5) + day - 1;
  return y * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + dayOfYear - 719468;
}

const MIN_EPOCH_DAY = toEpochDay({ year: MIN_YEAR, month: 1, day: 1 });
const MAX_EPOCH_DAY = toEpochDay({ year: MAX_YEAR, month: 12, day: 31 });

export function isEpochDayInRange(epochDay: number): boolean {
  return Number.isInteger(epochDay) && epochDay >= MIN_EPOCH_DAY && epochDay <= MAX_EPOCH_DAY;
}

export function fromEpochDay(epochDay: number): CivilDate {
  if (!isEpochDayInRange(epochDay)) throw new RangeError(`Date out of range: ${epochDay}`);
  const z = epochDay + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365,
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthFromMarch = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * monthFromMarch + 2) / 5) + 1;
  const month = monthFromMarch < 10 ? monthFromMarch + 3 : monthFromMarch - 9;
  return { year: yearOfEra + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

/** from から to までの符号付き暦日差。 */
export function diffDays(from: CivilDate, to: CivilDate): number {
  return toEpochDay(to) - toEpochDay(from);
}

/** 並べ替え用。a が前なら負、同日なら 0、後なら正。 */
export function compareDates(a: CivilDate, b: CivilDate): number {
  return diffDays(b, a);
}

export function addDays(date: CivilDate, days: number): CivilDate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** 0 = 日曜 … 6 = 土曜。 */
export function dayOfWeek(date: CivilDate): number {
  return (((toEpochDay(date) + 4) % 7) + 7) % 7;
}

/** その年における month/day。平年の2月29日だけ policy に従って読み替える。 */
export function dateInYear(year: number, month: number, day: number, policy: LeapDayPolicy): CivilDate {
  if (month === 2 && day === 29 && !isLeapYear(year)) {
    return policy === 'feb28' ? civilDate(year, 2, 28) : civilDate(year, 3, 1);
  }
  return civilDate(year, month, day);
}

/**
 * 暦上の月を加える。存在しない日は月末に繰り下げる。
 * 2月29日から年単位で進む場合だけ policy に従う。
 * ドリフトを避けるため、繰り返しは前回の結果ではなく必ず起算日から計算すること。
 */
export function addMonths(date: CivilDate, months: number, policy: LeapDayPolicy): CivilDate {
  const total = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = total - year * 12 + 1;
  if (months % 12 === 0) return dateInYear(year, month, date.day, policy);
  return civilDate(year, month, Math.min(date.day, daysInMonth(year, month)));
}

/** 「2026-12-31」。保存とバックアップで使う形なので、変えない。 */
export function formatDate({ year, month, day }: CivilDate): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** formatDate の形でなければ、または実在しない日付なら undefined。 */
export function parseDate(text: unknown): CivilDate | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text));
  if (!match) return undefined;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return isValidCivilDate(date) ? date : undefined;
}
