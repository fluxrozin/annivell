import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useSelectedAnniversary } from '../anniversaries/useSelectedAnniversary.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useLinkedPeople } from '../contacts/useLinkedPeople.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { eventCard } from '../ui/cardText.ts';
import { ComparisonCard } from '../ui/ComparisonCard.tsx';
import { DateRow } from '../ui/DateRow.tsx';
import { personName } from '../ui/format.ts';
import { ImageShare } from '../ui/ImageShare.tsx';
import { MemorialCard } from '../ui/MemorialCard.tsx';
import { Message } from '../ui/Message.tsx';
import { Group, SwitchRow } from '../ui/Rows.tsx';
import { useYearPhotos } from '../ui/useYearPhotos.ts';

/** 記念日の画像を確かめてから共有する。経路の compare に「2019,2026」のように2つの年があれば、その年の写真を並べる。 */
export function AnniversaryShareScreen() {
  const { shape, compare } = useLocalSearchParams<{ shape?: string; compare?: string }>();
  const event = useSelectedAnniversary();
  const { s } = useSettings().i18n;
  if (!event) return <Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} />;
  return compare === undefined
    ? <EventImage event={event} shape={shape === 'screen' ? 'screen' : 'square'} />
    : <ComparisonImage event={event} years={compare.split(',').map(Number)} />;
}

function EventImage({ event, shape }: { event: Anniversary; shape: 'square' | 'screen' }) {
  const { today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const linked = useLinkedPeople(event.personIds);
  const [day, setDay] = useState(today);
  const people = linked.flatMap(({ person }) =>
    (typeof person === 'string' ? [] : [{ name: personName(person, settings.preferNickname, s), birth: person.birth }]));
  const caption = eventCard(event, people, day, settings, i18n);
  const { cardAgeThen, cardAgeNow } = settings;
  return (
    <ImageShare initialShape={shape} renderImage={(props) => <MemorialCard {...props} source={event} caption={caption} />}>
      <Group footer={s.imageDateNote}><DateRow label={s.imageDate} value={day} onChange={setDay} /></Group>
      <Group title={s.imageContents}>
        <SwitchRow label={s.title} value={settings.cardTitle} onChange={(cardTitle) => update({ cardTitle })} />
        <SwitchRow label={s.formats.days} value={settings.cardCount} onChange={(cardCount) => update({ cardCount })} />
        <SwitchRow label={s.date} value={settings.cardDate} onChange={(cardDate) => update({ cardDate })} />
        {japaneseCustoms && settings.cardDate &&
          <SwitchRow label={s.japaneseYear} value={settings.cardJapaneseYear} onChange={(cardJapaneseYear) => update({ cardJapaneseYear })} />}
        {people.length > 0 && <SwitchRow label={s.ageAtThatTime} value={cardAgeThen} onChange={(on) => update({ cardAgeThen: on })} />}
        {people.length > 0 && !event.memorial && <SwitchRow label={s.ageOnImageDate} value={cardAgeNow} onChange={(on) => update({ cardAgeNow: on })} />}
        {people.length > 0 && (cardAgeThen || cardAgeNow) &&
          <SwitchRow label={s.personNames} value={settings.cardNames} onChange={(cardNames) => update({ cardNames })} />}
        {japaneseCustoms && <SwitchRow label={s.season} value={settings.cardSeason} onChange={(cardSeason) => update({ cardSeason })} />}
        <SwitchRow label={s.moon} value={settings.cardMoon} onChange={(cardMoon) => update({ cardMoon })} />
      </Group>
    </ImageShare>
  );
}

function ComparisonImage({ event, years }: { event: Anniversary; years: readonly number[] }) {
  const { settings: { cardTitle }, update, i18n: { s } } = useSettings();
  const photos = useYearPhotos(event);
  const [first, second] = years.map((year) => photos.find((p) => p.year === year));
  if (!first || !second) return <Message title={s.photoFailed} />;
  return (
    <ImageShare initialShape="square" renderImage={(props) => <ComparisonCard {...props} photos={[first, second]} title={cardTitle ? event.title : ''} />}>
      <Group title={s.imageContents}><SwitchRow label={s.title} value={cardTitle} onChange={(on) => update({ cardTitle: on })} /></Group>
    </ImageShare>
  );
}
