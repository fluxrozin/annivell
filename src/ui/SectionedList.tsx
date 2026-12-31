import type { ReactElement } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { closeOpenRow } from './SwipeRow.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

export type Section<Item> = Readonly<{ key: string; title: string; data: readonly Item[] }>;

type Props<Item> = Readonly<{
  sections: readonly Section<Item>[];
  keyOf: (item: Item) => string;
  renderItem: (item: Item) => ReactElement;
  header?: ReactElement | undefined;
  /** 1件もないときの説明。note は補足 */
  empty: Readonly<{ title: string; body: string; note?: string | undefined }>;
  footer?: string | undefined;
  /** 選択中。下に出る一括操作に、最後の行が隠れないようにする */
  selecting?: boolean;
}>;

/** 見出しでまとめた一覧。見出しが空文字のまとまりは、見出しを出さない。 */
export function SectionedList<Item>({ sections, keyOf, renderItem, header, empty, footer, selecting = false }: Props<Item>) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <SectionList
      sections={sections as Section<Item>[]}
      keyExtractor={keyOf}
      renderItem={({ item }) => renderItem(item)}
      renderSectionHeader={({ section }) => section.title === '' ? null : (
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
      ListHeaderComponent={header}
      ListEmptyComponent={(
        <View style={[styles.empty, { gap: space(12) }]}>
          <Text accessibilityRole="header" style={[styles.emptyTitle, { color: theme.text }]}>{empty.title}</Text>
          <Text style={[styles.emptyBody, { color: theme.secondary }]}>{empty.body}</Text>
          {empty.note !== undefined && <Text style={[styles.emptyBody, { color: theme.secondary }]}>{empty.note}</Text>}
        </View>
      )}
      ListFooterComponent={footer === undefined
        ? undefined
        : <Text style={[styles.footer, { color: theme.secondary }]}>{footer}</Text>}
      contentInsetAdjustmentBehavior="automatic"
      onScrollBeginDrag={closeOpenRow}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      stickySectionHeadersEnabled={false}
      initialNumToRender={16}
      contentContainerStyle={selecting && styles.selecting}
      style={{ backgroundColor: theme.background }}
    />
  );
}

const styles = StyleSheet.create({
  selecting: { paddingBottom: 96 },
  header: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  empty: { alignItems: 'center', padding: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  emptyBody: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  footer: { fontSize: 14, lineHeight: 20, padding: 16 },
});
