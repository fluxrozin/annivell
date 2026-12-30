import { Stack } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { useContacts, type ContactsState } from '../contacts/ContactsProvider.tsx';
import type { LanguageMode } from '../i18n/i18n.ts';
import type { Strings } from '../i18n/strings.ts';
import type { Appearance } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

export function SettingsScreen() {
  const theme = useTheme();
  const { space } = useTextScale();
  const { settings, update, i18n: { s } } = useSettings();
  const { contacts, requestAccess } = useContacts();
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

        <Group title={s.birthdays}>
          <View style={[styles.row, { paddingVertical: space(10) }]}>
            <Text style={[styles.label, { color: theme.text }]}>{s.showPhotos}</Text>
            <Switch
              accessibilityLabel={s.showPhotos}
              value={settings.showContactPhotos}
              onValueChange={(showContactPhotos) => update({ showContactPhotos })}
              trackColor={{ true: theme.accent }}
            />
          </View>
        </Group>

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

function ChoiceRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { paddingVertical: space(10) }, pressed && { backgroundColor: theme.separator }]}
    >
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      {selected && <Text accessibilityElementsHidden style={[styles.check, { color: theme.accent }]}>✓</Text>}
    </Pressable>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { paddingVertical: space(10) }, pressed && { backgroundColor: theme.separator }]}
    >
      <Text style={[styles.label, { color: theme.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16,
    paddingHorizontal: 16, minHeight: 48,
  },
  label: { flexShrink: 1, fontSize: 17 },
  check: { fontSize: 18, fontWeight: '700' },
});
