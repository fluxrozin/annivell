import { Alert } from 'react-native';

import { useAnniversaries } from '../../anniversaries/AnniversariesProvider.tsx';
import type { Anniversary } from '../../domain/anniversaries/index.ts';
import { notifiesEvents } from '../../settings/settings.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { confirmDeleteAnniversary } from '../../ui/confirmDelete.ts';
import { SelectionBar } from '../../ui/SelectionBar.tsx';
import type { Selection } from '../../ui/useSelection.ts';

/** 記念日の一覧で選んだものへの一括操作。 */
export function AnniversarySelectionBar({ events, selection, onHandOver }: Readonly<{
  events: readonly Anniversary[];
  selection: Selection;
  onHandOver: (ids: readonly string[]) => void;
}>) {
  const { saveAll, remove } = useAnniversaries();
  const { settings, i18n: { s } } = useSettings();
  const { selected } = selection;
  const chosenEvents = events.filter((e) => selected.has(e.id));
  // 選んだすべてに付いていれば、外す操作に替える。
  const allFavorite = chosenEvents.length > 0 && chosenEvents.every((e) => e.favorite);
  const allMuted = chosenEvents.length > 0 && chosenEvents.every((e) => !e.notify);
  const changeSelected = (part: Partial<Anniversary>) => {
    if (saveAll(chosenEvents.map((e) => ({ ...e, ...part })))) selection.finish();
    else Alert.alert(s.saveFailed);
  };
  const removeSelected = () => {
    if (remove([...selected])) selection.finish();
    else Alert.alert(s.deleteFailed);
  };
  return (
    <SelectionBar
      disabled={selected.size === 0}
      actions={[
        {
          label: s.delete, description: s.deleteAnniversary, destructive: true,
          onPress: () => confirmDeleteAnniversary(s, removeSelected, undefined, selected.size, selection.outOfSight),
        },
        {
          label: allFavorite ? s.unfavorite : s.favorite, description: allFavorite ? s.removeFavorite : s.addFavorite,
          onPress: () => changeSelected({ favorite: !allFavorite }),
        },
        ...(notifiesEvents(settings)
          ? [{
            label: allMuted ? s.unmute : s.mute, description: allMuted ? s.turnOnNotice : s.turnOffNotice,
            onPress: () => changeSelected({ notify: allMuted }),
          }] : []),
        { label: s.handOver, description: s.handOverTitle, onPress: () => { onHandOver([...selected]); selection.finish(); } },
      ]}
    />
  );
}
