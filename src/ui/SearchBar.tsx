import { Stack } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';

export function SearchBar({ placeholder, onChange }: { placeholder: string; onChange: (text: string) => void }) {
  const { s } = useSettings().i18n;
  return (
    <Stack.SearchBar
      placeholder={placeholder}
      cancelButtonText={s.cancel}
      autoCapitalize="none"
      hideWhenScrolling={false}
      // 選択中にタブバーを隠しても、画面の下へ移らないようにする。
      placement="stacked"
      obscureBackground={false}
      onChangeText={(e) => onChange(e.nativeEvent.text)}
      onCancelButtonPress={() => onChange('')}
    />
  );
}
