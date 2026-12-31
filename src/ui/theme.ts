import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { themeOf, type Theme } from './palette.ts';

export function useTheme(): Theme {
  const { accentColor } = useSettings().settings;
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return useMemo(() => themeOf(accentColor, scheme), [accentColor, scheme]);
}
