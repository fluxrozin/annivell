import { getLocales } from 'expo-localization';
import type { ErrorBoundaryProps } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, useColorScheme } from 'react-native';

import { createI18n } from '../i18n/i18n.ts';
import { themeOf } from './palette.ts';

/**
 * 画面を描けなかったときに、代わりに出す。経路のファイルから ErrorBoundary として書き出す。
 * タブごとに受け止め、ほかのタブの設定やバックアップは使えるようにする。
 * 設定などを読む部分が失敗したときにも出すので、アプリの Provider は使わない。
 */
export function ErrorScreen({ retry }: ErrorBoundaryProps) {
  const { s } = createI18n(getLocales().map((l) => l.languageTag));
  const theme = themeOf('green', useColorScheme() === 'dark' ? 'dark' : 'light');
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{s.screenFailed}</Text>
      <Text style={[styles.body, { color: theme.secondary }]}>{s.screenFailedBody}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={[styles.button, { backgroundColor: theme.accent }]}>
        <Text style={[styles.label, { color: theme.accentText }]}>{s.retry}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 16 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  body: { fontSize: 16, textAlign: 'center' },
  button: { minHeight: 48, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 20, justifyContent: 'center' },
  label: { fontSize: 17, fontWeight: '600', textAlign: 'center' },
});
