import { PixelRatio, StyleSheet, View } from 'react-native';

import { moonShape } from '../domain/date/index.ts';

/** 月相を1色で描く。光っている部分を塗り、残りは輪郭だけにする。 */
export function MoonGlyph({ age, size, color }: { age: number; size: number; color: string }) {
  // 横線の間に隙間が出ないよう、画面の1画素の高さで描く。
  const rows = Math.round(size * PixelRatio.get());
  const height = size / rows;
  return (
    <View accessible={false} style={{ width: size, height: size }}>
      {moonShape(age, rows).map(({ left, width }, i) => (
        <View key={i} style={{ position: 'absolute', top: i * height, height, left: left * size, width: width * size, backgroundColor: color }} />
      ))}
      <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, borderWidth: 1, borderColor: color }]} />
    </View>
  );
}
