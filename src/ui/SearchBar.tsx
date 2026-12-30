import { Stack } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';

export function SearchBar({ onChange }: { onChange: (text: string) => void }) {
  const { s } = useSettings().i18n;
  return (
    <Stack.SearchBar
      placeholder={s.searchPlaceholder}
      cancelButtonText={s.cancel}
      autoCapitalize="none"
      hideWhenScrolling={false}
      obscureBackground={false}
      onChangeText={(e) => onChange(e.nativeEvent.text)}
      onCancelButtonPress={() => onChange('')}
    />
  );
}
