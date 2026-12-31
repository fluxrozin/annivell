import { useRouter } from 'expo-router';

import type { CalendarItem } from '../domain/calendar/index.ts';
import { diffDays, type CivilDate } from '../domain/date/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import type { I18n } from '../i18n/i18n.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryThumbnail } from './AnniversaryThumbnail.tsx';
import { occurrencesText } from './anniversaryText.ts';
import { Avatar } from './Avatar.tsx';
import { daysUntilText, personName } from './format.ts';
import { ListRow } from './ListRow.tsx';
import { useTextScale } from './useTextScale.ts';

/** 誕生日か記念日の1行。過ぎた日には、残り日数を出さない。 */
export function CalendarRow({ item, today }: { item: CalendarItem; today: CivilDate }) {
  const { settings: { preferNickname, showContactPhotos }, i18n } = useSettings();
  const { s } = i18n;
  const router = useRouter();
  const { avatar } = useTextScale();
  const daysUntil = diffDays(today, item.date);
  const birthday = item.kind === 'birthday';
  return (
    <ListRow
      leading={showContactPhotos && (birthday
        ? <Avatar person={item.person} size={avatar(44)} showPhoto />
        : <AnniversaryThumbnail event={item.event} size={avatar(44)} />)}
      title={birthday ? personName(item.person, preferNickname, s) : item.event.title}
      detail={detailOf(item, i18n)}
      value={daysUntil < 0 ? undefined : daysUntilText(daysUntil, s)}
      note={i18n.monthDayWeekday(item.date)}
      // 命日などには、近い日の強調の色を使わない。
      highlighted={daysUntil >= 0 && daysUntil <= SOON_DAYS && (birthday || !item.event.memorial)}
      onPress={() => router.push(birthday
        ? { pathname: '/person/[id]', params: { id: item.person.id } }
        : { pathname: '/anniversary/[id]', params: { id: item.event.id } })}
    />
  );
}

function detailOf(item: CalendarItem, { s }: I18n): string {
  if (item.kind === 'event') return occurrencesText(item.occurrences, item.event, s) ?? s.anniversary;
  return [s.birthday, item.age !== undefined && s.turnedAge(item.age)].filter(Boolean).join(' · ');
}
