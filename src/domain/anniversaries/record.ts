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

/** 年の欄を読む。4桁の西暦だけを受け付ける。 */
export function parseRecordYear(text: string): number | undefined {
  const digits = text.normalize('NFKC').trim();
  return /^[1-9]\d{3}$/.test(digits) ? Number(digits) : undefined;
}
