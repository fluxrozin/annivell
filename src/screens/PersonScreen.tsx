import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { currentAge, diffDays, knownBirthDate, nextBirthday } from '../domain/date/index.ts';
import { chineseZodiac, SOON_DAYS, zodiacSign } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Avatar } from '../ui/Avatar.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';

/** 誕生日タブと生年月日タブで共通の人物詳細。 */
export function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { contacts, today } = useContacts();
  const { settings, i18n } = useSettings();
  const { s, label } = i18n;
  const theme = useTheme();

  if (contacts.status === 'loading') return <Message title={s.loading} />;
  const person = contacts.status === 'ready' ? contacts.people.find((p) => p.id === id) : undefined;
  if (!person) return <Message title={s.personMissing} body={s.personMissingBody} />;

  const { birth } = person;
  const next = nextBirthday(birth, today, settings.leapDayPolicy);
  const age = currentAge(birth, today, settings.leapDayPolicy);
  const born = knownBirthDate(birth, today);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: '' }} />
      <View style={styles.header}>
        <Avatar person={person} size={96} showPhoto />
        <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{personName(person, s)}</Text>
        {person.phoneticName !== undefined &&
          <Text style={[styles.sub, { color: theme.secondary }]}>{person.phoneticName}</Text>}
      </View>

      <View accessible style={styles.next}>
        <Text style={[styles.sub, { color: theme.secondary }]}>{label('nextBirthday')}</Text>
        <Text style={[styles.countdown, { color: next.daysUntil <= SOON_DAYS ? theme.soon : theme.accent }]}>
          {daysUntilText(next.daysUntil, s)}
        </Text>
        <Text style={[styles.nextDate, { color: theme.text }]}>
          {[i18n.fullDate(next.date), next.turningAge !== undefined && s.turning(next.turningAge)].filter(Boolean).join('・')}
        </Text>
      </View>

      <Group>
        {birth.year === undefined
          ? <ValueRow label={label('birthday')} value={i18n.monthDay(birth)} note={s.birthYearUnknown} />
          : <ValueRow label={label('birthDate')} value={i18n.fullDate({ ...birth, year: birth.year })} />}
        {age !== undefined && <ValueRow label={label('age')} value={s.years(age)} />}
        {born && <ValueRow label={label('daysSinceBirth')} value={s.days(diffDays(born, today))} />}
        <ValueRow label={label('zodiac')} value={s.signs[zodiacSign(birth)]} />
        {born && <ValueRow label={label('chineseZodiac')} value={s.animals[chineseZodiac(born.year)]} />}
      </Group>

      <Group>
        {person.nickname !== undefined && <ValueRow label={label('nickname')} value={person.nickname} />}
        {person.organization !== undefined && <ValueRow label={label('organization')} value={person.organization} />}
      </Group>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 24 },
  header: { alignItems: 'center', gap: 8 },
  name: { fontSize: 26, fontWeight: '700', textAlign: 'center' },
  sub: { fontSize: 15, textAlign: 'center' },
  next: { alignItems: 'center', gap: 4 },
  countdown: { fontSize: 44, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'center' },
  nextDate: { fontSize: 17, fontVariant: ['tabular-nums'], textAlign: 'center' },
});
