import { Stack } from 'expo-router';

import { useTheme } from './theme.ts';

/** 各タブの中の画面遷移。 */
export function TabStack() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        title: '', // 既定ではファイル名が出るため、各画面で指定するまで空にする
        headerTintColor: theme.accent,
        headerTitleStyle: { color: theme.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
