import type { File } from 'expo-file-system';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { createBackup, discardOpened, openBackup, pickBackup, type OpenedBackup } from '../backup/files.ts';
import { BackupError } from '../backup/format.ts';
import { useReplaceData } from '../backup/useReplaceData.ts';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { localToday } from '../domain/date/index.ts';
import { sameRecord } from '../domain/anniversaries/index.ts';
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
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const { anniversaries, restore } = useAnniversaries();
  const { favoritePeople, hiddenPeople, selfId, growthPeople, unluckyPeople } = useMarkedPeople();
  const { mutedPeople, preparedMilestones } = useNotifications();
  const replaceData = useReplaceData();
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

  const stored = anniversaries.status === 'ready' ? anniversaries : { events: [], people: [], records: [] };
  const { events } = stored;
  const existing = new Set(events.map((e) => e.id));
  const added = opened?.backup.anniversaries.filter((e) => !existing.has(e.id)) ?? [];
  const addedPeople = opened?.backup.localPeople.filter((p) => !stored.people.some(({ id }) => id === p.id)) ?? [];
  const addedRecords = opened?.backup.records.filter((r) => !stored.records.some((now) => sameRecord(now, r))) ?? [];
  const unreadable = anniversaries.status === 'ready' ? anniversaries.unreadable : [];
  /** 足すと、アプリ内にある読み取れない内容と入れ替わるもの */
  const overwritten = added.filter((e) => unreadable.includes(e.id)).length;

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
        anniversaries: events, localPeople: stored.people, records: stored.records, settings,
        people: { favorite: [...favoritePeople], hidden: [...hiddenPeople], muted: [...mutedPeople],
          growth: [...growthPeople], unluckyMen: [...unluckyPeople.men], unluckyWomen: [...unluckyPeople.women], prepared: [...preparedMilestones], self: selfId },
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
    const add = () => {
      if (restore({ events: added, people: addedPeople, records: addedRecords }, photos, false)) finish(s.restored);
      else Alert.alert(s.restoreFailed, s.restoreFailedBody);
    };
    if (overwritten === 0) {
      add();
      return;
    }
    Alert.alert(s.overwriteUnreadableTitle(overwritten), s.overwriteUnreadableBody, [
      { text: s.cancel, style: 'cancel' },
      { text: s.replace, style: 'destructive', onPress: add },
    ]);
  };
  const onReplace = ({ backup, photos }: OpenedBackup) => Alert.alert(s.replaceTitle, s.replaceBody(events.length + unreadable.length), [
    { text: s.cancel, style: 'cancel' },
    {
      text: s.replace, style: 'destructive',
      onPress: () => {
        const result = replaceData(backup, photos);
        if (result === 'done') finish(s.restored);
        else if (result === 'partial') finish(s.settingsNotRestored, s.settingsNotRestoredBody);
        else Alert.alert(s.restoreFailed, s.restoreFailedBody);
      },
    },
  ]);

  const progress = busy && busy.total > 0 ? `${busy.done} / ${busy.total}` : '';
  const createdAt = opened?.backup.createdAt;
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group title={s.createBackupTitle} footer={[s.backupNote, unreadable.length > 0 && s.backupUnreadable(unreadable.length)].filter(Boolean).join('\n')}>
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
              <ValueRow label={s.notOnThisPhone} value={s.itemCount(added.length - overwritten)} />
              {overwritten > 0 && <ValueRow label={s.unreadableOnThisPhone} value={s.itemCount(overwritten)} />}
              {addedPeople.length > 0 && <ValueRow label={s.peopleNotOnThisPhone} value={s.peopleCount(addedPeople.length)} />}
              {addedRecords.length > 0 && <ValueRow label={s.recordsNotOnThisPhone} value={s.itemCount(addedRecords.length)} />}
            </Group>
            {added.length + addedPeople.length + addedRecords.length > 0 && (
              <Group footer={s.addFromBackupNote}>
                <LinkRow label={s.addFromBackup} onPress={() => onAdd(opened)} />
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
