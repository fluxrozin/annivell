import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, type ScrollViewProps } from 'react-native';

import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

type Props = Readonly<{
  children: ReactNode;
  /** 項目の間隔。文字の大きさに合わせて広げる */
  gap?: number;
  /** 入力欄のある画面。キーボードに隠れないようにし、キーボードを出したままでもボタンを1度で押せるようにする */
  form?: boolean;
  /** 下へ払ってキーボードを閉じるか。form でだけ使い、既定では閉じる */
  keyboardDismissMode?: ScrollViewProps['keyboardDismissMode'];
  /** 周りの余白などを変えるとき */
  contentStyle?: ScrollViewProps['contentContainerStyle'];
}>;

const FORM = { automaticallyAdjustKeyboardInsets: true, keyboardShouldPersistTaps: 'handled' } as const;

/** 画面全体のスクロール枠。見出しとタブバーに重ならないよう、iOS に余白を任せる。 */
export function PageScroll({ children, gap, form = false, keyboardDismissMode = 'interactive', contentStyle }: Props) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <ScrollView
      {...(form ? { ...FORM, keyboardDismissMode } : {})}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, gap !== undefined && { gap: space(gap) }, contentStyle]}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
