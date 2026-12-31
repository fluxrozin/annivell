import { useMemo, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { listsWithAnyOf, type ContactList } from '../contacts/lists.ts';
import type { Person } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

const NO_LISTS: readonly ContactList[] = [];

/** 連絡先のリストで人を絞り込むタブと、選んだリストの人を返す。出せるリストがないか、設定でオフなら、タブは出さず全員を返す。 */
export function useListTabs(people: readonly Person[]): Readonly<{ inList: readonly Person[]; tabs: ReactElement | undefined }> {
  const { contacts } = useContacts();
  const { showContactLists } = useSettings().settings;
  const [selectedName, select] = useState<string>();
  const all = showContactLists && contacts.status === 'ready' ? contacts.lists : NO_LISTS;
  const lists = useMemo(() => listsWithAnyOf(all, people), [all, people]);
  // 選んでいたリストがなくなったら、「すべて」に戻す。
  const selected = lists.find(({ name }) => name === selectedName);
  const inList = useMemo(() => (selected ? people.filter(({ id }) => selected.members.has(id)) : people), [people, selected]);
  return { inList, tabs: lists.length === 0 ? undefined : <ListTabs lists={lists} selected={selected?.name} onSelect={select} /> };
}

function ListTabs({ lists, selected, onSelect }: Readonly<{
  lists: readonly ContactList[]; selected: string | undefined; onSelect: (name: string | undefined) => void;
}>) {
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const tabs = [{ key: 'all', name: undefined, label: s.showAll }, ...lists.map(({ name }) => ({ key: `list-${name}`, name, label: name }))];
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.tabs, { paddingTop: space(8) }]}
    >
      {tabs.map(({ key, name, label }) => {
        const active = name === selected;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            hitSlop={4}
            onPress={() => onSelect(name)}
            style={({ pressed }) => [
              styles.tab, { paddingVertical: space(6), backgroundColor: active ? theme.accent : theme.separator }, pressed && styles.pressed,
            ]}
          >
            <Text numberOfLines={1} style={[styles.label, { color: active ? theme.accentText : theme.text }]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabs: { gap: 8, paddingHorizontal: 16 },
  tab: { minHeight: 36, maxWidth: 240, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 18 },
  pressed: { opacity: 0.6 },
  label: { fontSize: 16 },
});
