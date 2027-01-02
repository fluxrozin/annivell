import { memo } from 'react';

import type { Person } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Avatar } from './Avatar.tsx';
import { ListRow } from './ListRow.tsx';
import { useTextScale } from './useTextScale.ts';

type Props = Readonly<{
  person: Person;
  name: string;
  /** 名前の下に出す日付 */
  detail: string;
  value: string;
  note?: string | undefined;
  highlighted?: boolean;
  favorite: boolean;
  showPhoto: boolean;
  /** 複数選択の間だけ渡す */
  selected?: boolean | undefined;
  onPress: (id: string) => void;
  onMenu: (person: Person) => void;
  onHide: (id: string) => void;
}>;

export const PersonRow = memo(function PersonRow({ person, name, showPhoto, onPress, onMenu, onHide, ...row }: Props) {
  const { s } = useSettings().i18n;
  const { avatar } = useTextScale();
  return (
    <ListRow
      {...row}
      testID="person-row"
      leading={showPhoto && <Avatar person={person} size={avatar(44)} showPhoto />}
      title={name}
      onPress={() => onPress(person.id)}
      onMenu={() => onMenu(person)}
      swipe={{ label: s.hide, onPress: () => onHide(person.id) }}
    />
  );
});
