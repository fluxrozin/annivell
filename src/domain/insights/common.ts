import type { BirthDate } from '../date/index.ts';
import { birthYearOf, compareByName, sexagenaryYear, ZODIAC_SIGNS, zodiacSign, type Person } from '../people/index.ts';

export const COMMON_KINDS = ['birthday', 'sign', 'branch', 'grade'] as const;
export type CommonKind = (typeof COMMON_KINDS)[number];
/** key は、birthday なら月×100＋日、sign なら ZODIAC_SIGNS の番号、branch なら十二支の番号、grade なら学年の年度 */
export type CommonGroup = Readonly<{ key: number; people: readonly Person[] }>;

/** 干支と学年は、生年がわからなければ undefined。 */
function keyOf(birth: BirthDate, kind: CommonKind): number | undefined {
  const { year, month, day } = birth;
  switch (kind) {
    case 'birthday': return month * 100 + day;
    case 'sign': return ZODIAC_SIGNS.indexOf(zodiacSign(birth));
    case 'branch': return year === undefined ? undefined : sexagenaryYear(year) % 12;
    case 'grade': return year === undefined ? undefined : birthYearOf({ year, month, day }, 'school');
  }
}

/** 共通点のある2人以上の集まり。 */
export function commonGroups(people: readonly Person[], kind: CommonKind): readonly CommonGroup[] {
  const groups = new Map<number, Person[]>();
  for (const person of people) {
    const key = keyOf(person.birth, kind);
    if (key !== undefined) groups.set(key, [...(groups.get(key) ?? []), person]);
  }
  return [...groups].filter(([, members]) => members.length > 1).sort(([a], [b]) => a - b)
    .map(([key, members]) => ({ key, people: members.sort(compareByName) }));
}
