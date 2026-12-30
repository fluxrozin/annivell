import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import {
  defaultCountKind, DISPLAY_FORMATS, draftOf, newDraft, parseDraft, withKind, type CountKind, type Draft,
} from '../domain/anniversaries/index.ts';
import { civilDate, diffDays, nextOccurrences, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { headline, occurrencesText } from '../ui/anniversaryText.ts';
import { daysUntilText } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { ChoiceRow, Group, InputRow, LinkRow, Segments, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

// 標準の日付選択は古い日付をユリウス暦で扱うため、グレゴリオ暦だけの範囲に絞る。
const MIN_DATE = toLocalNoon(civilDate(1600, 1, 1));
const MAX_DATE = toLocalNoon(civilDate(2999, 12, 31));

/** 夏時間の切り替えで日付がずれないよう、正午にする。 */
function toLocalNoon({ year, month, day }: CivilDate): Date {
  return new Date(year, month - 1, day, 12);
}

/** 新規登録と編集で共通。id があれば編集。 */
export function AnniversaryEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { anniversaries } = useAnniversaries();
  const { today } = useContacts();
  const { s } = useSettings().i18n;
  // 編集中に一覧が変わっても、入力を保つ。
  const [initial] = useState((): Draft | undefined => {
    if (id === undefined) return newDraft(today);
    const event = anniversaries.status === 'ready' ? anniversaries.events.find((e) => e.id === id) : undefined;
    return event && draftOf(event);
  });
  if (!initial) return <Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} />;
  return <Editor id={id} initial={initial} today={today} />;
}

function Editor({ id, initial, today }: { id: string | undefined; initial: Draft; today: CivilDate }) {
  const router = useRouter();
  const { save, remove } = useAnniversaries();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const [draft, setDraft] = useState(initial);
  const [kindChosen, setKindChosen] = useState(id !== undefined);
  const [leaving, setLeaving] = useState(false);
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));

  const parsed = parseDraft(draft);
  const errors = 'errors' in parsed ? parsed.errors : [];
  const dirty = (Object.keys(initial) as (keyof Draft)[]).some((key) => draft[key] !== initial[key]);

  const allowLeaving = usePreventRemove(dirty && !leaving, ({ repeat }) => {
    Alert.alert(s.discardTitle, undefined, [
      { text: s.keepEditing, style: 'cancel' },
      { text: s.discard, style: 'destructive', onPress: () => { setLeaving(true); repeat(); } },
    ]);
  });
  const leave = (go: () => void) => {
    setLeaving(true);
    allowLeaving();
    go();
  };

  const changeDate = (date: CivilDate) => setDraft((current) => {
    const next = { ...current, date };
    // 種類を自分で選ぶまでは、日付に合わせて初期値を変える。
    return kindChosen ? next : withKind(next, defaultCountKind(date, today));
  });
  const changeKind = (kind: CountKind) => {
    setKindChosen(true);
    setDraft((current) => withKind(current, kind));
  };
  const onSave = () => {
    if (!('content' in parsed)) return;
    if (save(parsed.content, id)) leave(() => router.back());
    else Alert.alert(s.saveFailed);
  };
  const onDelete = (target: string) => Alert.alert(s.deleteTitle, s.deleteBody, [
    { text: s.cancel, style: 'cancel' },
    {
      text: s.delete, style: 'destructive',
      onPress: () => {
        if (remove(target)) leave(() => router.dismissTo('/anniversaries'));
        else Alert.alert(s.deleteFailed);
      },
    },
  ]);

  // 題名や節目が入力途中でも、日付と数え方の見え方は確かめられるようにする。
  const preview = parseDraft({
    ...draft, title: draft.title.trim() || '-',
    ...(errors.includes('dayInterval') ? { dayInterval: '' } : {}), ...(errors.includes('exactDays') ? { exactDays: '' } : {}),
  });
  const event = 'content' in preview ? { ...preview.content, id: '' } : undefined;
  const targets = event ? nextOccurrences(event, today, leapDayPolicy).filter((o) => o.kind !== 'eventDate') : [];
  const next = targets[0];
  const nextName = event && next
    && occurrencesText(targets.filter((o) => diffDays(o.date, next.date) === 0), event, s);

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
          <InputRow name={s.title} placeholder={s.titlePlaceholder} value={draft.title} onChangeText={(title) => change({ title })} returnKeyType="done" />
          <View style={[styles.date, { paddingVertical: space(8) }]}>
            <Text style={[styles.label, { color: theme.text }]}>{s.date}</Text>
            <DateTimePicker
              accessibilityLabel={s.date}
              mode="date"
              display="compact"
              locale={i18n.locale}
              accentColor={theme.accent}
              minimumDate={MIN_DATE}
              maximumDate={MAX_DATE}
              value={toLocalNoon(draft.date)}
              onValueChange={(_, date) => changeDate(civilDate(date.getFullYear(), date.getMonth() + 1, date.getDate()))}
            />
          </View>
          {event && <ValueRow label={s.preview} value={headline(event, today, leapDayPolicy, s)} note={i18n.fullDate(event.date)} />}
          {next && nextName !== undefined &&
            <ValueRow label={s.nextTarget} value={nextName} note={`${i18n.fullDate(next.date)} · ${daysUntilText(next.daysUntil, s)}`} />}
        </Group>

        <Section title={s.kind} note={draft.countKind === 'ongoing' ? s.ongoingNote : s.scheduledNote}>
          <Segments options={[['ongoing', s.ongoing], ['scheduled', s.scheduled]]} value={draft.countKind} onChange={changeKind} />
        </Section>

        <Group title={s.targets}>
          <SwitchRow label={s.yearly} value={draft.yearly} onChange={(yearly) => change({ yearly })} />
          <InputRow
            label={s.dayInterval} name={s.dayInterval} placeholder={s.dayIntervalNone} keyboardType="number-pad"
            value={draft.dayInterval} onChangeText={(dayInterval) => change({ dayInterval })}
            error={errors.includes('dayInterval') ? s.invalidDays : undefined}
          />
          <InputRow
            label={s.exactDays} name={s.exactDays} placeholder={s.exactDaysExample} keyboardType="numbers-and-punctuation"
            value={draft.exactDays} onChangeText={(exactDays) => change({ exactDays })}
            error={errors.includes('exactDays') ? s.invalidDays : undefined}
          />
        </Group>

        <Section title={s.countStart} note={s.countStartNote}>
          <Segments
            options={[['zeroBased', s.zeroBased], ['oneBased', s.oneBased]]}
            value={draft.countStartMode}
            onChange={(countStartMode) => change({ countStartMode })}
          />
        </Section>

        <Group title={s.displayFormat}>
          {DISPLAY_FORMATS.map((format) => (
            <ChoiceRow
              key={format} label={s.formats[format]} selected={draft.displayFormat === format}
              onPress={() => change({ displayFormat: format })}
            />
          ))}
        </Group>

        <Group title={s.note}>
          <InputRow name={s.note} multiline value={draft.note} onChangeText={(note) => change({ note })} />
        </Group>

        {id !== undefined && <Group><LinkRow destructive label={s.deleteAnniversary} onPress={() => onDelete(id)} /></Group>}
      </ScrollView>
      <Stack.Screen options={{ title: id === undefined ? s.newAnniversary : s.editAnniversary }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{s.cancel}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={errors.length > 0} onPress={onSave}>{s.save}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

/** 枠を持たない部品に、見出しと説明を添える。 */
function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <View style={{ gap: space(8) }}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: theme.secondary }]}>{title}</Text>
      {children}
      <Text style={[styles.sectionNote, { color: theme.secondary }]}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  date: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  label: { fontSize: 17 },
  sectionTitle: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  sectionNote: { fontSize: 14, lineHeight: 20, paddingHorizontal: 16 },
});
