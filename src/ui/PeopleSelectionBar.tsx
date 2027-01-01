import { Alert } from 'react-native';

import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { notifiesPeople } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { SelectionBar } from './SelectionBar.tsx';
import { useHidePeople } from './useHidePeople.ts';
import { useUnluckyMenu } from './useUnluckyMenu.ts';
import type { Selection } from './useSelection.ts';

/** 誕生日と生年月日の一覧で選んだ人への一括操作。 */
export function PeopleSelectionBar({ selection }: { selection: Selection }) {
  const { settings, i18n: { s, japaneseCustoms } } = useSettings();
  const { setPersonFavorite } = useMarkedPeople();
  const hidePeople = useHidePeople();
  const chooseUnlucky = useUnluckyMenu();
  const { setPersonMuted } = useNotifications();
  const ids = [...selection.selected];
  const apply = (mark: (ids: readonly string[], on: boolean) => void) => {
    mark(ids, true);
    selection.finish();
  };
  const hide = () => {
    hidePeople(ids);
    selection.finish();
  };
  const onHide = () => {
    if (ids.length === 1) {
      hide();
      return;
    }
    // まとめて通知も止まるので、2人以上なら確かめる。
    Alert.alert(s.hidePeopleTitle(ids.length), [selection.outOfSight > 0 && s.includesOutOfSight(selection.outOfSight), s.hiddenPersonNote].filter(Boolean).join('\n'), [
      { text: s.cancel, style: 'cancel' },
      { text: s.hideFromLists, onPress: hide },
    ]);
  };
  return (
    <SelectionBar
      disabled={ids.length === 0}
      actions={[
        { label: s.hide, description: s.hideFromLists, onPress: onHide },
        { label: s.favorite, description: s.addFavorite, onPress: () => apply(setPersonFavorite) },
        ...(notifiesPeople(settings) ? [{ label: s.mute, description: s.turnOffNotice, onPress: () => apply(setPersonMuted) }] : []),
        ...(japaneseCustoms ? [{ label: s.unlucky, description: s.chooseUnlucky, onPress: () => chooseUnlucky(ids, selection.finish) }] : []),
      ]}
    />
  );
}
