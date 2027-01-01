import { useLinkedPeople } from '../../contacts/useLinkedPeople.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { personName } from '../../ui/format.ts';
import { Group, LinkRow, RemovableRow } from '../../ui/Rows.tsx';

/** 記念日に付けた人。 */
export function LinkedPeopleGroup({ personIds, onChange, onChoose }: Readonly<{
  personIds: readonly string[];
  onChange: (personIds: readonly string[]) => void;
  /** 足す人を選ぶ画面を開く */
  onChoose: () => void;
}>) {
  const { settings: { preferNickname }, i18n: { s } } = useSettings();
  const people = useLinkedPeople(personIds);
  return (
    <Group title={s.linkedPeople}>
      {people.map(({ id, person }) => {
        const name = person === 'loading' ? s.loading : person === 'missing' ? s.personUnavailable : personName(person, preferNickname, s);
        return (
          <RemovableRow
            key={id} label={name} removeLabel={s.removePersonNamed(name)}
            onRemove={() => onChange(personIds.filter((p) => p !== id))}
          />
        );
      })}
      <LinkRow label={s.choosePerson} onPress={onChoose} />
    </Group>
  );
}
