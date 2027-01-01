import { splitSpan, type BirthDate, type CivilDate, type LeapDayPolicy } from '../domain/date/index.ts';
import { displayName, type NamedContact } from '../domain/people/index.ts';
import type { I18n } from '../i18n/i18n.ts';
import type { Strings } from '../i18n/strings.ts';

export function personName(person: NamedContact, preferNickname: boolean, s: Strings): string {
  return displayName(person, preferNickname) ?? s.noName;
}

export function daysUntilText(days: number, s: Strings): string {
  return days === 0 ? s.today : days === 1 ? s.tomorrow : s.inDays(days);
}

/** 「36歳7か月12日」。0の単位は省く。誕生日の当日は年齢と同じになるので undefined。 */
export function exactAgeText(born: CivilDate, today: CivilDate, policy: LeapDayPolicy, s: Strings): string | undefined {
  const { years, months, days } = splitSpan(born, today, { years: true, months: true, weeks: false }, policy);
  if (months === 0 && days === 0) return undefined;
  return s.joinUnits([years > 0 && s.ageYears(years), months > 0 && s.months(months), days > 0 && s.days(days)].filter((part) => part !== false));
}

/** 「トルコ石 · ジルコン」。名前の途中や「·」の前では折り返さず、「·」の後で折り返す。 */
export function joinNames(names: readonly string[]): string {
  const unbroken = (name: string) => Array.from(name).join('\u2060').replaceAll(' ', '\u00a0');
  return names.map(unbroken).join('\u00a0· ');
}

/** 「1990年1月5日 (金)」。生年不明なら「1月5日」 */
export const birthText = ({ year, month, day }: BirthDate, i18n: Pick<I18n, 'fullDate' | 'monthDay'>): string =>
  (year === undefined ? i18n.monthDay({ month, day }) : i18n.fullDate({ year, month, day }));
