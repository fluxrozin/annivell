import { useMemo } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { recordsOf, type Anniversary, type YearRecord } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import type { YearPhoto } from './ComparisonCard.tsx';

/** 年ごとの記録のうち、写真のあるもの。古い順。 */
export function useYearPhotos({ id, date, memorial }: Anniversary): readonly (YearPhoto & Readonly<{ record: YearRecord }>)[] {
  const { anniversaries } = useAnniversaries();
  const { s } = useSettings().i18n;
  const records = anniversaries.status === 'ready' ? anniversaries.records : undefined;
  return useMemo(() => recordsOf(records ?? [], { kind: 'anniversary', id }).flatMap((record) => {
    const { year } = record;
    const uri = photoUri(record.photo, 'full');
    if (uri === undefined) return [];
    const count = year - date.year;
    const label = count <= 0 ? s.recordTitle(year) : s.recordYearWith(year, memorial ? s.years(count) : s.yearAnniversary(count));
    return [{ year, uri, framing: record.photoFraming, label, record }];
  }).reverse(), [records, id, date.year, memorial, s]);
}
