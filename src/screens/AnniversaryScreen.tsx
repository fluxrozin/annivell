import { Stack, useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useSelectedAnniversary } from '../anniversaries/useSelectedAnniversary.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useLinkedPerson } from '../contacts/useLinkedPerson.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { nextOccurrences } from '../domain/date/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { captionOf, conversions, headline, occurrenceText } from '../ui/anniversaryText.ts';
import { CountText } from '../ui/CountText.tsx';
import { daysUntilText, joinNames, personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { PhotoAnniversary } from '../ui/PhotoAnniversary.tsx';
import { Group, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 記念日を選ぶと開く、全画面の表示。 */
export function AnniversaryScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const event = useSelectedAnniversary();
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n } = useSettings();

  if (!event) return <Missing />;
  const params = { id: event.id };
  return (
    <PhotoAnniversary
      event={event}
      caption={captionOf(event, today, leapDayPolicy, i18n)}
      onShare={(shape) => router.push({ pathname: paths.share, params: { ...params, shape } })}
      onDetails={() => router.push({ pathname: paths.details, params })}
      onEdit={() => router.push({ pathname: paths.edit, params })}
    />
  );
}

function Missing() {
  const { s } = useSettings().i18n;
  return <><Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} /><Stack.Screen options={{ title: '' }} /></>;
}

/** 人物、タグ、換算、次の節目、通知、メモ。 */
export function AnniversaryDetailsScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const event = useSelectedAnniversary();
  const person = useLinkedPerson(event?.personId ?? '');
  const { save } = useAnniversaries();
  const { today } = useContacts();
  const { settings: { leapDayPolicy, notifyAnniversaries, preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();

  if (!event) return <Missing />;

  const change = (part: Partial<Anniversary>) => { if (!save({ ...event, ...part }, event.id)) Alert.alert(s.saveFailed); };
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
          <CountText text={headline(event, today, leapDayPolicy, s)} color={theme.accent} size={40} unitSize={26} />
        </View>
        <Group>
          <ValueRow label={s.date} value={i18n.fullDate(event.date)} />
          {conversions(event, today, leapDayPolicy, s).map(([format, text]) => (
            <ValueRow key={format} label={s.formats[format]} value={text} />
          ))}
        </Group>

        {(person !== undefined || event.tags.length > 0) && (
          <Group>
            {person === undefined ? null : typeof person === 'string'
              ? <ValueRow label={s.person} value={person === 'loading' ? s.loading : s.personUnavailable} note={person === 'missing' ? s.linkMissingNote : undefined} />
              : (
                <NavigationRow
                  label={s.person}
                  value={personName(person, preferNickname, s)}
                  onPress={() => router.push({ pathname: paths.person, params: { id: person.id } })}
                />
              )}
            {event.tags.length > 0 && <ValueRow label={s.tags} value={joinNames(event.tags)} />}
          </Group>
        )}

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
              onChange={(notify) => change({ notify })}
            />
          </Group>
        )}

        {event.note !== '' && (
          <Group title={s.note}>
            <Text selectable style={[styles.note, { paddingVertical: space(12), color: theme.text }]}>{event.note}</Text>
          </Group>
        )}
      </ScrollView>
      <Stack.Screen options={{ title: '' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={event.favorite ? 'star.fill' : 'star'}
          accessibilityLabel={event.favorite ? s.removeFavorite : s.addFavorite}
          onPress={() => change({ favorite: !event.favorite })}
        />
        <Stack.Toolbar.Button onPress={() => router.push({ pathname: paths.edit, params: { id: event.id } })}>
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
  note: { fontSize: 17, lineHeight: 26, paddingHorizontal: 16 },
});
