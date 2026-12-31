import { isValidBirthDate, type BirthDate } from '../domain/date/index.ts';
import type { NamedContact, Person } from '../domain/people/index.ts';

type RawDate = { year?: number | null; month: number; day: number };

/** expo-contacts が返す項目のうち、一覧と詳細で使うもの。 */
export type RawContact = Readonly<{
  id: string;
  fullName?: string | null | undefined;
  company?: string | null | undefined;
  phoneticFamilyName?: string | null | undefined;
  phoneticGivenName?: string | null | undefined;
  nickname?: string | null | undefined;
  birthday?: RawDate | null | undefined;
  nonGregorianBirthday?: RawDate | null | undefined;
}>;

/** 生年なしの誕生日を保存するために、Apple などが仮に入れる年。実際の生年として扱わない。 */
const PLACEHOLDER_YEAR = 1604;

/** 生年不明を保ったまま変換する。暦にない日付なら undefined。 */
export function toBirthDate({ year, month, day }: RawDate): BirthDate | undefined {
  const birth: BirthDate = year == null || year === PLACEHOLDER_YEAR ? { month, day } : { year, month, day };
  return isValidBirthDate(birth) ? birth : undefined;
}

export type LoadedPeople = Readonly<{
  people: readonly Person[];
  /** 誕生日のない人も含む全員。記念日との関連付けに使う。 */
  everyone: readonly NamedContact[];
  /** 誕生日はあるが表示できない人（グレゴリオ暦以外だけ、または不正な日付）。推測で変換しない。 */
  unsupported: readonly NamedContact[];
}>;

export function toPeople(contacts: readonly RawContact[]): LoadedPeople {
  const people: Person[] = [];
  const everyone: NamedContact[] = [];
  const unsupported: NamedContact[] = [];
  for (const c of contacts) {
    const birth = c.birthday ? toBirthDate(c.birthday) : undefined;
    const contact = {
      id: c.id,
      name: text(c.fullName),
      organization: text(c.company),
      phoneticName: text([c.phoneticFamilyName, c.phoneticGivenName].filter(Boolean).join(' ')),
      nickname: text(c.nickname),
    };
    if (birth) {
      const person = { ...contact, birth };
      people.push(person);
      everyone.push(person);
      continue;
    }
    everyone.push(contact);
    if (c.birthday || c.nonGregorianBirthday) {
      unsupported.push(contact);
    }
  }
  return { people, everyone, unsupported };
}

const text = (value: string | null | undefined): string | undefined => value?.trim() || undefined;
