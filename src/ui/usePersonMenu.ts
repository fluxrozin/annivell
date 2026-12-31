import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import type { Person } from '../domain/people/index.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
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
  const { favoritePeople, setPersonFavorite } = useMarkedPeople();
  const hide = useHidePeople();
  const { mutedPeople, setPersonMuted } = useNotifications();
  return useCallback((person) => {
    const { id } = person;
    const favorite = favoritePeople.has(id);
    const muted = mutedPeople.has(id);
    showMenu(personName(person, preferNickname, s), [
      { label: favorite ? s.removeFavorite : s.addFavorite, onSelect: () => setPersonFavorite(id, !favorite) },
      { label: s.add, onSelect: () => router.push({ pathname: edit, params: { personId: id } }) },
      ...(notifies ? [{ label: muted ? s.turnOnNotice : s.turnOffNotice, onSelect: () => setPersonMuted(id, !muted) }] : []),
      { label: s.hideFromLists, onSelect: () => hide(id) },
    ]);
  }, [router, showMenu, edit, preferNickname, notifies, s, favoritePeople, setPersonFavorite, hide, mutedPeople, setPersonMuted]);
}
