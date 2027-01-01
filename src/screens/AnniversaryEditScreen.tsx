import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { usePhotoPicker } from '../anniversaries/usePhotoPicker.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useLinkedPeople } from '../contacts/useLinkedPeople.ts';
import { draftOf, newDraft, normalizeTags, parseDraft, parseExactDays, tagsOf, withNewDate, type Draft } from '../domain/anniversaries/index.ts';
import { compareDates, diffDays, nextOccurrences, type CivilDate } from '../domain/date/index.ts';
import { defaultBackground, randomBackground } from '../domain/photo/background.ts';
import { notifiesEvents } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryMissing } from '../ui/AnniversaryMissing.tsx';
import { AnniversaryBackdrop } from '../ui/AnniversaryBackdrop.tsx';
import { captionOf, labeledHeadline, occurrencesText, periodText } from '../ui/anniversaryText.ts';
import { BackgroundPicker } from '../ui/BackgroundPicker.tsx';
import { confirmDeleteAnniversary } from '../ui/confirmDelete.ts';
import { DateRow } from '../ui/DateRow.tsx';
import { dismissCount } from '../ui/dismissCount.ts';
import { daysUntilText, joinNames, personName } from '../ui/format.ts';
import { PersonPicker } from '../ui/PersonPicker.tsx';
import { PhotoAdjuster } from '../ui/PhotoAdjuster.tsx';
import { Group, InputRow, LinkRow, RemovableRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { TagPicker } from '../ui/TagPicker.tsx';
import { useTheme } from '../ui/theme.ts';
import { useDiscardGuard } from '../ui/useDiscardGuard.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { YearlyRecords } from '../ui/YearlyRecords.tsx';

/** 背景の見本の高さ。形は画面に合わせる。 */
const PREVIEW_HEIGHT = 240;

/** 新規登録と編集で共通。id があれば編集。新規登録では、personId の人物を関連付けた状態で始められる。 */
export function AnniversaryEditScreen() {
  const { anniversaries } = useAnniversaries();
  // 読み込み直した後に、内容を入れて始める。
  return anniversaries.status === 'error' ? <AnniversaryMissing /> : <Loaded />;
}

function Loaded() {
  const { id, personId } = useLocalSearchParams<{ id?: string; personId?: string }>();
  const { anniversaries } = useAnniversaries();
  const { today } = useContacts();
  // 編集中に一覧が変わっても、入力を保つ。
  const [initial] = useState((): Draft | undefined => {
    if (id === undefined) return { ...newDraft(today), background: randomBackground(), personIds: personId === undefined ? [] : [personId] };
    const event = anniversaries.status === 'ready' ? anniversaries.events.find((e) => e.id === id) : undefined;
    return event && draftOf(event);
  });
  if (!initial) return <AnniversaryMissing />;
  return <Editor id={id} initial={initial} today={today} />;
}

function Editor({ id, initial, today }: { id: string | undefined; initial: Draft; today: CivilDate }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { hasAnniversaryList } = useTabPaths();
  const { anniversaries, save, remove } = useAnniversaries();
  const { settings, i18n } = useSettings();
  const { leapDayPolicy, preferNickname } = settings;
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const [draft, setDraft] = useState(initial);
  const window = useWindowDimensions();
  const change = (part: Partial<Draft>) => setDraft((current) => ({ ...current, ...part }));

  const parsed = parseDraft(draft);
  const errors = 'errors' in parsed ? parsed.errors : [];
  const dirty = (Object.keys(initial) as (keyof Draft)[]).some((key) =>
    (key === 'tags' ? normalizeTags(draft.tags).join('\n') !== initial.tags.join('\n')
      : key === 'personIds' ? draft.personIds.join('\n') !== initial.personIds.join('\n') : draft[key] !== initial[key]));

  const leave = useDiscardGuard(dirty);

  // 保存済みの記念日では、日付を変えても節目の設定を保つ。
  const changeDate = (date: CivilDate) => setDraft((current) => ({
    ...(id === undefined ? withNewDate(current, date, today) : { ...current, date }),
    endDate: current.endDate && compareDates(current.endDate, date) < 0 ? date : current.endDate,
  }));
  const photo = photoUri(draft.photo, 'full');
  const background = draft.background ?? defaultBackground(id ?? '');
  const [adjusting, setAdjusting] = useState<Pick<Draft, 'photo' | 'photoFraming'>>();
  const adjustingUri = adjusting && photoUri(adjusting.photo, 'full');
  const onPickPhoto = usePhotoPicker((picked) => setAdjusting({ photo: picked, photoFraming: null }));
  const people = useLinkedPeople(draft.personIds);
  const usedTags = useMemo(() => (anniversaries.status === 'ready' ? tagsOf(anniversaries.events) : []), [anniversaries]);
  const [choosingPerson, setChoosingPerson] = useState(false);
  const onSave = () => {
    if ('errors' in parsed) {
      const reasons = {
        title: s.titleNeeded, date: s.dateNeeded, endDate: s.dateNeeded,
        dayInterval: `${s.dayInterval}: ${s.invalidDays}`, exactDays: `${s.exactDays}: ${s.invalidDays}`,
      };
      Alert.alert(s.cannotSaveYet, [...new Set(parsed.errors.map((error) => reasons[error]))].join('\n'));
      return;
    }
    if (!save(parsed.content, id)) {
      Alert.alert(s.saveFailed);
      return;
    }
    leave(() => router.back());
  };
  /** 消した記念日の画面を残さず、記念日の一覧か、開いた元の画面（人物やカレンダー）まで戻る。 */
  const closeDeleted = (deleted: string) => {
    if (hasAnniversaryList) {
      router.dismissTo('/anniversaries');
      return;
    }
    router.dismiss(dismissCount(navigation.getState()?.routes ?? [], 'anniversary', deleted));
  };
  const onDelete = (target: string) => confirmDeleteAnniversary(s, () => {
    if (remove(target)) leave(() => closeDeleted(target));
    else Alert.alert(s.deleteFailed);
  });

  const exactDays = parseExactDays(draft.exactDays).filter((d) => d !== undefined);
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
        <Group footer={draft.endDate ? s.endDateNote : undefined}>
          <InputRow name={s.title} placeholder={s.titlePlaceholder} value={draft.title} onChangeText={(title) => change({ title })} returnKeyType="done" />
          <DateRow label={s.date} value={draft.date} onChange={changeDate} />
          <SwitchRow
            label={s.hasEndDate} value={draft.endDate !== null}
            onChange={(on) => change({ endDate: on ? (compareDates(draft.date, today) > 0 ? draft.date : today) : null })}
          />
          {draft.endDate && <DateRow label={s.endDate} value={draft.endDate} min={draft.date} onChange={(endDate) => change({ endDate })} />}
        </Group>

        <Group title={s.linkedPeople}>
          {people.map(({ id: personId, person }) => {
            const name = person === 'loading' ? s.loading : person === 'missing' ? s.personUnavailable : personName(person, preferNickname, s);
            return (
              <RemovableRow
                key={personId} label={name} removeLabel={s.removePersonNamed(name)}
                onRemove={() => change({ personIds: draft.personIds.filter((p) => p !== personId) })}
              />
            );
          })}
          <LinkRow label={s.choosePerson} onPress={() => setChoosingPerson(true)} />
        </Group>

        <Group footer={s.memorialNote}>
          <SwitchRow label={s.memorial} value={draft.memorial} onChange={(memorial) => change({ memorial })} />
        </Group>

        <TagPicker known={usedTags} tags={draft.tags} newTag={draft.newTag} onChange={change} />

        <Group>
          <SwitchRow label={s.isFavorite} value={draft.favorite} onChange={(favorite) => change({ favorite })} />
          {notifiesEvents(settings) && <SwitchRow label={s.notify} value={draft.notify} onChange={(notify) => change({ notify })} />}
        </Group>

        <Group title={s.displayFormat}>
          <SwitchRow
            label={s.includeStart} value={draft.countStartMode === 'oneBased'}
            onChange={(on) => change({ countStartMode: on ? 'oneBased' : 'zeroBased' })}
          />
          <InputRow label={s.countLabel} name={s.countLabel} placeholder={s.countLabelExample} value={draft.countLabel} onChangeText={(countLabel) => change({ countLabel })} returnKeyType="done" />
          <SwitchRow label={s.showYears} value={draft.years} onChange={(years) => change({ years })} />
          <SwitchRow label={s.showMonths} value={draft.months} onChange={(months) => change({ months })} />
          <SwitchRow label={s.showWeeks} value={draft.weeks} onChange={(weeks) => change({ weeks })} />
          {event && <ValueRow label={s.preview} value={labeledHeadline(event, today, leapDayPolicy, s)} note={periodText(event, today, i18n)} />}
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

        <Group title={s.targets}>
          <SwitchRow label={s.yearly} value={draft.yearly} onChange={(yearly) => change({ yearly })} />
          <SwitchRow label={s.monthly} value={draft.monthly} onChange={(monthly) => change({ monthly })} />
          <InputRow
            label={s.dayInterval} name={`${s.dayInterval}, ${s.dayIntervalUnit}`} unit={s.dayIntervalUnit} placeholder={s.dayIntervalNone} keyboardType="number-pad"
            value={draft.dayInterval} onChangeText={(dayInterval) => change({ dayInterval })}
            error={errors.includes('dayInterval') ? s.invalidDays : undefined}
          />
          <InputRow
            label={s.exactDays} name={s.exactDays} placeholder={s.exactDaysExample} keyboardType="numbers-and-punctuation"
            value={draft.exactDays} onChangeText={(exactDays) => change({ exactDays })}
            // カンマは桁区切りにも区切りにもなるので、どう読み取ったかを見せる。
            note={exactDays.length > 1 || (exactDays.length === 1 && /[,，]/.test(draft.exactDays)) ? joinNames(exactDays.map(s.days)) : undefined}
            error={errors.includes('exactDays') ? s.invalidDays : undefined}
          />
          {next && nextName !== undefined &&
            <ValueRow label={s.nextTarget} value={nextName} note={`${i18n.fullDate(next.date)} · ${daysUntilText(next.daysUntil, s)}`} />}
        </Group>

        <Group title={s.note}>
          <InputRow name={s.note} multiline value={draft.note} onChangeText={(note) => change({ note })} />
        </Group>

        {id !== undefined && <YearlyRecords inEditor owner={{ kind: 'anniversary', id }} />}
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
          exclude={draft.personIds}
          onCancel={() => setChoosingPerson(false)}
          onPick={(picked) => {
            change({ personIds: [...draft.personIds, picked.id] });
            setChoosingPerson(false);
          }}
        />
      )}
      <Stack.Screen options={{ title: id === undefined ? s.newAnniversary : s.editAnniversary }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{s.cancel}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" onPress={onSave}>{s.save}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 }, preview: { alignItems: 'center', paddingTop: 12, paddingBottom: 4 }, previewFrame: { borderRadius: 12, overflow: 'hidden' } });
