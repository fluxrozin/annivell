import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { usePhotoPicker } from '../anniversaries/usePhotoPicker.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { recordsOf, type RecordOwner, type YearRecord } from '../domain/anniversaries/index.ts';
import { compareDates, dateInYear, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { DateRow } from '../ui/DateRow.tsx';
import { FramedPhoto } from '../ui/FramedPhoto.tsx';
import { PhotoAdjuster } from '../ui/PhotoAdjuster.tsx';
import { Group, InputRow, LinkRow, SwitchRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useDiscardGuard } from '../ui/useDiscardGuard.ts';
import { useRecordYears } from '../ui/useRecordYears.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { YearRow } from '../ui/YearRow.tsx';

const PREVIEW_HEIGHT = 320;
const NO_RECORDS: readonly YearRecord[] = [];

type Draft = Omit<YearRecord, 'owner'>;

/** 1年ごとの記録の登録と編集。経路の year があれば編集。写真は記念日の記録にだけ付ける。 */
export function RecordEditScreen() {
  const { kind, ownerId, year: editing } = useLocalSearchParams<{ kind: RecordOwner['kind']; ownerId: string; year?: string }>();
  const owner: RecordOwner = { kind, id: ownerId };
  const router = useRouter();
  const { anniversaries, saveRecord, removeRecord } = useAnniversaries();
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n: { s } } = useSettings();
  const theme = useTheme();
  const { space } = useTextScale();
  const window = useWindowDimensions();

  const records = recordsOf(anniversaries.status === 'ready' ? anniversaries.records : NO_RECORDS, owner);
  const previousYear = editing === undefined ? undefined : Number(editing);
  const { years, start } = useRecordYears(owner, previousYear);
  // 編集中に一覧が変わっても、入力を保つ。
  const [initial] = useState((): Draft => {
    const saved = records.find((r) => r.year === previousYear);
    if (saved) return saved;
    return { year: years[0] ?? today.year, note: '', photo: '', photoFraming: null, takenOn: null };
  });
  const [draft, setDraft] = useState(initial);
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));
  const leave = useDiscardGuard((Object.keys(initial) as (keyof Draft)[]).some((key) => draft[key] !== initial[key]));

  const [adjusting, setAdjusting] = useState<Pick<Draft, 'photo' | 'photoFraming'>>();
  const adjustingUri = adjusting && photoUri(adjusting.photo, 'full');
  const onPickPhoto = usePhotoPicker((picked) => setAdjusting({ photo: picked, photoFraming: null }));
  const photo = photoUri(draft.photo, 'full');

  const { year } = draft;
  const taken = year !== previousYear && records.some((r) => r.year === year);
  const note = draft.note.trim();
  const canSave = !taken && (note !== '' || draft.photo !== '');
  /** 「2024年 (9周年)」「2024年 (34歳)」。始まりの年と、起点の年がわからなければ年だけ */
  const memorial = anniversaries.status === 'ready' && anniversaries.events.some((e) => kind === 'anniversary' && e.id === ownerId && e.memorial);
  const yearLabel = (value: number) => {
    const count = start?.year === undefined ? 0 : value - start.year;
    if (count <= 0) return s.recordTitle(value);
    return s.recordYearWith(value, kind === 'person' ? s.turnedAge(count) : memorial ? s.years(count) : s.yearAnniversary(count));
  };
  /** 撮影日の初期値。過去の年なら、その年の記念日 */
  const suggestedDate = (): CivilDate => {
    if (!start || year === today.year) return today;
    const date = dateInYear(year, start.month, start.day, leapDayPolicy);
    return compareDates(date, today) > 0 ? today : date;
  };
  const onSave = () => {
    if (!canSave) {
      Alert.alert(s.cannotSaveYet, taken ? s.recordYearTaken : kind === 'person' ? s.recordNoteNeeded : s.recordContentNeeded);
      return;
    }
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
        <Group footer={taken ? s.recordYearTaken : undefined}>
          <YearRow
            label={s.recordYear} value={year} years={years} labelOf={yearLabel} initiallyOpen={previousYear === undefined}
            onChange={(picked) => change({ year: picked })}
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
            {draft.photo !== '' && <SwitchRow label={s.hasTakenOn} value={draft.takenOn !== null} onChange={(on) => change({ takenOn: on ? suggestedDate() : null })} />}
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
        <Stack.Toolbar.Button variant="done" onPress={onSave}>{s.save}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 }, preview: { alignItems: 'center', paddingVertical: 12 } });
