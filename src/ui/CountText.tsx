import { StyleSheet, Text } from 'react-native';

import { splitNumbers } from './anniversaryText.ts';

type Props = Readonly<{
  /** 「あと123日」「11年40日」など */
  text: string;
  color: string;
  /** 数字の大きさ。「今日」のように数字がなければ、全体をこの大きさにする。 */
  size: number;
  /** 数字以外の大きさ */
  unitSize: number;
}>;

/** もともと大きいので、拡大は1.5倍までに抑える。 */
const MAX_SCALE = 1.5;

/** 詳細の画面に大きく出す日数。数字だけを大きくする。 */
export function CountText({ text, color, size, unitSize }: Props) {
  const parts = splitNumbers(text);
  const hasNumber = parts.some((part) => part.isNumber);
  return (
    <Text
      accessibilityLabel={text}
      maxFontSizeMultiplier={MAX_SCALE}
      style={[styles.text, { color, fontSize: hasNumber ? unitSize : size }]}
    >
      {parts.map((part, i) => (
        <Text key={i} maxFontSizeMultiplier={MAX_SCALE} style={part.isNumber && { fontSize: size }}>{part.text}</Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'center' },
});
