import { Stack, useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { discardBackups } from '../backup/files.ts';
import { lastBackupAt } from '../backup/lastBackup.ts';
import { EMPTY_CONTENT, useReplaceData } from '../backup/useReplaceData.ts';
import { useContacts, type ContactsState } from '../contacts/ContactsProvider.tsx';
import { useListedPeople, useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { useLinkedPeople } from '../contacts/useLinkedPeople.ts';
import { useMissingPeople } from '../contacts/useMissingPeople.ts';
import { diffDays, localToday } from '../domain/date/index.ts';
import type { Strings } from '../i18n/strings.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { anyNotice, usesWidgets, type Appearance } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AccentPicker } from '../ui/AccentPicker.tsx';
import { personName } from '../ui/format.ts';
import { PersonPicker } from '../ui/PersonPicker.tsx';
import { ChoiceRow, Group, LinkRow, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { useWidgetUpdateStatus } from '../widget/updateStatus.ts';

export function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { space } = useTextScale();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { contacts, requestAccess, today } = useContacts();
  useIsFocused(); // バックアップの画面から戻ったときに、経過日数を読み直す
  const last = lastBackupAt();
  const { hidden } = useListedPeople();
  const { permission, failed } = useNotifications();
  const { failed: widgetsFailed } = useWidgetUpdateStatus();
  const { selfId, setSelfId } = useMarkedPeople();
  const [self] = useLinkedPeople(selfId === '' ? [] : [selfId]);
  const missing = useMissingPeople();
  const [choosingSelf, setChoosingSelf] = useState(false);
  const { anniversaries } = useAnniversaries();
  const replaceData = useReplaceData();
  const onErase = () => Alert.alert(s.eraseTitle, s.eraseBody(anniversaries.status === 'ready' ? anniversaries.events.length + anniversaries.unreadable.length : 0), [
    { text: s.cancel, style: 'cancel' },
    {
      text: s.erase, style: 'destructive',
      onPress: () => {
        const result = replaceData(EMPTY_CONTENT);
        if (result === 'failed') {
          Alert.alert(s.deleteFailed, s.eraseFailedBody);
          return;
        }
        discardBackups();
        if (result === 'done') Alert.alert(s.erased);
        else Alert.alert(s.settingsNotErased, s.settingsNotErasedBody);
      },
    },
  ]);
  const appearances: [Appearance, string][] = [['system', s.followDevice], ['light', s.light], ['dark', s.dark]];

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        {/* はじめはオフで、気づかないと使われないものを先に置く。 */}
        <Group>
          <NavigationRow
            label={s.notifications}
            // オンでも、iOS が許可していなければ届かない。
            value={failed ? s.notUpdated : !anyNotice(settings) ? s.off : permission === 'granted' || permission === 'unknown' ? s.on : s.accessDenied}
            onPress={() => router.push('/settings/notifications')}
          />
          <NavigationRow label={s.widgets} value={widgetsFailed ? s.notUpdated : usesWidgets(settings) ? s.on : s.off} onPress={() => router.push('/settings/widgets')} />
        </Group>

        <Group title={s.self} footer={s.selfNote}>
          {self
            ? (
              <NavigationRow
                label={s.person}
                value={self.person === 'loading' ? s.loading : self.person === 'missing' ? s.personUnavailable : personName(self.person, settings.preferNickname, s)}
                onPress={() => setChoosingSelf(true)}
              />
            )
            : <LinkRow label={s.chooseSelf} onPress={() => setChoosingSelf(true)} />}
          {self && <LinkRow destructive label={s.clearSelf} onPress={() => setSelfId('')} />}
        </Group>

        <Group title={s.birthdays}>
          <SwitchRow label={s.showPhotos} value={settings.showContactPhotos} onChange={(showContactPhotos) => update({ showContactPhotos })} />
          <SwitchRow label={s.preferNickname} value={settings.preferNickname} onChange={(preferNickname) => update({ preferNickname })} />
          <SwitchRow label={s.showContactLists} value={settings.showContactLists} onChange={(showContactLists) => update({ showContactLists })} />
          <NavigationRow label={s.contactCheck} onPress={() => router.push('/settings/check')} />
          <NavigationRow label={s.personItems} onPress={() => router.push('/settings/person')} />
          <NavigationRow
            label={s.hiddenPeople}
            {...(contacts.status === 'ready' ? { value: s.peopleCount(hidden.length) } : {})}
            onPress={() => router.push('/settings/hidden')}
          />
          {missing.length > 0 &&
            <NavigationRow label={s.missingPeople} value={s.peopleCount(missing.length)} onPress={() => router.push('/settings/missing')} />}
        </Group>

        <Group title={s.leapDay}>
          <ChoiceRow label={s.leapDayFeb28} selected={settings.leapDayPolicy === 'feb28'} onPress={() => update({ leapDayPolicy: 'feb28' })} />
          <ChoiceRow label={s.leapDayMar1} selected={settings.leapDayPolicy === 'mar1'} onPress={() => update({ leapDayPolicy: 'mar1' })} />
        </Group>

        {i18n.japaneseCustoms && (
          <Group title={s.anniversaries} footer={s.memorialServicesNote}>
            <SwitchRow label={s.showMemorialServices} value={settings.showMemorialServices} onChange={(showMemorialServices) => update({ showMemorialServices })} />
          </Group>
        )}

        <Group title={s.contactsAccess} footer={contacts.status === 'ready' && contacts.limited ? s.limitedNote : undefined}>
          <ValueRow label={s.accessStatus} value={accessText(contacts, s)} />
          {contacts.status === 'undetermined'
            ? <LinkRow label={s.allowContacts} onPress={() => void requestAccess()} />
            // 許可範囲も設定アプリで変える。Contact.presentAccessPicker() は iOS の不具合により
            // 実機で空白の画面になる: https://github.com/expo/expo/issues/46977
            : <LinkRow label={s.openSettings} onPress={() => void Linking.openSettings()} />}
        </Group>

        <Group title={s.language} footer={s.languageNote}>
          <LinkRow label={s.openSettings} onPress={() => void Linking.openSettings()} />
        </Group>

        <Group title={s.appearance}>
          {appearances.map(([appearance, text]) => (
            <ChoiceRow key={appearance} label={text} selected={settings.appearance === appearance} onPress={() => update({ appearance })} />
          ))}
        </Group>

        <Group title={s.accentColor}><AccentPicker /></Group>

        <Group title={s.data} footer={s.eraseNote}>
          <NavigationRow label={s.backup} value={last ? s.sinceBackup(Math.max(0, diffDays(localToday(() => last), today))) : s.neverBackedUp} onPress={() => router.push('/settings/backup')} />
          <LinkRow destructive label={s.eraseAll} onPress={onErase} />
        </Group>

        <Group><NavigationRow label={s.about} onPress={() => router.push('/settings/about')} /></Group>
      </ScrollView>
      {choosingSelf && (
        <PersonPicker
          title={s.chooseSelf}
          onCancel={() => setChoosingSelf(false)}
          onPick={({ id }) => {
            setSelfId(id);
            setChoosingSelf(false);
          }}
        />
      )}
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
