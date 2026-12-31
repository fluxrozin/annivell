import type { CivilDate } from '../date/index.ts';
import type { PhotoFraming } from '../photo/framing.ts';

export const RECORD_KINDS = ['anniversary', 'person'] as const;
/** 記録を付ける相手。person の id は、連絡先か手入力の人物 */
export type RecordOwner = Readonly<{ kind: (typeof RECORD_KINDS)[number]; id: string }>;

/** 1年に1件だけ残す記録。贈り物や行った場所などの短いメモと、記念日なら写真1枚。 */
export type YearRecord = Readonly<{
  owner: RecordOwner;
  year: number;
  note: string;
  /** アプリ内に保存した写真のファイル名。空文字なら写真なし */
  photo: string;
  photoFraming: PhotoFraming | null;
  /** 写真を撮った日。わからなければ null */
  takenOn: CivilDate | null;
}>;

const sameOwner = (a: RecordOwner, b: RecordOwner): boolean => a.kind === b.kind && a.id === b.id;

export const sameRecord = (a: Pick<YearRecord, 'owner' | 'year'>, b: Pick<YearRecord, 'owner' | 'year'>): boolean =>
  a.year === b.year && sameOwner(a.owner, b.owner);

/** 1人または1件の記録。新しい年から並べる。 */
export const recordsOf = (records: readonly YearRecord[], owner: RecordOwner): readonly YearRecord[] =>
  records.filter((r) => sameOwner(r.owner, owner)).sort((a, b) => b.year - a.year);

/** 始まりの年がわからないとき、何年前までさかのぼれるか */
const YEARS_BACK = 100;

/**
 * 記録を付けられる年。今年から、始まりの年（記念日の年、生まれた年）までの新しい順で、もう記録のある年は除く。
 * editing は編集中の記録の年で、範囲の外でも残す。
 */
export function recordYears(
  recorded: readonly number[], start: number | undefined, thisYear: number, editing?: number,
): readonly number[] {
  const first = Math.min(start ?? thisYear - YEARS_BACK, thisYear);
  const years = Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
  if (editing !== undefined && !years.includes(editing)) years.push(editing);
  return years.filter((year) => year === editing || !recorded.includes(year)).sort((a, b) => b - a);
}
