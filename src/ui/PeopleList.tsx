import type { ReactElement } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import type { Person } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { ContactsMessage } from './ContactsMessage.tsx';
import { SectionedList, type Section } from './SectionedList.tsx';

type Props<Item> = Readonly<{
  sections: readonly Section<Item>[];
  renderItem: (item: Item) => ReactElement;
  header?: ReactElement | undefined;
  selecting: boolean;
}>;

/** 権限がない・誕生日がない・検索結果がない、を区別して表示する人物一覧。 */
export function PeopleList<Item extends { person: Person }>({ sections, renderItem, header, selecting }: Props<Item>) {
  const { contacts } = useContacts();
  const { hidden } = useListedPeople();
  const { s } = useSettings().i18n;
  const { people } = usePeople();
  const { anniversaries } = useAnniversaries();
  const ready = contacts.status === 'ready';
  if (!ready && (contacts.status === 'loading' || people.length === 0)) {
    return <ContactsMessage status={contacts.status} permissionTitle={s.permissionTitle} deniedBody={s.deniedBody} />;
  }

  const limited = ready && contacts.limited;
  const unsupportedCount = ready ? contacts.unsupported.length : 0;
  const unreadable = anniversaries.status === 'ready' ? anniversaries.unreadablePeople.length : 0;
  const empty = people.length === 0
    ? { title: s.emptyTitle, body: s.emptyBody }
    : { title: s.noResultsTitle, body: s.noResultsBody };

  return (
    <SectionedList
      sections={sections}
      keyOf={(item) => item.person.id}
      renderItem={renderItem}
      header={header}
      selecting={selecting}
      // 探している人がいない理由が、許可の範囲や非表示の設定かもしれないときだけ知らせる。
      empty={{ ...empty, note: [limited && s.limitedNote, hidden.length > 0 && s.hiddenNote(hidden.length)].filter(Boolean).join('\n\n') || undefined }}
      footer={[!ready && s.contactsNotShown, unsupportedCount > 0 && s.unsupported(unsupportedCount), unreadable > 0 && s.unreadablePeople(unreadable)]
        .filter(Boolean).join('\n\n') || undefined}
    />
  );
}
