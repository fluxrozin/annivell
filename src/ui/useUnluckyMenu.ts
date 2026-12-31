import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useActionMenu } from './ActionMenu.tsx';

/** 厄年を男性と女性のどちらの年齢で数えるかを選ぶメニュー。選ぶと onDone を呼ぶ。 */
export function useUnluckyMenu(): (ids: readonly string[], onDone?: () => void) => void {
  const showMenu = useActionMenu();
  const { setPersonUnlucky } = useMarkedPeople();
  const { s } = useSettings().i18n;
  return (ids, onDone) => showMenu(s.chooseUnlucky, ([['men', s.unluckyKinds.men], ['women', s.unluckyKinds.women], [undefined, s.unluckyNone]] as const)
    .map(([kind, label]) => ({
      label,
      onSelect: () => {
        setPersonUnlucky(ids, kind);
        onDone?.();
      },
    })));
}
