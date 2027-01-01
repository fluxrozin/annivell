import { daysInMonth, type BirthDate, type CivilDate } from '../date/index.ts';
import type { Person } from './person.ts';

export const NAME_FIELDS = ['familyName', 'givenName', 'phoneticFamilyName', 'phoneticGivenName', 'nickname'] as const;
type Names = Readonly<Record<(typeof NAME_FIELDS)[number], string>>;

/** 連絡先にない人。名前と誕生日を、アプリの中に保存する。名前の欄は、空文字ならなし。 */
export type LocalPersonContent = Names & Readonly<{ birth: BirthDate }>;
export type LocalPerson = LocalPersonContent & Readonly<{ id: string }>;

/** 連絡先の ID と区別するための、ID の先頭 */
export const LOCAL_PERSON_PREFIX = 'local:';
export const isLocalPerson = (id: string): boolean => id.startsWith(LOCAL_PERSON_PREFIX);

/** 漢字、かな、ハングルのどれかを含むか */
const FAMILY_NAME_FIRST = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** 連絡先の人と同じ形に直す。氏名は「姓 名」の順で、欧文だけなら「名 姓」の順。氏名がなければニックネームを使う。 */
export function toPerson({ id, familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname, birth }: LocalPerson): Person {
  const join = (...parts: readonly string[]) => parts.filter((part) => part !== '').join(' ');
  const name = FAMILY_NAME_FIRST.test(familyName + givenName) ? join(familyName, givenName) : join(givenName, familyName);
  return {
    id, birth, organization: undefined, nickname: nickname || undefined,
    name: name || nickname || undefined,
    phoneticName: join(phoneticFamilyName, phoneticGivenName) || undefined,
  };
}

/** 編集中の内容。birth は、選ぶまで null */
export type PersonDraft = Names & Readonly<{ birth: BirthDate | null }>;
export type PersonDraftError = 'name' | 'birth';

export const newPersonDraft: PersonDraft = {
  familyName: '', givenName: '', phoneticFamilyName: '', phoneticGivenName: '', nickname: '', birth: null,
};

export const personDraftOf = ({ familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname, birth }: LocalPersonContent): PersonDraft =>
  ({ familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname, birth });

/** 保存できる内容に直す。直せない欄があれば、その名前を返す。姓、名、ニックネームのどれか1つは要る。 */
export function parsePersonDraft(draft: PersonDraft): { content: LocalPersonContent } | { errors: readonly PersonDraftError[] } {
  const names = {
    familyName: draft.familyName.trim(), givenName: draft.givenName.trim(),
    phoneticFamilyName: draft.phoneticFamilyName.trim(), phoneticGivenName: draft.phoneticGivenName.trim(), nickname: draft.nickname.trim(),
  };
  const named = names.familyName !== '' || names.givenName !== '' || names.nickname !== '';
  const { birth } = draft;
  if (!named || !birth) return { errors: [...(named ? [] : ['name' as const]), ...(birth ? [] : ['birth' as const])] };
  return { content: { ...names, birth } };
}

const FIRST_YEAR = 1800;
/** 生年不明でも2月29日を選べるよう、閏年として数える */
const LEAP_YEAR = 2000;
const upTo = (last: number, first = 1): readonly number[] => Array.from({ length: last - first + 1 }, (_, i) => first + i);
const lastMonth = ({ year }: BirthDate, today: CivilDate): number => (year === today.year ? today.month : 12);
const lastDayOf = ({ year, month }: BirthDate, today: CivilDate): number =>
  (year === today.year && month === today.month ? today.day : daysInMonth(year ?? LEAP_YEAR, month));

/** ホイールで選んでいる途中の誕生日。まだ選んでいない月と日は undefined */
export type PartialBirth = Readonly<{ year?: number; month?: number; day?: number }>;

/** 選んだ分だけを、選べる月日に直す。 */
export function fitPartialBirth(birth: PartialBirth, today: CivilDate): PartialBirth {
  const { month, day } = fitBirth({ ...birth, month: birth.month ?? 1, day: birth.day ?? 1 }, today);
  return { ...birth, ...(birth.month === undefined ? {} : { month }), ...(birth.day === undefined ? {} : { day }) };
}

export const isChosenBirth = (birth: PartialBirth): birth is BirthDate => birth.month !== undefined && birth.day !== undefined;

/** 誕生日のホイールに並べる年、月、日。ない日付と、これから来る日は並べない。 */
export function birthChoices(birth: BirthDate, today: CivilDate): Readonly<Record<'years' | 'months' | 'days', readonly number[]>> {
  return {
    years: upTo(today.year, Math.min(FIRST_YEAR, birth.year ?? FIRST_YEAR)),
    months: upTo(lastMonth(birth, today)), days: upTo(lastDayOf(birth, today)),
  };
}

/** 年か月を変えて選べなくなった月日を、選べる最後の月日に直す。 */
export function fitBirth(birth: BirthDate, today: CivilDate): BirthDate {
  const fitted = { ...birth, month: Math.min(birth.month, lastMonth(birth, today)) };
  return { ...fitted, day: Math.min(fitted.day, lastDayOf(fitted, today)) };
}
