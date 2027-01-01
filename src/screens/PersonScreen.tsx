import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { methodLabel, type ContactMethod } from '../contacts/methods.ts';
import { openContact, useContactMethods } from '../contacts/useContactMethods.ts';
import { anniversariesOf } from '../domain/anniversaries/index.ts';
import { growthMilestones, unluckyYear } from '../domain/insights/index.ts';
import {
  compareDates, currentAge, diffDays, knownBirthDate, moonOf, moonSymbol, nextBirthday, seasonOf, type BirthDate,
} from '../domain/date/index.ts';
import {
  isLocalPerson, longevityCelebration, nextDayMilestone, sexagenaryYear, traditionalAge, zodiacSign, zodiacSymbol,
} from '../domain/people/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { notifiesPeople } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryMissing } from '../ui/AnniversaryMissing.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { headline } from '../ui/anniversaryText.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { contactMenuItems } from '../ui/contactMenu.ts';
import { CountText } from '../ui/CountText.tsx';
import { daysUntilText, exactAgeText, joinNames, personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, LinkRow, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { PairRows } from '../ui/PairRows.tsx';
import { RelinkPerson } from '../ui/RelinkPerson.tsx';
import { YearlyRecords } from '../ui/YearlyRecords.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { useUnluckyMenu } from '../ui/useUnluckyMenu.ts';

/** 4つのタブで共通の人物詳細。記念日からは、誕生日のない人も開く。 */
export function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { contacts, today } = useContacts();
  const { everyone } = usePeople();
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const { mutedPeople, setPersonMuted } = useNotifications();
  const chooseUnlucky = useUnluckyMenu();
  const { favoritePeople, setPersonFavorite, hiddenPeople, setPersonHidden, selfId, growthPeople, setPersonGrowth, unluckyPeople } = useMarkedPeople();
  const { anniversaries, retry } = useAnniversaries();
  const router = useRouter();
  const showMenu = useActionMenu();
  const paths = useTabPaths();
  const theme = useTheme();
  const { space, avatar } = useTextScale();
  const { phones, emails } = useContactMethods(id, settings.showContactMethods);

  const events = anniversaries.status === 'ready' ? anniversariesOf(anniversaries.events, id) : undefined;
  const eventRows = events?.map((event) => (
    <NavigationRow
      key={event.id}
      label={event.title}
      value={headline(event, today, settings.leapDayPolicy, s)}
      onPress={() => router.push({ pathname: paths.anniversary, params: { id: event.id } })}
    />
  ));
  const person = everyone.find((p) => p.id === id);
  if (!person && contacts.status === 'loading') return <Message title={s.loading} />;
  // アプリで追加した人は、記念日と同じ場所に保存している。
  if (!person && anniversaries.status === 'error') return <AnniversaryMissing />;
  if (!person && contacts.status !== 'ready') return <Message title={s.personMissing} body={s.personMissingBody} />;
  // 名前は保存していないので、記念日と記録を手がかりに選び直してもらう。
  if (!person) {
    return (
      <>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          style={{ backgroundColor: theme.background }}
          contentContainerStyle={[styles.content, { gap: space(24) }]}
        >
          <View style={[styles.header, { gap: space(8) }]}>
            <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{s.personMissing}</Text>
            <Text style={[styles.sub, { color: theme.secondary }]}>{s.personMissingBody}</Text>
          </View>
          <RelinkPerson id={id} />
          <Group title={s.anniversaries}>{eventRows}</Group>
          <YearlyRecords owner={{ kind: 'person', id }} />
        </ScrollView>
        <Stack.Screen options={{ title: '' }} />
      </>
    );
  }

  const name = personName(person, settings.preferNickname, s);
  const { birth } = person;
  const local = isLocalPerson(person.id);
  const favorite = favoritePeople.has(person.id);
  const hidden = hiddenPeople.has(person.id);
  const born = birth && knownBirthDate(birth, today);
  const self = everyone.find((p) => p.id === selfId);
  const growing = growthPeople.has(person.id);
  const growth = born ? growthMilestones(born, settings.leapDayPolicy).filter(({ date }) => compareDates(date, today) >= 0) : [];
  const unlucky = (['men', 'women'] as const).find((kind) => unluckyPeople[kind].has(person.id));
  const unluckyNext = born && unlucky && unluckyYear(born, today, unlucky);
  const methodRow = (method: ContactMethod) => (
    <ValueRow key={method.id} label={methodLabel(method.label, s)} value={method.value} onPress={() => showMenu(method.value, contactMenuItems(method, s))} />
  );

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24) }]}
      >
        <View style={[styles.header, { gap: space(8) }]}>
          <Avatar person={person} size={avatar(96)} showPhoto />
          <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{name}</Text>
          {person.name !== undefined && person.name !== name &&
            <Text style={[styles.sub, { color: theme.secondary }]}>{person.name}</Text>}
          {person.phoneticName !== undefined &&
            <Text style={[styles.sub, { color: theme.secondary }]}>{person.phoneticName}</Text>}
          {(local || person.id === selfId) &&
            <Text style={[styles.sub, { color: theme.secondary }]}>{[person.id === selfId && s.self, local && s.addedInApp].filter(Boolean).join(' · ')}</Text>}
        </View>

        {birth && <BirthDetails birth={birth} />}

        {self?.birth && birth && self.id !== person.id && (
          <Group title={s.withSelf}>
            <PairRows first={{ name: s.self, birth: self.birth }} second={{ name, birth }} />
          </Group>
        )}

        {born && i18n.japaneseCustoms && (
          <Group title={s.growth} footer={growing || unlucky ? s.growthNote : undefined}>
            {/* すべて過ぎた人では、オンにしても何も出ない。 */}
            {(growth.length > 0 || growing) && <SwitchRow label={s.showGrowth} value={growing} onChange={(on) => setPersonGrowth(person.id, on)} />}
            {growing && growth.map(({ kind, age, date }) => (
              <ValueRow
                key={`${kind}-${age}`} label={age === undefined ? s.growthNames[kind] : s.growthAge(s.growthNames[kind], age)}
                value={kind === 'elementary' || kind === 'juniorHigh' ? i18n.yearMonth(date) : i18n.fullDate(date)}
              />
            ))}
            <NavigationRow label={s.unlucky} value={unlucky ? s.unluckyKinds[unlucky] : s.unluckyNone} onPress={() => chooseUnlucky([person.id])} />
            {unluckyNext && <ValueRow label={s.unlucky} value={s.unluckyMain(unluckyNext.year, unluckyNext.age)} note={s.unluckyAround(unluckyNext.year)} />}
          </Group>
        )}

        {events && (
          <Group title={s.anniversaries}>
            {eventRows}
            <LinkRow label={s.add} onPress={() => router.push({ pathname: paths.edit, params: { personId: person.id } })} />
            <NavigationRow label={s.timeline} onPress={() => router.push({ pathname: paths.timeline, params: { id: person.id } })} />
          </Group>
        )}

        {anniversaries.status === 'error' && (
          <Group title={s.anniversaries} footer={s.anniversariesErrorTitle}><LinkRow label={s.retry} onPress={retry} /></Group>
        )}

        <YearlyRecords owner={{ kind: 'person', id: person.id }} />

        <Group>
          {person.nickname !== undefined && person.nickname !== name && <ValueRow label={s.nickname} value={person.nickname} />}
          {person.organization !== undefined && <ValueRow label={s.organization} value={person.organization} />}
        </Group>

        <Group title={s.phone}>{phones.map(methodRow)}</Group>
        <Group title={s.email}>{emails.map(methodRow)}</Group>

        {birth && (
          <Group footer={hidden ? s.hiddenPersonNote : undefined}>
            <SwitchRow label={s.hideFromLists} value={hidden} onChange={(on) => setPersonHidden(person.id, on)} />
            {notifiesPeople(settings) && !hidden &&
              <SwitchRow label={s.notify} value={!mutedPeople.has(person.id)} onChange={(on) => setPersonMuted(person.id, !on)} />}
          </Group>
        )}

        <Group>
          {local
            ? <LinkRow label={s.editPerson} onPress={() => router.push({ pathname: paths.personEdit, params: { id: person.id } })} />
            : <LinkRow label={s.editContact} onPress={() => void openContact(person.id, s.close).catch(() => Alert.alert(s.openFailed))} />}
        </Group>

        {/* 連絡先の人は、見つからなくなったときだけ付け替える。追加した人は、後から連絡先に登録することがある。 */}
        {local && <RelinkPerson id={person.id} />}
      </ScrollView>
      <Stack.Screen options={{ title: '' }} />
      {birth && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button icon="square.and.arrow.up" accessibilityLabel={s.makeImage} onPress={() => router.push({ pathname: paths.personShare, params: { id: person.id } })} />
          <Stack.Toolbar.Button
            icon={favorite ? 'star.fill' : 'star'}
            accessibilityLabel={favorite ? s.removeFavorite : s.addFavorite}
            onPress={() => setPersonFavorite(person.id, !favorite)}
          />
        </Stack.Toolbar>
      )}
    </>
  );
}

/** 次の誕生日と、生年月日からわかること。 */
function BirthDetails({ birth }: { birth: BirthDate }) {
  const { today } = useContacts();
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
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

  return (
    <>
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
    </>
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
