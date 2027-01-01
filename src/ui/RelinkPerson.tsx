import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { usePeople } from '../contacts/PeopleProvider.tsx';
import { usePersonChanges } from '../contacts/usePersonChanges.ts';
import { isLocalPerson, type NamedContact } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { birthText, personName } from './format.ts';
import { PersonPicker } from './PersonPicker.tsx';
import { Group, LinkRow } from './Rows.tsx';
import { useTabPaths } from './useTabPaths.ts';

/** この人に付けた内容を、選び直した人へまとめて移す。移したら、その人の画面に替える。 */
export function RelinkPerson({ id }: { id: string }) {
  const router = useRouter();
  const { person: pathname } = useTabPaths();
  const { relink } = usePersonChanges();
  const { settings: { preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const { everyone } = usePeople();
  const [choosing, setChoosing] = useState(false);
  /** 誕生日は移さないので、元に戻せなくなる前に、何に変わるかを知らせる。 */
  const birthNote = ({ birth: next }: NamedContact): string | undefined => {
    const birth = everyone.find((person) => person.id === id)?.birth;
    if (!birth) return undefined;
    if (!next) return s.relinkBirthLost(birthText(birth, i18n));
    const same = birth.year === next.year && birth.month === next.month && birth.day === next.day;
    return same ? undefined : s.relinkBirthChanges(birthText(birth, i18n), birthText(next, i18n));
  };
  const exclude = useMemo(() => [id], [id]);
  return (
    <Group footer={s.relinkNote}>
      <LinkRow label={s.relinkPerson} onPress={() => setChoosing(true)} />
      {choosing && (
        <PersonPicker
          exclude={exclude}
          onCancel={() => setChoosing(false)}
          // 選ぶ画面に重ねて確かめる。やめたら、選び直せる。
          onPick={(picked) => Alert.alert(s.relinkTitle(personName(picked, preferNickname, s)), [birthNote(picked), isLocalPerson(id) ? s.relinkLocalBody : s.relinkBody].filter(Boolean).join('\n\n'), [
            { text: s.cancel, style: 'cancel' },
            {
              text: s.relink,
              onPress: () => {
                setChoosing(false);
                if (relink(id, picked.id)) router.replace({ pathname, params: { id: picked.id } });
                else Alert.alert(s.saveFailed);
              },
            },
          ])}
        />
      )}
    </Group>
  );
}
