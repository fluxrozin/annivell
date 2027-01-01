import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { PageScroll } from './PageScroll.tsx';
import { useTheme } from './theme.ts';

/** 一覧の代わりに出す説明。文字サイズを大きくしても読めるようスクロールできる。 */
export function Message({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  const theme = useTheme();
  return (
    <PageScroll gap={16} contentStyle={styles.content}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{title}</Text>
      {body !== undefined && <Text style={[styles.body, { color: theme.secondary }]}>{body}</Text>}
      {children}
    </PageScroll>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  body: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
