import { Stack, useRouter } from 'expo-router';
import { Linking, ScrollView, StyleSheet } from 'react-native';

import { useContacts, type ContactsState } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import type { LanguageMode } from '../i18n/i18n.ts';
import type { Strings } from '../i18n/strings.ts';
import type { Appearance } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AccentPicker } from '../ui/AccentPicker.tsx';
import { ChoiceRow, Group, LinkRow, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

export function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { space } = useTextScale();
  const { settings, update, i18n: { s } } = useSettings();
  const { contacts, requestAccess } = useContacts();
  const { hidden } = useListedPeople();
  // 言語名は、読めない言語を選んでしまっても戻せるように、それぞれの言語で書く。
  const languages: [LanguageMode, string][] = [['system', s.followDevice], ['ja', '日本語'], ['en', 'English']];
  const appearances: [Appearance, string][] = [['system', s.followDevice], ['light', s.light], ['dark', s.dark]];

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group title={s.language}>
          {languages.map(([mode, text]) => (
            <ChoiceRow key={mode} label={text} selected={settings.languageMode === mode} onPress={() => update({ languageMode: mode })} />
          ))}
        </Group>

        <Group title={s.appearance}>
          {appearances.map(([appearance, text]) => (
            <ChoiceRow key={appearance} label={text} selected={settings.appearance === appearance} onPress={() => update({ appearance })} />
          ))}
        </Group>

        <Group title={s.accentColor}><AccentPicker /></Group>

        <Group title={s.birthdays}>
          <SwitchRow label={s.showPhotos} value={settings.showContactPhotos} onChange={(showContactPhotos) => update({ showContactPhotos })} />
          <SwitchRow label={s.preferNickname} value={settings.preferNickname} onChange={(preferNickname) => update({ preferNickname })} />
          <NavigationRow label={s.personItems} onPress={() => router.push('/settings/person')} />
          <NavigationRow
            label={s.hiddenPeople}
            {...(contacts.status === 'ready' ? { value: s.peopleCount(hidden.length) } : {})}
            onPress={() => router.push('/settings/hidden')}
          />
        </Group>

        <Group>
          <NavigationRow
            label={s.notifications}
            value={settings.notifyBirthdays || settings.notifyAnniversaries ? s.on : s.off}
            onPress={() => router.push('/settings/notifications')}
          />
        </Group>

        <Group><NavigationRow label={s.backup} onPress={() => router.push('/settings/backup')} /></Group>

        <Group title={s.leapDay}>
          <ChoiceRow label={s.leapDayFeb28} selected={settings.leapDayPolicy === 'feb28'} onPress={() => update({ leapDayPolicy: 'feb28' })} />
          <ChoiceRow label={s.leapDayMar1} selected={settings.leapDayPolicy === 'mar1'} onPress={() => update({ leapDayPolicy: 'mar1' })} />
        </Group>

        <Group title={s.contactsAccess} footer={contacts.status === 'ready' && contacts.limited ? s.limitedNote : undefined}>
          <ValueRow label={s.accessStatus} value={accessText(contacts, s)} />
          {contacts.status === 'undetermined'
            ? <LinkRow label={s.allowContacts} onPress={() => void requestAccess()} />
            // 許可範囲も設定アプリで変える。Contact.presentAccessPicker() は iOS の不具合により
            // 実機で空白の画面になる: https://github.com/expo/expo/issues/46977
            : <LinkRow label={s.openSettings} onPress={() => void Linking.openSettings()} />}
        </Group>
      </ScrollView>
      <Stack.Screen options={{ title: s.settings }} />
    </>
  );
}

function accessText(contacts: ContactsState, s: Strings): string {
  switch (contacts.status) {
    case 'ready': return contacts.limited ? s.accessLimited : s.accessAll;
    case 'denied': return s.accessDenied;
    case 'undetermined': return s.accessUndetermined;
    case 'loading': return s.loading;
    case 'error': return s.errorTitle;
  }
}

const styles = StyleSheet.create({ content: { padding: 16 } });
