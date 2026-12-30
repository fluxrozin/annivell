import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import type { Person } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Button } from './Button.tsx';
import { Message } from './Message.tsx';
import { SectionedList, type Section } from './SectionedList.tsx';

type Props<Item> = Readonly<{
  sections: readonly Section<Item>[];
  renderItem: (item: Item) => ReactElement;
}>;

/** 権限がない・誕生日がない・検索結果がない、を区別して表示する人物一覧。 */
export function PeopleList<Item extends { person: Person }>({ sections, renderItem }: Props<Item>) {
  const { contacts, reload, requestAccess } = useContacts();
  const { s } = useSettings().i18n;
  const openSettings = () => void Linking.openSettings();

  switch (contacts.status) {
    case 'loading':
      return <Message title={s.loading} />;
    case 'undetermined':
      return (
        <Message title={s.permissionTitle} body={s.permissionBody}>
          <Button title={s.allowContacts} onPress={() => void requestAccess()} />
        </Message>
      );
    case 'denied':
      return (
        <Message title={s.deniedTitle} body={s.deniedBody}>
          <Button title={s.openSettings} onPress={openSettings} />
        </Message>
      );
    case 'error':
      return (
        <Message title={s.errorTitle}>
          <Button title={s.retry} onPress={() => void reload()} />
        </Message>
      );
  }

  const { limited, people, unsupportedCount } = contacts;
  const empty = people.length === 0
    ? { title: s.emptyTitle, body: s.emptyBody }
    : { title: s.noResultsTitle, body: s.noResultsBody };

  return (
    <SectionedList
      sections={sections}
      keyOf={(item) => item.person.id}
      renderItem={renderItem}
      // 探している人がいない理由が、許可の範囲かもしれないときだけ知らせる。
      empty={{ ...empty, note: limited ? s.limitedNote : undefined }}
      footer={unsupportedCount > 0 ? s.unsupported(unsupportedCount) : undefined}
    />
  );
}
