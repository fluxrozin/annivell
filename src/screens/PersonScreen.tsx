import { Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { methodLabel, type ContactMethod } from '../contacts/methods.ts';
import { openContact, useContactMethods } from '../contacts/useContactMethods.ts';
import { currentAge, diffDays, knownBirthDate, moonOf, moonSymbol, nextBirthday, seasonOf } from '../domain/date/index.ts';
import {
  longevityCelebration, nextDayMilestone, sexagenaryYear, traditionalAge, zodiacSign, zodiacSymbol,
} from '../domain/people/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Avatar } from '../ui/Avatar.tsx';
import { showContactMenu } from '../ui/contactMenu.ts';
import { CountText } from '../ui/CountText.tsx';
import { daysUntilText, exactAgeText, joinNames, personName } from '../ui/format.ts';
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

  const name = personName(person, settings.preferNickname, s);
  const { birth } = person;
  const next = nextBirthday(birth, today, settings.leapDayPolicy);
  const age = currentAge(birth, today, settings.leapDayPolicy);
  const born = knownBirthDate(birth, today);
  const sign = zodiacSign(birth);
  const zodiacYear = born && settings.showChineseZodiac ? sexagenaryYear(born.year) : undefined;
  const milestone = born && settings.showNextMilestone ? nextDayMilestone(born, today) : undefined;
  const longevity = born && i18n.japaneseCustoms && settings.showLongevity
    ? longevityCelebration(born, today, settings.leapDayPolicy) : undefined;
  const moon = born && settings.showMoon ? moonOf(born) : undefined;
  const season = born && i18n.japaneseCustoms && settings.showSeason ? seasonOf(born) : undefined;
  const methodRow = (method: ContactMethod) => (
    <ValueRow key={method.id} label={methodLabel(method.label, s)} value={method.value} onPress={() => showContactMenu(method, s)} />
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
        <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{name}</Text>
        {person.name !== undefined && person.name !== name &&
          <Text style={[styles.sub, { color: theme.secondary }]}>{person.name}</Text>}
        {person.phoneticName !== undefined &&
          <Text style={[styles.sub, { color: theme.secondary }]}>{person.phoneticName}</Text>}
      </View>

      <View accessible style={[styles.next, { gap: space(4) }]}>
        <Text style={[styles.sub, { color: theme.secondary }]}>{s.nextBirthday}</Text>
        <CountText
          text={daysUntilText(next.daysUntil, s)}
          color={next.daysUntil <= SOON_DAYS ? theme.soon : theme.accent}
          size={44}
          unitSize={28}
        />
        <Text style={[styles.nextDate, { color: theme.text }]}>
          {[i18n.fullDate(next.date), next.turningAge !== undefined && s.turning(next.turningAge)].filter(Boolean).join(' · ')}
        </Text>
      </View>

      <Group>
        {birth.year === undefined
          ? <ValueRow label={s.birthday} value={i18n.monthDay(birth)} note={s.birthYearUnknown} />
          : <ValueRow label={s.birthDate} value={i18n.fullDate({ ...birth, year: birth.year })} note={settings.showJapaneseYear ? i18n.japaneseYearMonth?.({ ...birth, year: birth.year }) : undefined} />}
        {born && age !== undefined &&
          <ValueRow label={s.age} value={s.ageValue(age)} note={exactAgeText(born, today, settings.leapDayPolicy, s)} />}
        {born && i18n.japaneseCustoms && settings.showTraditionalAge &&
          <ValueRow label={s.traditionalAge} value={s.ageYears(traditionalAge(born, today))} />}
        {born && settings.showDaysSinceBirth && <ValueRow label={s.daysSinceBirth} value={s.days(diffDays(born, today))} />}
        {milestone && (
          <ValueRow
            label={s.nextTarget}
            value={s.days(milestone.days)}
            note={`${i18n.fullDate(milestone.date)} · ${daysUntilText(milestone.daysUntil, s)}`}
            highlighted={milestone.daysUntil <= SOON_DAYS}
          />
        )}
        {longevity && (
          <ValueRow
            label={s.longevity}
            value={s.longevityValue(longevity.name, longevity.age)}
            note={[i18n.fullDate(longevity.date), longevity.daysUntil >= 0 && daysUntilText(longevity.daysUntil, s)].filter(Boolean).join(' · ')}
            highlighted={longevity.daysUntil >= 0 && longevity.daysUntil <= SOON_DAYS}
          />
        )}
      </Group>

      <Group title={s.dayOfBirth}>
        {settings.showZodiac && <ValueRow label={s.zodiac} value={s.signs[sign]} symbol={zodiacSymbol(sign)} />}
        {settings.showBirthstone && <ValueRow label={s.birthstone} value={joinNames(s.birthstones[birth.month - 1]!)} />}
        {zodiacYear !== undefined && <ValueRow label={s.heavenlyStem} value={s.stem(zodiacYear)} />}
        {zodiacYear !== undefined && <ValueRow label={s.chineseZodiac} value={s.branch(zodiacYear)} />}
        {season && <ValueRow label={s.season} value={season.term} note={season.phase} />}
        {moon && <ValueRow label={s.moon} value={s.moonPhases[moon.phase]} symbol={moonSymbol(moon.phase)} note={s.moonAge(moon.age)} />}
      </Group>

      <Group>
        {person.nickname !== undefined && person.nickname !== name && <ValueRow label={s.nickname} value={person.nickname} />}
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
        <LinkRow label={s.editContact} onPress={() => void openContact(person.id, s.close).catch(() => Alert.alert(s.openFailed))} />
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
  nextDate: { fontSize: 17, fontVariant: ['tabular-nums'], textAlign: 'center' },
});
