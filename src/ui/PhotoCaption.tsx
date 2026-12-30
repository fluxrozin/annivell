import { StyleSheet, Text, View } from 'react-native';

import { useTextScale } from './useTextScale.ts';

/** これより長い日数は、小さめの文字で2行まで使う。 */
const LONG_COUNT = 8;

export type Caption = Readonly<{ count: string; period: string; title: string }>;

type Props = Caption & Readonly<{
  /** 文字の下の余白 */
  bottom: number;
  /** 文字サイズの設定によらず、同じ大きさにするか */
  fixedSize?: boolean;
}>;

/** 写真に重ねる日数・期間・題名。明るい写真でも読めるよう、後ろを暗くする。 */
export function PhotoCaption({ count, period, title, bottom, fixedSize = false }: Props) {
  const { space } = useTextScale();
  const long = count.length > LONG_COUNT;
  const scaling = { allowFontScaling: !fixedSize };
  return (
    <View style={[styles.caption, { paddingBottom: bottom, gap: fixedSize ? 8 : space(8) }]}>
      <Text
        {...scaling}
        adjustsFontSizeToFit
        numberOfLines={long ? 2 : 1}
        maxFontSizeMultiplier={1.3}
        style={[styles.text, styles.count, long && styles.longCount]}
      >
        {count}
      </Text>
      <Text {...scaling} style={[styles.text, styles.period]}>{period}</Text>
      <Text {...scaling} numberOfLines={fixedSize ? 3 : undefined} accessibilityRole="header" style={[styles.text, styles.title]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: {
    paddingTop: 96, paddingHorizontal: 20,
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.55) 96px, rgba(0, 0, 0, 0.7))',
  },
  text: { color: '#ffffff', textShadowColor: 'rgba(0, 0, 0, 0.5)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  count: { fontSize: 56, fontWeight: '600', fontVariant: ['tabular-nums'] },
  longCount: { fontSize: 38 },
  period: { fontSize: 15, fontVariant: ['tabular-nums'] },
  title: { fontSize: 22, fontWeight: '700' },
});
