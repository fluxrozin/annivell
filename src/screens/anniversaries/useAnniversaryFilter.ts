import { useMemo, useState } from 'react';

import { usePeople } from '../../contacts/PeopleProvider.tsx';
import { filterAnniversaries, tagsOf, type Anniversary, type AnniversaryFilter } from '../../domain/anniversaries/index.ts';
import { compareByName } from '../../domain/people/index.ts';

/** 記念日の一覧の絞り込み。shown は、条件に合う記念日。 */
export function useAnniversaryFilter(events: readonly Anniversary[]) {
  const { everyone } = usePeople();
  const [chosen, setFilter] = useState<AnniversaryFilter>({});
  const tags = useMemo(() => tagsOf(events), [events]);
  const people = useMemo(() => {
    const linked = new Set(events.flatMap((e) => e.personIds));
    return everyone.filter((p) => linked.has(p.id)).sort(compareByName);
  }, [events, everyone]);
  // 選んでいたタグや人物がなくなったら、その条件だけを外す。
  const favorite = chosen.favorite === true;
  const tag = tags.find((t) => t === chosen.tag);
  const chosenPerson = people.find((p) => p.id === chosen.personId);
  const personId = chosenPerson?.id;
  const filtering = favorite || tag !== undefined || personId !== undefined;
  const shown = useMemo(() => filterAnniversaries(events, { favorite, tag, personId }), [events, favorite, tag, personId]);
  return { shown, filtering, favorite, tag, tags, person: chosenPerson, people, setFilter };
}

export type AnniversaryFiltering = ReturnType<typeof useAnniversaryFilter>;
