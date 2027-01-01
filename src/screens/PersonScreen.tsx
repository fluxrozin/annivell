import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { methodLabel, type ContactMethod } from '../contacts/methods.ts';
import { openContact, useContactMethods } from '../contacts/useContactMethods.ts';
import { anniversariesOf } from '../domain/anniversaries/index.ts';
import { knownBirthDate } from '../domain/date/index.ts';
import { isLocalPerson } from '../domain/people/index.ts';
import { notifiesPeople } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryMissing } from '../ui/AnniversaryMissing.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { headline } from '../ui/anniversaryText.ts';
import { Avatar } from '../ui/Avatar.tsx';
import { contactMenuItems } from '../ui/contactMenu.ts';
import { personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { PageScroll } from '../ui/PageScroll.tsx';
import { Group, LinkRow, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { PairRows } from '../ui/PairRows.tsx';
import { RelinkPerson } from '../ui/RelinkPerson.tsx';
import { YearlyRecords } from '../ui/YearlyRecords.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { BirthDetails } from './person/BirthDetails.tsx';
import { GrowthGroup } from './person/GrowthGroup.tsx';

/** 4つのタブで共通の人物詳細。記念日からは、誕生日のない人も開く。 */
export function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { contacts, today } = useContacts();
  const { everyone } = usePeople();
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const { marks, setMark, selfId } = useMarkedPeople();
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
        <PageScroll gap={24}>
          <View style={[styles.header, { gap: space(8) }]}>
            <Text accessibilityRole="header" style={[styles.name, { color: theme.text }]}>{s.personMissing}</Text>
            <Text style={[styles.sub, { color: theme.secondary }]}>{s.personMissingBody}</Text>
          </View>
          <RelinkPerson id={id} />
          <Group title={s.anniversaries}>{eventRows}</Group>
          <YearlyRecords owner={{ kind: 'person', id }} />
        </PageScroll>
        <Stack.Screen options={{ title: '' }} />
      </>
    );
  }

  const name = personName(person, settings.preferNickname, s);
  const { birth } = person;
  const local = isLocalPerson(person.id);
  const favorite = marks.favorite.has(person.id);
  const hidden = marks.hidden.has(person.id);
  const born = birth && knownBirthDate(birth, today);
  const self = everyone.find((p) => p.id === selfId);
  const methodRow = (method: ContactMethod) => (
    <ValueRow key={method.id} label={methodLabel(method.label, s)} value={method.value} onPress={() => showMenu(method.value, contactMenuItems(method, s))} />
  );

  return (
    <>
      <PageScroll gap={24}>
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

        {born && i18n.japaneseCustoms && <GrowthGroup id={person.id} born={born} />}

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
            <SwitchRow label={s.hideFromLists} value={hidden} onChange={(on) => setMark('hidden', person.id, on)} />
            {notifiesPeople(settings) && !hidden &&
              <SwitchRow label={s.notify} value={!marks.muted.has(person.id)} onChange={(on) => setMark('muted', person.id, !on)} />}
          </Group>
        )}

        <Group>
          {local
            ? <LinkRow label={s.editPerson} onPress={() => router.push({ pathname: paths.personEdit, params: { id: person.id } })} />
            : <LinkRow label={s.editContact} onPress={() => void openContact(person.id, s.close).catch(() => Alert.alert(s.openFailed))} />}
        </Group>

        {/* 連絡先の人は、見つからなくなったときだけ付け替える。追加した人は、後から連絡先に登録することがある。 */}
        {local && <RelinkPerson id={person.id} />}
      </PageScroll>
      <Stack.Screen options={{ title: '' }} />
      {birth && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button icon="square.and.arrow.up" accessibilityLabel={s.makeImage} onPress={() => router.push({ pathname: paths.personShare, params: { id: person.id } })} />
          <Stack.Toolbar.Button
            icon={favorite ? 'star.fill' : 'star'}
            accessibilityLabel={favorite ? s.removeFavorite : s.addFavorite}
            onPress={() => setMark('favorite', person.id, !favorite)}
          />
        </Stack.Toolbar>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center' },
  name: { fontSize: 26, fontWeight: '700', textAlign: 'center' },
  sub: { fontSize: 15, textAlign: 'center' },
});
