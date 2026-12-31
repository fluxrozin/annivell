import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { usePersonChanges } from '../contacts/usePersonChanges.ts';
import { isLocalPerson } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { personName } from './format.ts';
import { PersonPicker } from './PersonPicker.tsx';
import { Group, LinkRow } from './Rows.tsx';
import { useTabPaths } from './useTabPaths.ts';

/** この人に付けた内容を、選び直した人へまとめて移す。移したら、その人の画面に替える。 */
export function RelinkPerson({ id }: { id: string }) {
  const router = useRouter();
  const { person: pathname } = useTabPaths();
  const { relink } = usePersonChanges();
  const { settings: { preferNickname }, i18n: { s } } = useSettings();
  const [choosing, setChoosing] = useState(false);
  const exclude = useMemo(() => [id], [id]);
  return (
    <Group footer={s.relinkNote}>
      <LinkRow label={s.relinkPerson} onPress={() => setChoosing(true)} />
      {choosing && (
        <PersonPicker
          exclude={exclude}
          onCancel={() => setChoosing(false)}
          // 選ぶ画面に重ねて確かめる。やめたら、選び直せる。
          onPick={(picked) => Alert.alert(s.relinkTitle(personName(picked, preferNickname, s)), isLocalPerson(id) ? s.relinkLocalBody : s.relinkBody, [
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
