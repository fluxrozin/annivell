import type { File } from 'expo-file-system';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { createBackup, discardOpened, openBackup, pickBackup, type OpenedBackup } from '../backup/files.ts';
import { BackupError } from '../backup/format.ts';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { localToday } from '../domain/date/index.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, LinkRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

type Busy = Readonly<{ task: 'create' | 'open'; done: number; total: number }>;

/** 記念日・写真・設定を1つのファイルに書き出し、そこから戻す。 */
export function BackupScreen() {
  const theme = useTheme();
  const { space } = useTextScale();
  const { settings, replace: replaceSettings, i18n } = useSettings();
  const { s } = i18n;
  const { anniversaries, restore } = useAnniversaries();
  const { favoritePeople, hiddenPeople, replaceMarkedPeople } = useMarkedPeople();
  const { mutedPeople, replaceMutedPeople } = useNotifications();
  const [busy, setBusy] = useState<Busy>();
  const [opened, setOpened] = useState<OpenedBackup>();
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
      discardOpened();
    };
  }, []);

  const events = anniversaries.status === 'ready' ? anniversaries.events : [];
  const existing = new Set(events.map((e) => e.id));
  const added = opened?.backup.anniversaries.filter((e) => !existing.has(e.id)) ?? [];

  const run = async <T,>(task: Busy['task'], action: (onProgress: (done: number, total: number) => void) => Promise<T>): Promise<T> => {
    setBusy({ task, done: 0, total: 0 });
    try {
      return await action((done, total) => { if (shown.current) setBusy({ task, done, total }); });
    } finally {
      if (shown.current) setBusy(undefined);
    }
  };

  const onCreate = async () => {
    let file: File;
    try {
      if (anniversaries.status !== 'ready') throw new Error('Anniversaries are not available');
      file = await run('create', (onProgress) => createBackup({
        anniversaries: events, settings, people: { favorite: [...favoritePeople], hidden: [...hiddenPeople], muted: [...mutedPeople] },
      }, onProgress));
    } catch {
      if (shown.current) Alert.alert(s.backupFailed, s.backupFailedBody);
      return;
    }
    // 保存先での失敗は、iOS が知らせる。
    if (shown.current) await Share.share({ url: file.uri }).catch(() => {});
  };

  const onOpen = async () => {
    setOpened(undefined);
    try {
      const file = await pickBackup();
      if (!file || !shown.current) return;
      const next = await run('open', (onProgress) => openBackup(file, onProgress));
      if (shown.current) setOpened(next);
      else discardOpened();
    } catch (error) {
      if (shown.current) Alert.alert(s.openBackupFailed, error instanceof BackupError ? s.backupProblems[error.problem] : s.backupFailedBody);
    }
  };

  const finish = (title: string, body?: string) => {
    setOpened(undefined);
    discardOpened();
    Alert.alert(title, body);
  };
  const onAdd = ({ photos }: OpenedBackup) => {
    if (restore(added, photos, false)) finish(s.restored);
    else Alert.alert(s.restoreFailed, s.restoreFailedBody);
  };
  const onReplace = ({ backup, photos }: OpenedBackup) => Alert.alert(s.replaceTitle, s.replaceBody(events.length), [
    { text: s.cancel, style: 'cancel' },
    {
      text: s.replace, style: 'destructive',
      onPress: () => {
        if (!restore(backup.anniversaries, photos, true)) {
          Alert.alert(s.restoreFailed, s.restoreFailedBody);
          return;
        }
        // 設定は記念日と保存場所が違い、まとめて元に戻せない。記念日が戻ってから書き、失敗したら知らせる。
        try {
          replaceMarkedPeople(backup.people.favorite, backup.people.hidden);
          replaceMutedPeople(backup.people.muted);
          replaceSettings(backup.settings);
        } catch {
          finish(s.settingsNotRestored, s.settingsNotRestoredBody);
          return;
        }
        finish(s.restored);
      },
    },
  ]);

  const progress = busy && busy.total > 0 ? `${busy.done} / ${busy.total}` : '';
  const createdAt = opened?.backup.createdAt;
  const unreadable = anniversaries.status === 'ready' ? anniversaries.unreadableCount : 0;
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group title={s.createBackupTitle} footer={[s.backupNote, unreadable > 0 && s.backupUnreadable(unreadable)].filter(Boolean).join('\n')}>
          {busy?.task === 'create'
            ? <ValueRow label={s.creatingBackup} value={progress} />
            : <LinkRow label={s.createBackup} onPress={() => { if (!busy) void onCreate(); }} />}
        </Group>
        <Group title={s.restoreTitle} footer={opened ? undefined : s.restoreNote}>
          {busy?.task === 'open'
            ? <ValueRow label={s.checkingBackup} value={progress} />
            : <LinkRow label={s.openBackup} onPress={() => { if (!busy) void onOpen(); }} />}
        </Group>
        {opened && createdAt && (
          <>
            <Group title={s.backupContents}>
              <ValueRow label={s.createdOn} value={i18n.fullDate(localToday(() => createdAt))} />
              <ValueRow label={s.anniversaries} value={s.itemCount(opened.backup.anniversaries.length)} />
              <ValueRow label={s.photos} value={s.photoCount(opened.photoCount)} />
              <ValueRow label={s.notOnThisPhone} value={s.itemCount(added.length)} />
            </Group>
            {added.length > 0 && (
              <Group footer={s.addFromBackupNote}>
                <LinkRow label={s.addFromBackup(added.length)} onPress={() => onAdd(opened)} />
              </Group>
            )}
            <Group footer={s.replaceNote}>
              <LinkRow destructive label={s.replaceAll} onPress={() => onReplace(opened)} />
            </Group>
          </>
        )}
      </ScrollView>
      <Stack.Screen options={{ title: s.backup }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
