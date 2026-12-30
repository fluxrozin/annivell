import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { useTheme } from './theme.ts';

/** 各タブの中の画面遷移。開き方を変える画面だけ children に書く。 */
export function TabStack({ children }: { children?: ReactNode }) {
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
    >
      {children}
    </Stack>
  );
}
