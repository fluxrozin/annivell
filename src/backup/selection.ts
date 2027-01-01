import type { Anniversary, YearRecord } from '../domain/anniversaries/index.ts';

/**
 * 選んだ記念日だけを渡すときの内容。
 * 日数の前の言葉は、名前を含むことがあるので、選んだときだけ入れる。
 * 人物は相手の iPhone では合わず、タグとお気に入りは自分の整理のためのものなので、入れない。
 */
export function selectionContent(
  events: readonly Anniversary[], records: readonly YearRecord[],
  { labels, notes, photos, records: withRecords }: Readonly<{ labels: boolean; notes: boolean; photos: boolean; records: boolean }>,
): Readonly<{ anniversaries: readonly Anniversary[]; records: readonly YearRecord[] }> {
  const part = <T extends Pick<YearRecord, 'note' | 'photo' | 'photoFraming'>>(item: T): T => ({
    ...item, ...(notes ? {} : { note: '' }), ...(photos ? {} : { photo: '', photoFraming: null }),
  });
  const ids = new Set(events.map((e) => e.id));
  return {
    anniversaries: events.map((event) => ({ ...part(event), ...(labels ? {} : { countLabel: '' }), personIds: [], tags: [], favorite: false, notify: true })),
    // 写真とメモのどちらも除いて空になった記録は、入れない。
    records: withRecords
      ? records.filter(({ owner }) => owner.kind === 'anniversary' && ids.has(owner.id)).map(part)
        .filter((record) => record.note !== '' || record.photo !== '')
        .map((record) => (record.photo === '' ? { ...record, takenOn: null } : record))
      : [],
  };
}
