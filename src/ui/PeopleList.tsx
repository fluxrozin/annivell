import type { ReactElement } from 'react';
import { Linking, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import type { Person } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Button } from './Button.tsx';
import { Message } from './Message.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

type Section<Item> = Readonly<{ key: string; title: string; data: readonly Item[] }>;

type Props<Item> = Readonly<{
  sections: readonly Section<Item>[];
  renderItem: (item: Item) => ReactElement;
}>;

/** 権限がない・誕生日がない・検索結果がない、を区別して表示する人物一覧。 */
export function PeopleList<Item extends { person: Person }>({ sections, renderItem }: Props<Item>) {
  const { contacts, reload, requestAccess } = useContacts();
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const openSettings = () => void Linking.openSettings();

  switch (contacts.status) {
    case 'loading':
      return <Message title={s.loading} />;
    case 'undetermined':
      return (
        <Message title={s.permissionTitle} body={s.permissionBody}>
          <Button title={s.allowContacts} onPress={() => void requestAccess()} />
        </Message>
      );
    case 'denied':
      return (
        <Message title={s.deniedTitle} body={s.deniedBody}>
          <Button title={s.openSettings} onPress={openSettings} />
        </Message>
      );
    case 'error':
      return (
        <Message title={s.errorTitle}>
          <Button title={s.retry} onPress={() => void reload()} />
        </Message>
      );
  }

  const { limited, people, unsupportedCount } = contacts;
  const empty = people.length === 0
    ? { title: s.emptyTitle, body: s.emptyBody }
    : { title: s.noResultsTitle, body: s.noResultsBody };

  return (
    <SectionList
      sections={sections as Section<Item>[]}
      keyExtractor={(item) => item.person.id}
      renderItem={({ item }) => renderItem(item)}
      renderSectionHeader={({ section }) => (
        <Text
          accessibilityRole="header"
          style={[
            styles.header,
            { paddingTop: space(20), paddingBottom: space(6), color: theme.secondary, backgroundColor: theme.background },
          ]}
        >
          {section.title}
        </Text>
      )}
      ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: theme.separator }]} />}
      ListHeaderComponent={limited ? (
        <View style={styles.notice}>
          {/* 許可範囲の変更は設定アプリで行う。Contact.presentAccessPicker() は iOS の不具合により
              実機で空白の画面になる: https://github.com/expo/expo/issues/46977 */}
          <Text style={[styles.noticeText, { color: theme.secondary }]}>{s.limitedNotice}</Text>
          <Pressable accessibilityRole="button" onPress={openSettings} style={styles.link}>
            <Text style={[styles.linkText, { color: theme.accent }]}>{s.changeAccess}</Text>
          </Pressable>
        </View>
      ) : undefined}
      ListEmptyComponent={(
        <View style={[styles.empty, { gap: space(12) }]}>
          <Text accessibilityRole="header" style={[styles.emptyTitle, { color: theme.text }]}>{empty.title}</Text>
          <Text style={[styles.emptyBody, { color: theme.secondary }]}>{empty.body}</Text>
        </View>
      )}
      ListFooterComponent={unsupportedCount > 0
        ? <Text style={[styles.footer, { color: theme.secondary }]}>{s.unsupported(unsupportedCount)}</Text>
        : undefined}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      initialNumToRender={16}
      style={{ backgroundColor: theme.background }}
    />
  );
}

const styles = StyleSheet.create({
  header: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, paddingHorizontal: 16, paddingTop: 8 },
  noticeText: { fontSize: 14, flexShrink: 1 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: '600' },
  empty: { alignItems: 'center', padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  emptyBody: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  footer: { fontSize: 14, lineHeight: 20, padding: 16 },
});
