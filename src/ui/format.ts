import { splitSpan, type CivilDate, type LeapDayPolicy } from '../domain/date/index.ts';
import { displayName, type Person } from '../domain/people/index.ts';
import type { Strings } from '../i18n/strings.ts';

export function personName(person: Person, preferNickname: boolean, s: Strings): string {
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
