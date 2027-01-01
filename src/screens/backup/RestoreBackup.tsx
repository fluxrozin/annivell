import type { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { useAnniversaries } from '../../anniversaries/AnniversariesProvider.tsx';
import { discardOpened, discardPicked, openBackup, pickBackup, type OpenedBackup } from '../../backup/files.ts';
import { BackupError } from '../../backup/format.ts';
import { useAddData } from '../../backup/useAddData.ts';
import { useReplaceData } from '../../backup/useReplaceData.ts';
import { sameRecord } from '../../domain/anniversaries/index.ts';
import { localToday } from '../../domain/date/index.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { Group, InputRow, LinkRow, ValueRow } from '../../ui/Rows.tsx';
import { SECRET } from './secretInput.ts';
import type { BackupTask } from './useBackupTask.ts';

/** バックアップを開いて中身を確かめ、足すか、すべて置き換える。 */
export function RestoreBackup({ task: { busy, progress, run, isShown } }: { task: BackupTask }) {
  const { i18n } = useSettings();
  const { s } = i18n;
  const { anniversaries } = useAnniversaries();
  const addData = useAddData();
  const replaceData = useReplaceData();
  const [opened, setOpened] = useState<OpenedBackup>();
  /** 選んだが、まだパスフレーズを入れていないファイル */
  const [locked, setLocked] = useState<File>();
  const [answer, setAnswer] = useState('');
  const picked = useRef<File>(undefined);
  /** 選んだファイルの写しを替える。前の写しは消す */
  const keepPicked = (file: File | undefined) => {
    if (picked.current && picked.current !== file) discardPicked(picked.current);
    picked.current = file;
    setLocked(file);
    setAnswer('');
  };
  useEffect(() => () => {
    discardOpened();
    if (picked.current) discardPicked(picked.current);
  }, []);

  const stored = anniversaries.status === 'ready' ? anniversaries : { events: [], people: [], records: [] };
  const { events } = stored;
  const unreadable = anniversaries.status === 'ready' ? anniversaries.unreadable : [];
  const unreadablePeople = anniversaries.status === 'ready' ? anniversaries.unreadablePeople : [];
  const existing = new Set(events.map((e) => e.id));
  const added = opened?.backup.anniversaries.filter((e) => !existing.has(e.id)) ?? [];
  const addedPeople = opened?.backup.localPeople.filter((p) => !stored.people.some(({ id }) => id === p.id)) ?? [];
  const addedRecords = opened?.backup.records.filter((r) => !stored.records.some((now) => sameRecord(now, r))) ?? [];
  /** 足すと、アプリ内にある読み取れない内容と入れ替わるもの */
  const overwritten = added.filter((e) => unreadable.includes(e.id)).length + addedPeople.filter((p) => unreadablePeople.includes(p.id)).length;

  const onOpen = async () => {
    setOpened(undefined);
    try {
      const file = await pickBackup();
      if (file && isShown()) await open(file, undefined);
      else if (file) discardPicked(file);
    } catch {
      if (isShown()) Alert.alert(s.openBackupFailed, s.backupFailedBody);
    }
  };
  const open = async (file: File, key: string | undefined) => {
    try {
      const next = await run('open', (onProgress) => openBackup(file, key, onProgress));
      if (isShown()) {
        keepPicked(undefined);
        setOpened(next);
      } else discardOpened();
    } catch (error) {
      const problem = error instanceof BackupError ? error.problem : undefined;
      const retry = problem === 'locked' || problem === 'passphrase';
      if (!isShown()) {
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

  const createdAt = opened?.backup.createdAt;
  return (
    <>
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
    </>
  );
}
