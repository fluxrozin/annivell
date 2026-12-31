import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useLocalSearchParams, useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { usePhotoPicker } from '../anniversaries/usePhotoPicker.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useLinkedPerson } from '../contacts/useLinkedPerson.ts';
import { draftOf, newDraft, normalizeTags, parseDraft, tagsOf, withNewDate, type Draft } from '../domain/anniversaries/index.ts';
import { civilDate, diffDays, nextOccurrences, type CivilDate } from '../domain/date/index.ts';
import { defaultBackground, randomBackground } from '../domain/photo/background.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryBackdrop } from '../ui/AnniversaryBackdrop.tsx';
import { captionOf, headline, occurrencesText } from '../ui/anniversaryText.ts';
import { BackgroundPicker } from '../ui/BackgroundPicker.tsx';
import { confirmDeleteAnniversary } from '../ui/confirmDelete.ts';
import { daysUntilText, personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { PersonPicker } from '../ui/PersonPicker.tsx';
import { PhotoAdjuster } from '../ui/PhotoAdjuster.tsx';
import { ControlRow, Group, InputRow, LinkRow, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { TagPicker } from '../ui/TagPicker.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';

// 標準の日付選択は古い日付をユリウス暦で扱うため、グレゴリオ暦だけの範囲に絞る。
const MIN_DATE = toLocalNoon(civilDate(1600, 1, 1));
const MAX_DATE = toLocalNoon(civilDate(2999, 12, 31));

/** 背景の見本の高さ。形は画面に合わせる。 */
const PREVIEW_HEIGHT = 240;

/** 夏時間の切り替えで日付がずれないよう、正午にする。 */
function toLocalNoon({ year, month, day }: CivilDate): Date {
  return new Date(year, month - 1, day, 12);
}

/** 新規登録と編集で共通。id があれば編集。新規登録では、personId の人物を関連付けた状態で始められる。 */
export function AnniversaryEditScreen() {
  const { id, personId = '' } = useLocalSearchParams<{ id?: string; personId?: string }>();
  const { anniversaries } = useAnniversaries();
  const { today } = useContacts();
  const { s } = useSettings().i18n;
  // 編集中に一覧が変わっても、入力を保つ。
  const [initial] = useState((): Draft | undefined => {
    if (id === undefined) return { ...newDraft(today), background: randomBackground(), personId };
    const event = anniversaries.status === 'ready' ? anniversaries.events.find((e) => e.id === id) : undefined;
    return event && draftOf(event);
  });
  if (!initial) return <Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} />;
  return <Editor id={id} initial={initial} today={today} />;
}

function Editor({ id, initial, today }: { id: string | undefined; initial: Draft; today: CivilDate }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { hasAnniversaryList } = useTabPaths();
  const { anniversaries, save, remove } = useAnniversaries();
  const { settings: { leapDayPolicy, notifyAnniversaries, preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const [draft, setDraft] = useState(initial);
  const window = useWindowDimensions();
  const [leaving, setLeaving] = useState(false);
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));

  const parsed = parseDraft(draft);
  const errors = 'errors' in parsed ? parsed.errors : [];
  const dirty = (Object.keys(initial) as (keyof Draft)[]).some((key) =>
    (key === 'tags' ? normalizeTags(draft.tags).join('\n') !== initial.tags.join('\n') : draft[key] !== initial[key]));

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

  // 保存済みの記念日では、日付を変えても節目の設定を保つ。
  const changeDate = (date: CivilDate) => (id === undefined
    ? setDraft((current) => withNewDate(current, date, today))
    : change({ date }));
  const photo = photoUri(draft.photo, 'full');
  const background = draft.background ?? defaultBackground(id ?? '');
  const [adjusting, setAdjusting] = useState<Pick<Draft, 'photo' | 'photoFraming'>>();
  const adjustingUri = adjusting && photoUri(adjusting.photo, 'full');
  const onPickPhoto = usePhotoPicker((picked) => setAdjusting({ photo: picked, photoFraming: null }));
  const person = useLinkedPerson(draft.personId);
  const usedTags = useMemo(() => (anniversaries.status === 'ready' ? tagsOf(anniversaries.events) : []), [anniversaries]);
  const [choosingPerson, setChoosingPerson] = useState(false);
  const onSave = () => {
    if (!('content' in parsed)) return;
    if (!save(parsed.content, id)) {
      Alert.alert(s.saveFailed);
      return;
    }
    leave(() => router.back());
  };
  /** 消した記念日の画面を残さず、記念日の一覧か、開いた元の人物の画面まで戻る。 */
  const closeDeleted = () => {
    if (hasAnniversaryList) {
      router.dismissTo('/anniversaries');
      return;
    }
    const routes = navigation.getState()?.routes ?? [];
    const origin = Math.max(0, routes.findIndex((route) => route.name === 'person/[id]'));
    router.dismiss(Math.max(1, routes.length - 1 - origin));
  };
  const onDelete = (target: string) => confirmDeleteAnniversary(s, () => {
    if (remove(target)) leave(closeDeleted);
    else Alert.alert(s.deleteFailed);
  });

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
          <ControlRow label={s.date}>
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
          </ControlRow>
        </Group>

        <Group footer={s.linkPersonNote}>
          {person === undefined
            ? <LinkRow label={s.choosePerson} onPress={() => setChoosingPerson(true)} />
            : (
              <NavigationRow
                label={s.person}
                value={person === 'loading' ? s.loading : person === 'missing' ? s.personUnavailable : personName(person, preferNickname, s)}
                onPress={() => setChoosingPerson(true)}
              />
            )}
          {person !== undefined && <LinkRow destructive label={s.removePerson} onPress={() => change({ personId: '' })} />}
        </Group>

        <TagPicker known={usedTags} tags={draft.tags} newTag={draft.newTag} onChange={change} />

        <Group>
          <SwitchRow label={s.favorite} value={draft.favorite} onChange={(favorite) => change({ favorite })} />
          {notifyAnniversaries && <SwitchRow label={s.notify} value={draft.notify} onChange={(notify) => change({ notify })} />}
        </Group>

        <Group title={s.displayFormat} footer={s.includeStartNote}>
          <SwitchRow
            label={s.includeStart} value={draft.countStartMode === 'oneBased'}
            onChange={(on) => change({ countStartMode: on ? 'oneBased' : 'zeroBased' })}
          />
          <SwitchRow label={s.showYears} value={draft.years} onChange={(years) => change({ years })} />
          <SwitchRow label={s.showMonths} value={draft.months} onChange={(months) => change({ months })} />
          <SwitchRow label={s.showWeeks} value={draft.weeks} onChange={(weeks) => change({ weeks })} />
          {event && <ValueRow label={s.preview} value={headline(event, today, leapDayPolicy, s)} note={i18n.fullDate(event.date)} />}
        </Group>

        <Group title={s.background}>
          {event && (
            <View accessible accessibilityRole="image" accessibilityLabel={photo === undefined ? s.colors[background] : s.photo} style={styles.preview}>
              <View style={styles.previewFrame}>
                <AnniversaryBackdrop event={{ ...event, background }} width={PREVIEW_HEIGHT * (window.width / window.height)} height={PREVIEW_HEIGHT} />
              </View>
            </View>
          )}
          {photo === undefined && <BackgroundPicker value={background} onChange={(name) => change({ background: name })} />}
          {photo !== undefined && <LinkRow label={s.adjustPhoto} onPress={() => setAdjusting({ photo: draft.photo, photoFraming: draft.photoFraming })} />}
          <LinkRow label={photo === undefined ? s.choosePhoto : s.changePhoto} onPress={() => void onPickPhoto()} />
          {photo !== undefined && <LinkRow destructive label={s.removePhoto} onPress={() => change({ photo: '', photoFraming: null })} />}
        </Group>

        <Group title={s.targets} footer={s.targetsNote}>
          <SwitchRow label={s.yearly} value={draft.yearly} onChange={(yearly) => change({ yearly })} />
          <InputRow
            label={s.dayInterval} name={`${s.dayInterval}, ${s.dayIntervalUnit}`} unit={s.dayIntervalUnit} placeholder={s.dayIntervalNone} keyboardType="number-pad"
            value={draft.dayInterval} onChangeText={(dayInterval) => change({ dayInterval })}
            error={errors.includes('dayInterval') ? s.invalidDays : undefined}
          />
          <InputRow
            label={s.exactDays} name={s.exactDays} placeholder={s.exactDaysExample} keyboardType="numbers-and-punctuation"
            value={draft.exactDays} onChangeText={(exactDays) => change({ exactDays })}
            error={errors.includes('exactDays') ? s.invalidDays : undefined}
          />
          {next && nextName !== undefined &&
            <ValueRow label={s.nextTarget} value={nextName} note={`${i18n.fullDate(next.date)} · ${daysUntilText(next.daysUntil, s)}`} />}
        </Group>

        <Group title={s.note}>
          <InputRow name={s.note} multiline value={draft.note} onChangeText={(note) => change({ note })} />
        </Group>

        {id !== undefined && <Group><LinkRow destructive label={s.deleteAnniversary} onPress={() => onDelete(id)} /></Group>}
      </ScrollView>
      {adjusting && adjustingUri !== undefined && (
        <PhotoAdjuster
          uri={adjustingUri}
          framing={adjusting.photoFraming}
          caption={event && captionOf({ ...event, title: draft.title.trim() }, today, leapDayPolicy, i18n)}
          onCancel={() => setAdjusting(undefined)}
          onDone={(photoFraming) => {
            change({ photo: adjusting.photo, photoFraming });
            setAdjusting(undefined);
          }}
        />
      )}
      {choosingPerson && (
        <PersonPicker
          onCancel={() => setChoosingPerson(false)}
          onPick={(picked) => {
            change({ personId: picked });
            setChoosingPerson(false);
          }}
        />
      )}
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

const styles = StyleSheet.create({ content: { padding: 16 }, preview: { alignItems: 'center', paddingTop: 12, paddingBottom: 4 }, previewFrame: { borderRadius: 12, overflow: 'hidden' } });
