import { StyleSheet, Text, View } from 'react-native';

import { TEXT_SHADE } from '../domain/photo/background.ts';
import { splitNumbers } from './anniversaryText.ts';
import { MoonGlyph } from './MoonGlyph.tsx';

/** 写真の画面での、文字の下の余白。タブバー (83) に隠れないようにする。 */
export const CAPTION_BOTTOM = 83 + 24;

/** 空文字の項目は出さない */
export type Caption = Readonly<{
  title: string;
  count: string;
  period: string;
  /** 記念画像に添える、年齢や和暦などの行 */
  details?: readonly string[];
  moon?: Readonly<{ age: number; name: string }>;
}>;

type Props = Caption & Readonly<{
  /** 文字の下の余白 */
  bottom: number;
  /** 写真の上か。明るい写真でも読めるよう、色の背景より濃く暗くする */
  onPhoto?: boolean;
}>;

/**
 * 写真に重ねる題名・日数・日付。日数は数字だけを大きくする。
 * 写真との釣り合いを保つため、文字サイズの設定によらず同じ大きさにする。大きい文字では詳細の画面で読める。
 */
export function PhotoCaption({ title, count, period, details = [], moon, bottom, onPhoto = true }: Props) {
  const parts = splitNumbers(count);
  return (
    <View style={[styles.caption, onPhoto ? styles.photoShade : styles.colorShade, { paddingBottom: bottom }]}>
      {title !== '' && <Text allowFontScaling={false} numberOfLines={3} accessibilityRole="header" style={[styles.text, styles.title]}>{title}</Text>}
      {count !== '' && <Text
        allowFontScaling={false}
        accessibilityLabel={count}
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[styles.text, styles.unit]}
      >
        {/* 「今日」のように数字がなければ、全体を大きくする。 */}
        {parts.length === 1 ? <Text allowFontScaling={false} style={styles.word}>{count}</Text> : parts.map((part, i) => (
          <Text key={i} allowFontScaling={false} style={part.isNumber && styles.number}>{part.text}</Text>
        ))}
      </Text>}
      {[period, ...details].filter((line) => line !== '').map((line, i) => (
        <Text key={i} allowFontScaling={false} style={[styles.text, styles.period]}>{line}</Text>
      ))}
      {moon && (
        <View style={styles.moon}>
          <MoonGlyph age={moon.age} size={15} color="#ffffff" />
          <Text allowFontScaling={false} style={[styles.text, styles.period]}>{moon.name}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { paddingTop: 96, paddingHorizontal: 20, gap: 4 },
  photoShade: {
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.55) 96px, rgba(0, 0, 0, 0.7))',
  },
  colorShade: { backgroundImage: `linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, ${TEXT_SHADE}) 96px)` },
  text: { color: '#ffffff', textShadowColor: 'rgba(0, 0, 0, 0.5)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  title: { fontSize: 20, fontWeight: '500' },
  period: { fontSize: 15, fontVariant: ['tabular-nums'] },
  moon: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unit: { fontSize: 24 },
  number: { fontSize: 56, fontWeight: '300' },
  word: { fontSize: 48, fontWeight: '300' },
});
