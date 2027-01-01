import { File } from 'expo-file-system';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { countMissingPhotos, createBackup, createExportFile } from '../backup/files.ts';
import { EMPTY_CONTENT } from '../backup/useReplaceData.ts';
import { selectionContent } from '../backup/selection.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { toCalendarFile } from '../share/calendarFile.ts';
import { AnniversaryMissing } from '../ui/AnniversaryMissing.tsx';
import { Group, LinkRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { shareFile } from '../ui/shareFile.ts';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 選んだ記念日だけを、カレンダーか Annivell で読み込めるファイルにして渡す。経路の ids は、コンマで区切った記念日の ID。 */
export function AnniversaryExportScreen() {
  const { ids = '' } = useLocalSearchParams<{ ids?: string }>();
  const router = useRouter();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy: policy }, i18n: { s } } = useSettings();
  const theme = useTheme();
  const { space } = useTextScale();
  const [labels, setLabels] = useState(false);
  const [notes, setNotes] = useState(false);
  const [photos, setPhotos] = useState(false);
  const [records, setRecords] = useState(false);
  const [busy, setBusy] = useState(false);

  const chosen = new Set(ids.split(','));
  const stored = anniversaries.status === 'ready' ? anniversaries : undefined;
  const events = stored?.events.filter((e) => chosen.has(e.id)) ?? [];
  if (!stored || events.length === 0) return <AnniversaryMissing />;

  const run = async (create: () => Promise<File>) => {
    if (busy) return;
    setBusy(true);
    try {
      const file = await create();
      if (await shareFile(file.uri)) router.back();
    } catch {
      Alert.alert(s.exportFailed, s.backupFailedBody);
    } finally {
      setBusy(false);
    }
  };
  const onCalendar = () => run(async () => createExportFile('ics', toCalendarFile(events, { notes, policy, now: new Date() })));
  const onAnnivell = () => {
    const content = selectionContent(events, stored.records, { labels, notes, photos, records });
    const create = () => void run(() => createBackup({ ...EMPTY_CONTENT, selection: true, ...content }, undefined, () => {}));
    const missing = countMissingPhotos([...content.anniversaries, ...content.records]);
    if (missing === 0) {
      create();
      return;
    }
    Alert.alert(s.photosMissingTitle(missing), s.photosMissingBody, [
      { text: s.cancel, style: 'cancel' },
      { text: s.createAnyway, onPress: create },
    ]);
  };
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24) }]}
      >
        <Group footer={s.handOverNote}>
          {events.map(({ id, title, countLabel }) => <ValueRow key={id} label={title} value={labels ? countLabel : ''} />)}
        </Group>
        <Group title={s.handOverContents}>
          <SwitchRow label={s.note} value={notes} onChange={setNotes} />
        </Group>
        {busy ? <Group><ValueRow label={s.preparing} value="" /></Group> : (
          <>
            <Group title={s.forCalendars} footer={s.calendarFileNote}><LinkRow label={s.shareCalendarFile} onPress={() => void onCalendar()} /></Group>
            <Group title={s.forAnnivell} footer={s.annivellFileNote}>
              {events.some(({ countLabel }) => countLabel !== '') && <SwitchRow label={s.countLabel} value={labels} onChange={setLabels} />}
              <SwitchRow label={s.photo} value={photos} onChange={setPhotos} />
              <SwitchRow label={s.yearlyRecords} value={records} onChange={setRecords} />
              <LinkRow label={s.shareAnnivellFile} onPress={onAnnivell} />
            </Group>
          </>
        )}
      </ScrollView>
      <Stack.Screen options={{ title: s.handOverTitle }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{s.close}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
