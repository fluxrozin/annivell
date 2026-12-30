import { Stack, useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { photoUri } from '../anniversaries/photos.ts';
import { usePhotoPicker } from '../anniversaries/usePhotoPicker.ts';
import { useSelectedAnniversary } from '../anniversaries/useSelectedAnniversary.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { nextOccurrences } from '../domain/date/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { captionOf, conversions, headline, occurrenceText } from '../ui/anniversaryText.ts';
import { daysUntilText } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { PhotoAnniversary } from '../ui/PhotoAnniversary.tsx';
import { Group, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 記念日を選ぶと開く画面。写真があれば写真を全画面に、なければ詳細を出す。 */
export function AnniversaryScreen() {
  const router = useRouter();
  const event = useSelectedAnniversary();
  const { save } = useAnniversaries();
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  const setPhoto = (photo: string) => {
    if (event && !save({ ...event, photo }, event.id)) Alert.alert(s.saveFailed);
  };
  const changePhoto = usePhotoPicker(setPhoto);

  const photo = event && photoUri(event.photo, 'full');
  if (!event || photo === undefined) return <AnniversaryDetailsScreen />;
  const params = { id: event.id };
  return (
    <PhotoAnniversary
      photo={photo}
      caption={captionOf(event, today, leapDayPolicy, i18n)}
      onShare={(shape) => router.push({ pathname: '/anniversaries/share', params: { ...params, shape } })}
      onChangePhoto={() => void changePhoto()}
      onRemovePhoto={() => setPhoto('')}
      onDetails={() => router.push({ pathname: '/anniversaries/details', params })}
    />
  );
}

/** 換算、次の節目、通知、メモ。 */
export function AnniversaryDetailsScreen() {
  const router = useRouter();
  const event = useSelectedAnniversary();
  const { save } = useAnniversaries();
  const { today } = useContacts();
  const { settings: { leapDayPolicy, notifyAnniversaries }, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();

  if (!event) {
    return <><Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} /><Stack.Screen options={{ title: '' }} /></>;
  }

  const targets = nextOccurrences(event, today, leapDayPolicy).filter((o) => o.kind !== 'eventDate');

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24) }]}
      >
        <View style={[styles.header, { gap: space(8) }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{event.title}</Text>
          {/* もともと大きいので、拡大は1.5倍までに抑える。 */}
          <Text maxFontSizeMultiplier={1.5} style={[styles.count, { color: theme.accent }]}>
            {headline(event, today, leapDayPolicy, s)}
          </Text>
        </View>
        <Group>
          <ValueRow label={s.date} value={i18n.fullDate(event.date)} />
          {conversions(event, today, leapDayPolicy, s).map(([format, text]) => (
            <ValueRow key={format} label={s.formats[format]} value={text} />
          ))}
        </Group>

        <Group title={s.nextTargets}>
          {targets.map((target) => (
            <ValueRow
              key={target.ruleId}
              label={occurrenceText(target, event, s) ?? ''}
              value={daysUntilText(target.daysUntil, s)}
              note={i18n.fullDate(target.date)}
              highlighted={target.daysUntil <= SOON_DAYS}
            />
          ))}
        </Group>

        {notifyAnniversaries && (
          <Group>
            <SwitchRow
              label={s.notify}
              value={event.notify}
              onChange={(notify) => { if (!save({ ...event, notify }, event.id)) Alert.alert(s.saveFailed); }}
            />
          </Group>
        )}

        {event.note !== '' && (
          <Group title={s.note}>
            <Text selectable style={[styles.note, { paddingVertical: space(12), color: theme.text }]}>{event.note}</Text>
          </Group>
        )}
      </ScrollView>
      {/* 写真を外して戻ったときのため、写真用の見出しの指定を元に戻す。 */}
      <Stack.Screen options={{ title: '', headerTransparent: false, headerTintColor: theme.accent }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button onPress={() => router.push({ pathname: '/anniversaries/edit', params: { id: event.id } })}>
          {s.edit}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  header: { alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', textAlign: 'center' },
  count: { fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'center' },
  note: { fontSize: 17, lineHeight: 26, paddingHorizontal: 16 },
});
