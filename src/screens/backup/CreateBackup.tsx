import type { File } from 'expo-file-system';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useAnniversaries } from '../../anniversaries/AnniversariesProvider.tsx';
import { countMissingPhotos, createBackup } from '../../backup/files.ts';
import { lastBackupAt, recordBackup } from '../../backup/lastBackup.ts';
import { MIN_PASSPHRASE } from '../../backup/sealed.ts';
import { useContacts } from '../../contacts/ContactsProvider.tsx';
import { readMarkedPeople } from '../../contacts/readStoredPeople.ts';
import { diffDays, localToday } from '../../domain/date/index.ts';
import type { MarkedPeople } from '../../domain/people/index.ts';
import { readSettings } from '../../settings/readSettings.ts';
import type { Settings } from '../../settings/settings.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { Group, InputRow, LinkRow, SwitchRow, ValueRow } from '../../ui/Rows.tsx';
import { shareFile } from '../../ui/shareFile.ts';
import { SECRET } from './secretInput.ts';
import type { BackupTask } from './useBackupTask.ts';

/** 記念日・写真・設定を1つのファイルに書き出す。 */
export function CreateBackup({ task: { busy, progress, run, isShown } }: { task: BackupTask }) {
  const { i18n } = useSettings();
  const { s } = i18n;
  const { today } = useContacts();
  const { anniversaries } = useAnniversaries();
  const [encrypts, setEncrypts] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [repeated, setRepeated] = useState('');
  const [last, setLast] = useState(lastBackupAt);
  const stored = anniversaries.status === 'ready' ? anniversaries : { events: [], people: [], records: [] };
  const { events } = stored;
  const unreadable = anniversaries.status === 'ready' ? anniversaries.unreadable : [];
  const unreadablePeople = anniversaries.status === 'ready' ? anniversaries.unreadablePeople : [];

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
      if (isShown()) Alert.alert(s.backupFailed, s.backupFailedBody);
      return;
    }
    // 保存先での失敗は、iOS が知らせる。
    if (!isShown() || !await shareFile(file.uri)) return;
    recordBackup();
    if (!isShown()) return;
    setLast(lastBackupAt());
    setPassphrase('');
    setRepeated('');
  };

  return (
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
  );
}
