import { isValidBirthDate, type BirthDate } from '../domain/date/index.ts';

type RawDate = { year?: number | null; month: number; day: number };

export type RawContact = Readonly<{
  id: string;
  fullName?: string | null;
  birthday?: RawDate | null | undefined;
  nonGregorianBirthday?: (RawDate & { calendar: string }) | null | undefined;
}>;

/** iOS が返した誕生日を、生年不明を保ったまま変換する。使えない値なら undefined。 */
export function toBirthDate(raw: RawDate | null | undefined): BirthDate | undefined {
  if (!raw) return undefined;
  const { year, month, day } = raw;
  const birth: BirthDate = year == null ? { month, day } : { year, month, day };
  return isValidBirthDate(birth) ? birth : undefined;
}

export type ProbeSummary = Readonly<{
  total: number;
  withYear: number;
  withoutYear: number;
  invalid: number;
  /** 1604年。生年なしを表す仮の年として使われることがあるため、別に数える。 */
  year1604: number;
  nonGregorian: Readonly<Record<string, number>>;
  /** グレゴリオ暦の誕生日がなく、別の暦の誕生日だけがある件数。 */
  nonGregorianOnly: number;
}>;

/** 個人情報を含まない件数だけの集計。画面を共有しても安全な内容に限る。 */
export function summarize(contacts: readonly RawContact[]): ProbeSummary {
  let withYear = 0, withoutYear = 0, invalid = 0, year1604 = 0, nonGregorianOnly = 0;
  const nonGregorian: Record<string, number> = {};
  for (const { birthday, nonGregorianBirthday } of contacts) {
    if (birthday) {
      const birth = toBirthDate(birthday);
      if (!birth) invalid++;
      else if (birth.year === undefined) withoutYear++;
      else withYear++;
      if (birth?.year === 1604) year1604++;
    }
    if (nonGregorianBirthday) {
      const { calendar } = nonGregorianBirthday;
      nonGregorian[calendar] = (nonGregorian[calendar] ?? 0) + 1;
      if (!birthday) nonGregorianOnly++;
    }
  }
  return { total: contacts.length, withYear, withoutYear, invalid, year1604, nonGregorian, nonGregorianOnly };
}
