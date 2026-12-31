import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { usePhotoPicker } from '../anniversaries/usePhotoPicker.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { parseRecordYear, recordsOf, type RecordOwner, type YearRecord } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { DateRow } from '../ui/DateRow.tsx';
import { FramedPhoto } from '../ui/FramedPhoto.tsx';
import { PhotoAdjuster } from '../ui/PhotoAdjuster.tsx';
import { Group, InputRow, LinkRow, SwitchRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useDiscardGuard } from '../ui/useDiscardGuard.ts';
import { useTextScale } from '../ui/useTextScale.ts';

const PREVIEW_HEIGHT = 320;
const NO_RECORDS: readonly YearRecord[] = [];

type Draft = Omit<YearRecord, 'owner' | 'year'> & Readonly<{ year: string }>;

/** 1年ごとの記録の登録と編集。経路の year があれば編集。写真は記念日の記録にだけ付ける。 */
export function RecordEditScreen() {
  const { kind, ownerId, year: editing } = useLocalSearchParams<{ kind: RecordOwner['kind']; ownerId: string; year?: string }>();
  const owner: RecordOwner = { kind, id: ownerId };
  const router = useRouter();
  const { anniversaries, saveRecord, removeRecord } = useAnniversaries();
  const { today } = useContacts();
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const window = useWindowDimensions();

  const records = recordsOf(anniversaries.status === 'ready' ? anniversaries.records : NO_RECORDS, owner);
  const previousYear = editing === undefined ? undefined : Number(editing);
  // 編集中に一覧が変わっても、入力を保つ。
  const [initial] = useState((): Draft => {
    const saved = records.find((r) => r.year === previousYear);
    if (saved) return { ...saved, year: String(saved.year) };
    let year = today.year;
    while (records.some((r) => r.year === year)) year -= 1;
    return { year: String(year), note: '', photo: '', photoFraming: null, takenOn: null };
  });
  const [draft, setDraft] = useState(initial);
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));
  const leave = useDiscardGuard((Object.keys(initial) as (keyof Draft)[]).some((key) => draft[key] !== initial[key]));

  const [adjusting, setAdjusting] = useState<Pick<Draft, 'photo' | 'photoFraming'>>();
  const adjustingUri = adjusting && photoUri(adjusting.photo, 'full');
  const onPickPhoto = usePhotoPicker((picked) => setAdjusting({ photo: picked, photoFraming: null }));
  const photo = photoUri(draft.photo, 'full');

  const year = parseRecordYear(draft.year);
  const taken = year !== previousYear && records.some((r) => r.year === year);
  const note = draft.note.trim();
  const canSave = year !== undefined && !taken && (note !== '' || draft.photo !== '');
  const onSave = () => {
    if (!canSave) return;
    const { photo: name, photoFraming, takenOn } = draft;
    const record = { owner, year, note, photo: name, photoFraming, takenOn: name === '' ? null : takenOn };
    if (saveRecord(record, previousYear)) leave(() => router.back());
    else Alert.alert(s.saveFailed);
  };
  const onDelete = (target: number) => Alert.alert(s.deleteRecordTitle, s.deleteBody, [
    { text: s.cancel, style: 'cancel' },
    {
      text: s.delete, style: 'destructive',
      onPress: () => {
        if (removeRecord(owner, target)) leave(() => router.back());
        else Alert.alert(s.deleteFailed);
      },
    },
  ]);

  return (
    <>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group>
          <InputRow
            label={s.recordYear} name={s.recordYear} keyboardType="number-pad" value={draft.year} onChangeText={(text) => change({ year: text })}
            error={year === undefined ? s.invalidYear : taken ? s.recordYearTaken : undefined}
          />
        </Group>
        <Group title={s.recordNote}>
          <InputRow
            name={s.recordNote} multiline placeholder={kind === 'person' ? s.recordPersonExample : s.recordAnniversaryExample}
            value={draft.note} onChangeText={(text) => change({ note: text })}
          />
        </Group>
        {kind === 'anniversary' && (
          <Group title={s.photo}>
            {photo !== undefined && (
              <View accessible accessibilityRole="image" accessibilityLabel={s.photo} style={styles.preview}>
                <FramedPhoto
                  uri={photo} framing={draft.photoFraming} width={PREVIEW_HEIGHT * (window.width / window.height)} height={PREVIEW_HEIGHT} borderRadius={12}
                />
              </View>
            )}
            {photo !== undefined && <LinkRow label={s.adjustPhoto} onPress={() => setAdjusting({ photo: draft.photo, photoFraming: draft.photoFraming })} />}
            <LinkRow label={photo === undefined ? s.choosePhoto : s.changePhoto} onPress={() => void onPickPhoto()} />
            {draft.photo !== '' && <SwitchRow label={s.hasTakenOn} value={draft.takenOn !== null} onChange={(on) => change({ takenOn: on ? today : null })} />}
            {draft.photo !== '' && draft.takenOn && <DateRow label={s.takenOn} value={draft.takenOn} max={today} onChange={(takenOn) => change({ takenOn })} />}
            {draft.photo !== '' && <LinkRow destructive label={s.removePhoto} onPress={() => change({ photo: '', photoFraming: null, takenOn: null })} />}
          </Group>
        )}
        {previousYear !== undefined && <Group><LinkRow destructive label={s.deleteRecord} onPress={() => onDelete(previousYear)} /></Group>}
      </ScrollView>
      {adjusting && adjustingUri !== undefined && (
        <PhotoAdjuster
          uri={adjustingUri}
          framing={adjusting.photoFraming}
          caption={undefined}
          onCancel={() => setAdjusting(undefined)}
          onDone={(photoFraming) => {
            // 別の写真に替えたら、前の写真の撮影日は残さない。
            change({ photo: adjusting.photo, photoFraming, ...(adjusting.photo === draft.photo ? {} : { takenOn: null }) });
            setAdjusting(undefined);
          }}
        />
      )}
      <Stack.Screen options={{ title: previousYear === undefined ? s.newRecord : s.editRecord }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{s.cancel}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={!canSave} onPress={onSave}>{s.save}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 }, preview: { alignItems: 'center', paddingVertical: 12 } });
