import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { photoUri } from '../anniversaries/photos.ts';
import { usePhotoPicker } from '../anniversaries/usePhotoPicker.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import type { BirthDate } from '../domain/date/index.ts';
import { personOccasions, type Occasion } from '../domain/insights/index.ts';
import { defaultBackground, type BackgroundName } from '../domain/photo/background.ts';
import type { PhotoFraming } from '../domain/photo/framing.ts';
import type { Strings } from '../i18n/strings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { BackgroundPicker } from '../ui/BackgroundPicker.tsx';
import { occasionCard } from '../ui/cardText.ts';
import { personName } from '../ui/format.ts';
import { ImageShare } from '../ui/ImageShare.tsx';
import { MemorialCard } from '../ui/MemorialCard.tsx';
import { Message } from '../ui/Message.tsx';
import { PhotoAdjuster } from '../ui/PhotoAdjuster.tsx';
import { ChoiceRow, Group, LinkRow, SwitchRow } from '../ui/Rows.tsx';

type Photo = Readonly<{ photo: string; photoFraming: PhotoFraming | null }>;
const NO_PHOTO: Photo = { photo: '', photoFraming: null };

/** 誕生日、生まれて10,000日、長寿のお祝いの画像を作って共有する。 */
export function PersonShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { everyone } = usePeople();
  const { settings, i18n: { s } } = useSettings();
  const person = everyone.find((p) => p.id === id);
  if (!person?.birth) return <Message title={s.personMissing} body={s.personMissingBody} />;
  return <PersonImage id={id} name={personName(person, settings.preferNickname, s)} birth={person.birth} />;
}

function PersonImage({ id, name, birth }: { id: string; name: string; birth: BirthDate }) {
  const { today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const occasions = personOccasions(birth, today, { policy: settings.leapDayPolicy, longevity: japaneseCustoms });
  const [chosen, setChosen] = useState<string>();
  const [background, setBackground] = useState<BackgroundName>(defaultBackground(id));
  // 写真はこの画像にだけ使う。記念日には付かないので、次に整理するときに消える。
  const [{ photo, photoFraming }, setPhoto] = useState(NO_PHOTO);
  const [adjusting, setAdjusting] = useState<Photo>();
  const adjustingUri = adjusting && photoUri(adjusting.photo, 'full');
  const onPickPhoto = usePhotoPicker((picked) => setAdjusting({ photo: picked, photoFraming: null }));
  const occasion = occasions.find(({ key }) => key === chosen) ?? occasions[0];
  if (!occasion) return <Message title={s.shareFailed} />;
  const caption = occasionCard(occasion, name, settings, i18n);
  return (
    <>
      <ImageShare initialShape="square" renderImage={(props) => <MemorialCard {...props} source={{ id, photo, photoFraming, background }} caption={caption} />}>
        <Group title={s.occasion} footer={s.occasionNote}>
          {occasions.map((item) => (
            <ChoiceRow key={item.key} label={`${occasionText(item, s)} · ${i18n.fullDate(item.date)}`} selected={item === occasion} onPress={() => setChosen(item.key)} />
          ))}
        </Group>
        <Group title={s.imageContents}>
          <SwitchRow label={s.personNames} value={settings.cardNames} onChange={(cardNames) => update({ cardNames })} />
          {occasion.kind !== 'days' && occasion.age !== undefined &&
            <SwitchRow label={s.age} value={settings.cardCount} onChange={(cardCount) => update({ cardCount })} />}
          <SwitchRow label={s.date} value={settings.cardDate} onChange={(cardDate) => update({ cardDate })} />
          {japaneseCustoms && settings.cardDate &&
            <SwitchRow label={s.japaneseYear} value={settings.cardJapaneseYear} onChange={(cardJapaneseYear) => update({ cardJapaneseYear })} />}
          {japaneseCustoms && <SwitchRow label={s.season} value={settings.cardSeason} onChange={(cardSeason) => update({ cardSeason })} />}
          <SwitchRow label={s.moon} value={settings.cardMoon} onChange={(cardMoon) => update({ cardMoon })} />
        </Group>
        <Group title={s.background}>
          {photo === '' && <BackgroundPicker value={background} onChange={setBackground} />}
          {photo !== '' && <LinkRow label={s.adjustPhoto} onPress={() => setAdjusting({ photo, photoFraming })} />}
          <LinkRow label={photo === '' ? s.choosePhoto : s.changePhoto} onPress={() => void onPickPhoto()} />
          {photo !== '' && <LinkRow destructive label={s.removePhoto} onPress={() => setPhoto(NO_PHOTO)} />}
        </Group>
      </ImageShare>
      {adjusting && adjustingUri !== undefined && (
        <PhotoAdjuster
          uri={adjustingUri} framing={adjusting.photoFraming} caption={caption}
          onCancel={() => setAdjusting(undefined)}
          onDone={(framing) => {
            setPhoto({ photo: adjusting.photo, photoFraming: framing });
            setAdjusting(undefined);
          }}
        />
      )}
    </>
  );
}

function occasionText(occasion: Occasion, s: Strings): string {
  switch (occasion.kind) {
    case 'birthday': return occasion.age === undefined ? s.birthday : `${s.birthday} (${s.ageYears(occasion.age)})`;
    case 'days': return s.daysFromBirth(occasion.days);
    case 'longevity': return s.longevityValue(occasion.name, occasion.age);
  }
}
