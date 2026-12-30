import { Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { methodLabel, type ContactMethod } from '../contacts/methods.ts';
import { openContact, useContactMethods } from '../contacts/useContactMethods.ts';
import { currentAge, diffDays, knownBirthDate, nextBirthday } from '../domain/date/index.ts';
import { chineseZodiac, zodiacSign, zodiacSymbol } from '../domain/people/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Avatar } from '../ui/Avatar.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, LinkRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 誕生日タブと生年月日タブで共通の人物詳細。 */
export function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { contacts, today } = useContacts();
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const { mutedPeople, setPersonMuted } = useNotifications();
  const theme = useTheme();
  const { space, avatar } = useTextScale();
  const { phones, emails } = useContactMethods(id, settings.showContactMethods);

  if (contacts.status === 'loading') return <Message title={s.loading} />;
  const person = contacts.status === 'ready' ? contacts.people.find((p) => p.id === id) : undefined;
  if (!person) return <Message title={s.personMissing} body={s.personMissingBody} />;

  const { birth } = person;
  const next = nextBirthday(birth, today, settings.leapDayPolicy);
  const age = currentAge(birth, today, settings.leapDayPolicy);
  const born = knownBirthDate(birth, today);
  const sign = zodiacSign(birth);
  const showFailure = () => Alert.alert(s.openFailed);
  const methodRow = ({ id: key, label, value, url }: ContactMethod) => (
    <ValueRow
      key={key}
      label={methodLabel(label, s)}
      value={value}
      onPress={url === undefined ? undefined : () => void Linking.openURL(url).catch(showFailure)}
    />
  );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, { gap: space(24) }]}
    >
      <Stack.Screen options={{ title: '' }} />
      <View style={[styles.header, { gap: space(8) }]}>
        <Avatar person={person} size={avatar(96)} showPhoto />
        <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{personName(person, s)}</Text>
        {person.phoneticName !== undefined &&
          <Text style={[styles.sub, { color: theme.secondary }]}>{person.phoneticName}</Text>}
      </View>

      <View accessible style={[styles.next, { gap: space(4) }]}>
        <Text style={[styles.sub, { color: theme.secondary }]}>{s.nextBirthday}</Text>
        {/* もともと大きいので、拡大は1.5倍までに抑えて1行に収める。 */}
        <Text maxFontSizeMultiplier={1.5} style={[styles.countdown, { color: next.daysUntil <= SOON_DAYS ? theme.soon : theme.accent }]}>
          {daysUntilText(next.daysUntil, s)}
        </Text>
        <Text style={[styles.nextDate, { color: theme.text }]}>
          {[i18n.fullDate(next.date), next.turningAge !== undefined && s.turning(next.turningAge)].filter(Boolean).join(' · ')}
        </Text>
      </View>

      <Group>
        {birth.year === undefined
          ? <ValueRow label={s.birthday} value={i18n.monthDay(birth)} note={s.birthYearUnknown} />
          : <ValueRow label={s.birthDate} value={i18n.fullDate({ ...birth, year: birth.year })} note={settings.showJapaneseYear ? i18n.japaneseYear?.({ ...birth, year: birth.year }) : undefined} />}
        {age !== undefined && <ValueRow label={s.age} value={s.ageValue(age)} />}
        {born && settings.showDaysSinceBirth && <ValueRow label={s.daysSinceBirth} value={s.days(diffDays(born, today))} />}
        {settings.showZodiac && <ValueRow label={s.zodiac} value={s.signs[sign]} symbol={zodiacSymbol(sign)} />}
        {born && settings.showChineseZodiac && <ValueRow label={s.chineseZodiac} value={s.animals[chineseZodiac(born.year)]} />}
      </Group>

      <Group>
        {person.nickname !== undefined && <ValueRow label={s.nickname} value={person.nickname} />}
        {person.organization !== undefined && <ValueRow label={s.organization} value={person.organization} />}
      </Group>

      <Group title={s.phone}>{phones.map(methodRow)}</Group>
      <Group title={s.email}>{emails.map(methodRow)}</Group>

      {settings.notifyBirthdays && (
        <Group>
          <SwitchRow label={s.notify} value={!mutedPeople.has(person.id)} onChange={(on) => setPersonMuted(person.id, !on)} />
        </Group>
      )}

      <Group>
        <LinkRow label={s.editContact} onPress={() => void openContact(person.id, s.close).catch(showFailure)} />
      </Group>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  header: { alignItems: 'center' },
  name: { fontSize: 26, fontWeight: '700', textAlign: 'center' },
  sub: { fontSize: 15, textAlign: 'center' },
  next: { alignItems: 'center' },
  countdown: { fontSize: 44, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'center' },
  nextDate: { fontSize: 17, fontVariant: ['tabular-nums'], textAlign: 'center' },
});
