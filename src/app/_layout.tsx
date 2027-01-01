import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnniversariesProvider } from '../anniversaries/AnniversariesProvider.tsx';
import { ContactsProvider } from '../contacts/ContactsProvider.tsx';
import { MarkedPeopleProvider } from '../contacts/MarkedPeopleProvider.tsx';
import { PeopleProvider } from '../contacts/PeopleProvider.tsx';
import { NotificationsProvider, useOpenFromNotification } from '../notifications/NotificationsProvider.tsx';
import { SettingsProvider, useSettings } from '../settings/SettingsProvider.tsx';
import { ActionMenuProvider } from '../ui/ActionMenu.tsx';
import { TabBarVisibilityProvider, useTabBarHidden, useTabBarOverDark } from '../ui/TabBarVisibility.tsx';
import { UndoProvider } from '../ui/UndoBar.tsx';
import { themeOf } from '../ui/palette.ts';
import { useTheme } from '../ui/theme.ts';
import { WidgetUpdater } from '../widget/WidgetUpdater.tsx';

export { ErrorScreen as ErrorBoundary } from '../ui/ErrorScreen.tsx';

export default function RootLayout() {
  return (
    <SettingsProvider>
      <ContactsProvider>
        <AnniversariesProvider>
          <PeopleProvider><MarkedPeopleProvider>
            <NotificationsProvider>
              <WidgetUpdater />
              <StatusBar style="auto" />
              {/* 一覧の行のスワイプに要る。 */}
              <GestureHandlerRootView>
                <ActionMenuProvider>
                  <UndoProvider><TabBarVisibilityProvider><Tabs /></TabBarVisibilityProvider></UndoProvider>
                </ActionMenuProvider>
              </GestureHandlerRootView>
            </NotificationsProvider>
          </MarkedPeopleProvider></PeopleProvider>
        </AnniversariesProvider>
      </ContactsProvider>
    </SettingsProvider>
  );
}

function Tabs() {
  useOpenFromNotification();
  const { settings: { accentColor }, i18n: { s } } = useSettings();
  const theme = useTheme();
  const hidden = useTabBarHidden();
  const tint = useTabBarOverDark() ? themeOf(accentColor, 'dark').accent : theme.accent;
  const base = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  // 見出しやタブバーなど、ナビゲーション側の色もライト/ダークに合わせる。
  const navigationTheme = useMemo(() => ({
    ...base,
    colors: { ...base.colors, primary: theme.accent, background: theme.background, card: theme.background, text: theme.text, border: theme.separator },
  }), [base, theme]);
  return (
    <ThemeProvider value={navigationTheme}>
      <NativeTabs tintColor={tint} hidden={hidden}>
        <NativeTabs.Trigger name="(birthdays)">
          <NativeTabs.Trigger.Icon sf="gift" />
          <NativeTabs.Trigger.Label>{s.birthdays}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="birthdates">
          <NativeTabs.Trigger.Icon sf="person.2" />
          <NativeTabs.Trigger.Label>{s.birthdates}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="anniversaries">
          <NativeTabs.Trigger.Icon sf="heart" />
          <NativeTabs.Trigger.Label>{s.anniversaries}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="settings">
          <NativeTabs.Trigger.Icon sf="gearshape" />
          <NativeTabs.Trigger.Label>{s.settings}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    </ThemeProvider>
  );
}
