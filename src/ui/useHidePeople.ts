import { useCallback } from 'react';

import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { personName } from './format.ts';
import { useUndo } from './UndoBar.tsx';

/** 人を一覧から隠し、すぐに戻せる知らせを出す関数を返す。 */
export function useHidePeople(): (ids: string | readonly string[]) => void {
  const { setPersonHidden } = useMarkedPeople();
  const { people } = usePeople();
  const { settings: { preferNickname }, i18n: { s } } = useSettings();
  const showUndo = useUndo();
  return useCallback((ids) => {
    const hidden = typeof ids === 'string' ? [ids] : ids;
    setPersonHidden(hidden, true);
    const only = hidden.length === 1 ? people.find(({ id }) => id === hidden[0]) : undefined;
    showUndo(only ? s.personHidden(personName(only, preferNickname, s)) : s.peopleHidden(hidden.length), () => setPersonHidden(hidden, false));
  }, [setPersonHidden, people, preferNickname, s, showUndo]);
}
