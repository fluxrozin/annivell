import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import type { Person } from '../domain/people/index.ts';
import { notifiesPeople } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useActionMenu } from './ActionMenu.tsx';
import { personName } from './format.ts';
import { useHidePeople } from './useHidePeople.ts';
import { useTabPaths } from './useTabPaths.ts';

/** 誕生日と生年月日の一覧で、名前を長押ししたときのメニューを開く関数を返す。どれも人物の画面でもできる操作。 */
export function usePersonMenu(): (person: Person) => void {
  const router = useRouter();
  const showMenu = useActionMenu();
  const { edit } = useTabPaths();
  const { settings, i18n: { s } } = useSettings();
  const { preferNickname } = settings;
  const notifies = notifiesPeople(settings);
  const { marks, setMark } = useMarkedPeople();
  const hide = useHidePeople();
  return useCallback((person) => {
    const { id } = person;
    const favorite = marks.favorite.has(id);
    const muted = marks.muted.has(id);
    showMenu(personName(person, preferNickname, s), [
      { label: favorite ? s.removeFavorite : s.addFavorite, onSelect: () => setMark('favorite', id, !favorite) },
      { label: s.add, onSelect: () => router.push({ pathname: edit, params: { personId: id } }) },
      ...(notifies ? [{ label: muted ? s.turnOnNotice : s.turnOffNotice, onSelect: () => setMark('muted', id, !muted) }] : []),
      { label: s.hideFromLists, onSelect: () => hide(id) },
    ]);
  }, [router, showMenu, edit, preferNickname, notifies, s, marks, setMark, hide]);
}
