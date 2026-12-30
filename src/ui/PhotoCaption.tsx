import { StyleSheet, Text, View } from 'react-native';

import { splitNumbers } from './anniversaryText.ts';
import { useTextScale } from './useTextScale.ts';

/** 写真の画面での、文字の下の余白。タブバー (83) に隠れないようにする。 */
export const CAPTION_BOTTOM = 83 + 24;

export type Caption = Readonly<{ title: string; count: string; period: string }>;

type Props = Caption & Readonly<{
  /** 文字の下の余白 */
  bottom: number;
  /** 明るい写真でも読めるよう、後ろを暗くするか */
  shaded?: boolean;
  /** 文字サイズの設定によらず、同じ大きさにするか */
  fixedSize?: boolean;
}>;

/** 写真に重ねる題名・日数・日付。日数は数字だけを大きくする。 */
export function PhotoCaption({ title, count, period, bottom, shaded = true, fixedSize = false }: Props) {
  const { space } = useTextScale();
  const scaling = { allowFontScaling: !fixedSize };
  const parts = splitNumbers(count);
  return (
    <View style={[styles.caption, shaded && styles.shade, { paddingBottom: bottom, gap: fixedSize ? 6 : space(6) }]}>
      <Text {...scaling} numberOfLines={fixedSize ? 3 : undefined} accessibilityRole="header" style={[styles.text, styles.title]}>{title}</Text>
      <Text
        {...scaling}
        accessibilityLabel={count}
        adjustsFontSizeToFit
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={[styles.text, styles.unit]}
      >
        {/* 「今日」のように数字がなければ、全体を大きくする。 */}
        {parts.length === 1 ? <Text style={styles.word}>{count}</Text> : parts.map((part, i) => (
          <Text key={i} style={part.isNumber && styles.number}>{part.text}</Text>
        ))}
      </Text>
      <Text {...scaling} style={[styles.text, styles.period]}>{period}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: {
    paddingTop: 96, paddingHorizontal: 20,
  },
  shade: {
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.55) 96px, rgba(0, 0, 0, 0.7))',
  },
  text: { color: '#ffffff', textShadowColor: 'rgba(0, 0, 0, 0.5)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  title: { fontSize: 13 },
  period: { fontSize: 11, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 12 },
  number: { fontSize: 54, fontWeight: '300' },
  word: { fontSize: 40, fontWeight: '300' },
});
