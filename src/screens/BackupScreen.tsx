import type { File } from 'expo-file-system';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { countMissingPhotos, createBackup, discardOpened, discardPicked, openBackup, pickBackup, type OpenedBackup } from '../backup/files.ts';
import { BackupError, type MarkedPeople } from '../backup/format.ts';
import { lastBackupAt, recordBackup } from '../backup/lastBackup.ts';
import { MIN_PASSPHRASE } from '../backup/sealed.ts';
import { useAddData } from '../backup/useAddData.ts';
import { useReplaceData } from '../backup/useReplaceData.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { readMarkedPeople } from '../contacts/readStoredPeople.ts';
import { diffDays, localToday } from '../domain/date/index.ts';
import { sameRecord } from '../domain/anniversaries/index.ts';
import { readSettings } from '../settings/readSettings.ts';
import type { Settings } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, InputRow, LinkRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { shareFile } from '../ui/shareFile.ts';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 自動の修正や大文字を止め、入力を隠す */
const SECRET = { secureTextEntry: true, autoCapitalize: 'none', autoCorrect: false, autoComplete: 'off', textContentType: 'none' } as const;

type Busy = Readonly<{ task: 'create' | 'open'; done: number; total: number }>;

/** 記念日・写真・設定を1つのファイルに書き出し、そこから戻す。 */
export function BackupScreen() {
  const theme = useTheme();
  const { space } = useTextScale();
  const { i18n } = useSettings();
  const { s } = i18n;
  const { anniversaries } = useAnniversaries();
  const addData = useAddData();
  const replaceData = useReplaceData();
  const [busy, setBusy] = useState<Busy>();
  const [opened, setOpened] = useState<OpenedBackup>();
  const [encrypts, setEncrypts] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [repeated, setRepeated] = useState('');
  /** 選んだが、まだパスフレーズを入れていないファイル */
  const [locked, setLocked] = useState<File>();
  const [answer, setAnswer] = useState('');
  const [last, setLast] = useState(lastBackupAt);
  const shown = useRef(true);
  const picked = useRef<File>(undefined);
  /** 選んだファイルの写しを替える。前の写しは消す */
  const keepPicked = (file: File | undefined) => {
    if (picked.current && picked.current !== file) discardPicked(picked.current);
    picked.current = file;
    setLocked(file);
    setAnswer('');
  };
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
      discardOpened();
      if (picked.current) discardPicked(picked.current);
    };
  }, []);

  const stored = anniversaries.status === 'ready' ? anniversaries : { events: [], people: [], records: [] };
  const { events } = stored;
  const existing = new Set(events.map((e) => e.id));
  const added = opened?.backup.anniversaries.filter((e) => !existing.has(e.id)) ?? [];
  const addedPeople = opened?.backup.localPeople.filter((p) => !stored.people.some(({ id }) => id === p.id)) ?? [];
  const addedRecords = opened?.backup.records.filter((r) => !stored.records.some((now) => sameRecord(now, r))) ?? [];
  const unreadable = anniversaries.status === 'ready' ? anniversaries.unreadable : [];
  const unreadablePeople = anniversaries.status === 'ready' ? anniversaries.unreadablePeople : [];
  /** 足すと、アプリ内にある読み取れない内容と入れ替わるもの */
  const overwritten = added.filter((e) => unreadable.includes(e.id)).length + addedPeople.filter((p) => unreadablePeople.includes(p.id)).length;

  const run = async <T,>(task: Busy['task'], action: (onProgress: (done: number, total: number) => void) => Promise<T>): Promise<T> => {
    setBusy({ task, done: 0, total: 0 });
    try {
      return await action((done, total) => { if (shown.current) setBusy({ task, done, total }); });
    } finally {
      if (shown.current) setBusy(undefined);
    }
  };

  const tooShort = passphrase.length < MIN_PASSPHRASE;
  const canCreate = !encrypts || (!tooShort && passphrase === repeated);
  const onCreate = () => {
    const missing = countMissingPhotos([...events, ...stored.records]);
    if (missing === 0) {
      void create();
      return;
    }
    Alert.alert(s.photosMissingTitle(missing), s.photosMissingBody, [
      { text: s.cancel, style: 'cancel' },
      { text: s.createAnyway, onPress: () => void create() },
    ]);
  };
  const create = async () => {
    let saved: Readonly<{ settings: Settings; people: MarkedPeople }>;
    try {
      if (anniversaries.status !== 'ready') throw new Error('Anniversaries are not available');
      // 画面の値は、読めなかったときに既定値になっている。空のまま書き出さないよう、保存した内容を読む。
      saved = { settings: readSettings(), people: readMarkedPeople() };
    } catch {
      Alert.alert(s.backupFailed, s.backupUnreadBody);
      return;
    }
    let file: File;
    try {
      file = await run('create', (onProgress) => createBackup({
        selection: false, anniversaries: events, localPeople: stored.people, records: stored.records, ...saved,
      }, encrypts ? passphrase : undefined, onProgress));
    } catch {
      if (shown.current) Alert.alert(s.backupFailed, s.backupFailedBody);
      return;
    }
    // 保存先での失敗は、iOS が知らせる。
    if (!shown.current || !await shareFile(file.uri)) return;
    recordBackup();
    if (!shown.current) return;
    setLast(lastBackupAt());
    setPassphrase('');
    setRepeated('');
  };

  const onOpen = async () => {
    setOpened(undefined);
    try {
      const file = await pickBackup();
      if (file && shown.current) await open(file, undefined);
      else if (file) discardPicked(file);
    } catch {
      if (shown.current) Alert.alert(s.openBackupFailed, s.backupFailedBody);
    }
  };
  const open = async (file: File, key: string | undefined) => {
    try {
      const next = await run('open', (onProgress) => openBackup(file, key, onProgress));
      if (shown.current) {
        keepPicked(undefined);
        setOpened(next);
      } else discardOpened();
    } catch (error) {
      const problem = error instanceof BackupError ? error.problem : undefined;
      const retry = problem === 'locked' || problem === 'passphrase';
      if (!shown.current) {
        if (retry) discardPicked(file);
        return;
      }
      keepPicked(retry ? file : undefined);
      // 初めて選んだときは、入力欄を出すだけにする。
      if (problem !== 'locked') Alert.alert(s.openBackupFailed, error instanceof BackupError ? s.backupProblems[error.problem] : s.backupFailedBody);
    }
  };

  const finish = (title: string, body?: string) => {
    setOpened(undefined);
    discardOpened();
    Alert.alert(title, body);
  };
  const onAdd = ({ backup, photos }: OpenedBackup) => {
    const add = () => {
      if (addData({ events: added, people: addedPeople, records: addedRecords }, backup.people, photos)) finish(s.restored);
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
  const onReplace = ({ backup, photos }: OpenedBackup) => Alert.alert(s.replaceTitle, s.replaceBody(events.length + unreadable.length, stored.records.length, stored.people.length + unreadablePeople.length), [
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
  const { today } = useContacts();
  return (
    <>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group title={s.createBackupTitle} footer={[encrypts ? s.encryptedNote : s.backupNote, unreadable.length > 0 && s.backupUnreadable(unreadable.length), unreadablePeople.length > 0 && s.backupUnreadablePeople(unreadablePeople.length)].filter(Boolean).join('\n')}>
          <ValueRow
            label={s.lastBackup}
            value={last ? s.sinceBackup(Math.max(0, diffDays(localToday(() => last), today))) : s.neverBackedUp}
            note={last && i18n.fullDate(localToday(() => last))}
          />
          <SwitchRow label={s.encryptBackup} value={encrypts} onChange={setEncrypts} />
          {encrypts && (
            <InputRow
              {...SECRET} name={s.passphrase} placeholder={s.passphrase} value={passphrase} onChangeText={setPassphrase}
              note={passphrase !== '' && tooShort ? s.passphraseTooShort(MIN_PASSPHRASE) : undefined}
            />
          )}
          {encrypts && (
            <InputRow
              {...SECRET} name={s.repeatPassphrase} placeholder={s.repeatPassphrase} value={repeated} onChangeText={setRepeated}
              error={repeated !== '' && repeated !== passphrase ? s.passphrasesDiffer : undefined}
            />
          )}
          {busy?.task === 'create'
            ? <ValueRow label={s.creatingBackup} value={progress} />
            : <LinkRow label={s.createBackup} onPress={() => { if (busy) return; if (canCreate) onCreate(); else Alert.alert(s.passphraseNeeded, tooShort ? s.passphraseTooShort(MIN_PASSPHRASE) : s.passphrasesDiffer); }} />}
        </Group>
        <Group title={s.restoreTitle} footer={opened ? undefined : s.restoreNote}>
          {busy?.task === 'open'
            ? <ValueRow label={s.checkingBackup} value={progress} />
            : <LinkRow label={s.openBackup} onPress={() => { if (!busy) void onOpen(); }} />}
        </Group>
        {locked && busy?.task !== 'open' && (
          <Group title={s.encryptedBackup} footer={s.enterPassphraseNote}>
            <InputRow {...SECRET} name={s.passphrase} placeholder={s.passphrase} value={answer} onChangeText={setAnswer} />
            {answer !== '' && <LinkRow label={s.unlockBackup} onPress={() => { if (!busy) void open(locked, answer); }} />}
          </Group>
        )}
        {opened && createdAt && (
          <>
            <Group title={opened.backup.selection ? s.selectionContents : s.backupContents} footer={s.backupIsReadable}>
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
            {!opened.backup.selection && (
              <Group footer={s.replaceNote}>
                <LinkRow destructive label={s.replaceAll} onPress={() => onReplace(opened)} />
              </Group>
            )}
          </>
        )}
      </ScrollView>
      <Stack.Screen options={{ title: s.backup }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
