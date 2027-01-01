/**
 * 人に付ける印。favorite: お気に入り、hidden: 一覧に出さず誕生日も通知しない、muted: 通知しない、
 * growth: 日本の成長の節目を出す、unluckyMen・unluckyWomen: 厄年を男性・女性の年齢で出す。
 * バックアップの項目名にも使うので、名前を変えない。
 */
export const MARK_KINDS = ['favorite', 'hidden', 'muted', 'growth', 'unluckyMen', 'unluckyWomen'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

/** 印の種類ごとに、同じ形のものを作る。 */
export const forEachMark = <T>(of: (kind: MarkKind) => T): Readonly<Record<MarkKind, T>> =>
  Object.fromEntries(MARK_KINDS.map((kind) => [kind, of(kind)])) as Record<MarkKind, T>;

/** 印を付けた人の ID */
export type Marks = Readonly<Record<MarkKind, readonly string[]>>;
/** self は自分。空文字なら選んでいない */
export type MarkedPeople = Marks & Readonly<{ self: string }>;

export const NOBODY_MARKED: MarkedPeople = { ...forEachMark(() => []), self: '' };

/** people の印のうち、ids の人に付いているもの。「自分」は含めない。 */
export function marksOf(people: Marks, ids: readonly string[]): Marks {
  const wanted = new Set(ids);
  return forEachMark((kind) => people[kind].filter((id) => wanted.has(id)));
}

/** 厄年の印。男女で年齢が違うので、1人にはどちらか片方だけを付ける。 */
export const UNLUCKY_MARKS = { men: 'unluckyMen', women: 'unluckyWomen' } as const;

export const unluckyKindOf = (marks: Readonly<Record<MarkKind, ReadonlySet<string>>>, id: string): keyof typeof UNLUCKY_MARKS | undefined =>
  (['men', 'women'] as const).find((kind) => marks[UNLUCKY_MARKS[kind]].has(id));
