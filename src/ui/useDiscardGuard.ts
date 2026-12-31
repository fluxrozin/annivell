import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';

/** 変更があるまま画面を閉じようとしたら、破棄してよいか確かめる。保存や削除の後は、返した関数を通して確かめずに閉じる。 */
export function useDiscardGuard(dirty: boolean): (go: () => void) => void {
  const { s } = useSettings().i18n;
  const [leaving, setLeaving] = useState(false);
  const allowLeaving = usePreventRemove(dirty && !leaving, ({ repeat }) => {
    Alert.alert(s.discardTitle, undefined, [
      { text: s.keepEditing, style: 'cancel' },
      { text: s.discard, style: 'destructive', onPress: () => { setLeaving(true); repeat(); } },
    ]);
  });
  return (go) => {
    setLeaving(true);
    allowLeaving();
    go();
  };
}
