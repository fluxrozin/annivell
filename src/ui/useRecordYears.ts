import { useMemo } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { recordsOf, recordYears, type RecordOwner } from '../domain/anniversaries/index.ts';
import type { BirthDate } from '../domain/date/index.ts';

/** 記録を付けられる年と、その年に何歳・何周年かを数える起点の日。 */
export function useRecordYears({ kind, id }: RecordOwner, editing?: number): Readonly<{ years: readonly number[]; start: BirthDate | undefined }> {
  const { anniversaries } = useAnniversaries();
  const { everyone } = usePeople();
  const { today } = useContacts();
  const start: BirthDate | undefined = kind === 'person'
    ? everyone.find((p) => p.id === id)?.birth
    : anniversaries.status === 'ready' ? anniversaries.events.find((e) => e.id === id)?.date : undefined;
  const records = anniversaries.status === 'ready' ? anniversaries.records : undefined;
  const years = useMemo(
    () => recordYears(recordsOf(records ?? [], { kind, id }).map((r) => r.year), start?.year, today.year, editing),
    [records, kind, id, start?.year, today.year, editing],
  );
  return { years, start };
}
