import { File } from 'expo-file-system';
import { printAsync, printToFileAsync } from 'expo-print';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { discardExports, moveToExports } from '../backup/files.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { anniversariesOf } from '../domain/anniversaries/index.ts';
import { japaneseYear } from '../domain/date/index.ts';
import { personTimeline, type TimelineItem } from '../domain/insights/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { PAGE, timelineHtml, type PrintedRow } from '../share/timelineHtml.ts';
import { personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, LinkRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { shareFile } from '../ui/shareFile.ts';
import { useTheme } from '../ui/theme.ts';
import { timelineTitle } from '../ui/timelineText.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 1人の年表を、印刷するか、PDF にして共有する。用紙は印刷の画面で選ぶ。 */
export function PrintTimelineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { today } = useContacts();
  const { everyone } = usePeople();
  const { growthPeople } = useMarkedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy: policy, showLongevity, preferNickname }, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const [withName, setWithName] = useState(true);
  const [withAge, setWithAge] = useState(true);
  const [withFuture, setWithFuture] = useState(true);
  const [withJapaneseYear, setWithJapaneseYear] = useState(false);
  const [busy, setBusy] = useState(false);
  const person = everyone.find((p) => p.id === id);
  if (!person) return <Message title={s.personMissing} body={s.personMissingBody} />;

  const events = anniversaries.status === 'ready' ? anniversariesOf(anniversaries.events, id) : [];
  const items = personTimeline(person.birth, events, today, {
    policy, longevity: japaneseCustoms && showLongevity, growth: japaneseCustoms && growthPeople.has(id),
  });
  const row = (item: TimelineItem): PrintedRow => ({
    year: String(item.date.year),
    era: (japaneseCustoms && withJapaneseYear && japaneseYear(item.date)) || '',
    date: i18n.monthDay(item.date),
    title: timelineTitle(item, s),
    note: withAge && item.kind !== 'born' && item.age !== undefined ? s.turnedAge(item.age) : '',
    major: item.kind === 'born' || item.kind === 'eventStart',
  });
  const born = items.find(({ kind }) => kind === 'born');
  const past = items.filter(({ daysUntil }) => daysUntil < 0).map(row);
  const future = withFuture ? items.filter(({ daysUntil }) => daysUntil >= 0).map(row) : [];
  const rows = past.length + future.length;

  const run = async (action: (options: { html: string; width: number; height: number; margins: { top: number; right: number; bottom: number; left: number } }) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    const { width, height, margin } = PAGE;
    const html = timelineHtml({
      past, future, futureLabel: s.futureDates, language: i18n.locale,
      title: withName ? personName(person, preferNickname, s) : '',
      subtitle: born ? `${i18n.fullDate(born.date)} ${s.born}` : '',
    });
    try {
      await action({ html, width, height, margins: { top: margin, right: margin, bottom: margin, left: margin } });
    } catch {
      Alert.alert(s.printFailed);
    } finally {
      setBusy(false);
    }
  };
  const onPrint = () => run(async (options) => {
    try {
      await printAsync(options);
    } catch (error) {
      // 印刷の画面を閉じただけなら、知らせない。
      if ((error as { code?: string }).code !== 'ERR_PRINT_INCOMPLETE') throw error;
    }
  });
  const onShare = () => run(async (options) => {
    const { uri } = await printToFileAsync(options);
    const file = await moveToExports(new File(uri), 'Hitokoyomi-timeline.pdf');
    await shareFile(file.uri);
    discardExports(); // 名前と生年月日が入っているので、残さない
  });

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24) }]}
      >
        <Group title={s.printContents}>
          <SwitchRow label={s.personNames} value={withName} onChange={setWithName} />
          {person.birth?.year !== undefined && <SwitchRow label={s.age} value={withAge} onChange={setWithAge} />}
          {japaneseCustoms && <SwitchRow label={s.japaneseYear} value={withJapaneseYear} onChange={setWithJapaneseYear} />}
          <SwitchRow label={s.futureDates} value={withFuture} onChange={setWithFuture} />
          <ValueRow label={s.printedRows} value={s.itemCount(rows)} />
        </Group>
        {rows > 0 && (
          <Group footer={s.printNote}>
            {busy ? <ValueRow label={s.preparing} value="" /> : <LinkRow label={s.print} onPress={() => void onPrint()} />}
            {!busy && <LinkRow label={s.sharePdf} onPress={() => void onShare()} />}
          </Group>
        )}
      </ScrollView>
      <Stack.Screen options={{ title: s.printTimeline }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
