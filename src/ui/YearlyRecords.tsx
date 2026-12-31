import { useRouter } from 'expo-router';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { recordsOf, type RecordOwner } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { FramedPhoto } from './FramedPhoto.tsx';
import { ListRow } from './ListRow.tsx';
import { Group, LinkRow } from './Rows.tsx';
import { useRecordYears } from './useRecordYears.ts';
import { useTabPaths } from './useTabPaths.ts';
import { useTextScale } from './useTextScale.ts';

/** 1人または1件の、年ごとの記録。押すと編集する。 */
export function YearlyRecords({ owner }: { owner: RecordOwner }) {
  const router = useRouter();
  const { record: pathname } = useTabPaths();
  const { anniversaries } = useAnniversaries();
  const { i18n } = useSettings();
  const { s } = i18n;
  const { avatar } = useTextScale();
  const { years } = useRecordYears(owner);
  if (anniversaries.status !== 'ready') return null;
  const params = { kind: owner.kind, ownerId: owner.id };
  const size = avatar(44);
  return (
    <Group title={s.yearlyRecords} footer={owner.kind === 'person' ? s.recordPersonNote : s.recordAnniversaryNote}>
      {recordsOf(anniversaries.records, owner).map(({ year, note, photo, takenOn }) => {
        const uri = photoUri(photo, 'thumbnail') ?? photoUri(photo, 'full');
        return (
          <ListRow
            key={year}
            leading={uri !== undefined && <FramedPhoto uri={uri} framing={null} width={size} height={size} borderRadius={8} />}
            title={s.recordTitle(year)}
            detail={[note, takenOn && `${s.takenOn} ${i18n.fullDate(takenOn)}`].filter(Boolean).join(' · ') || s.photo}
            onPress={() => router.push({ pathname, params: { ...params, year: String(year) } })}
          />
        );
      })}
      {years.length > 0 && <LinkRow label={s.addRecord} onPress={() => router.push({ pathname, params })} />}
    </Group>
  );
}
