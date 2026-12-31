import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PhotoFraming } from '../domain/photo/framing.ts';
import { FramedPhoto } from './FramedPhoto.tsx';
import type { ImageProps } from './ImageShare.tsx';

export type YearPhoto = Readonly<{ year: number; uri: string; framing: PhotoFraming | null; label: string }>;

const GAP = 2;

/** 2つの年の写真を左右に並べた画像。 */
export function ComparisonCard({ photos, title, width, height, ref, onReady, onError }: ImageProps & Readonly<{
  photos: readonly [YearPhoto, YearPhoto];
  /** 空文字なら出さない */
  title: string;
}>) {
  const loaded = useRef(new Set<number>());
  const half = (width - GAP) / 2;
  const onLoad = (year: number) => {
    loaded.current.add(year);
    if (loaded.current.size === photos.length) onReady?.();
  };
  return (
    <View ref={ref ?? null} collapsable={false} style={[styles.card, { width, height }]}>
      {photos.map(({ year, uri, framing, label }) => (
        <View key={year} style={styles.half}>
          <FramedPhoto uri={uri} framing={framing} width={half} height={height} onLoad={() => onLoad(year)} onError={onError} />
          <View style={styles.shade}><Text allowFontScaling={false} style={[styles.text, styles.label]}>{label}</Text></View>
        </View>
      ))}
      {title !== '' && <View style={styles.header}><Text allowFontScaling={false} numberOfLines={2} style={[styles.text, styles.title]}>{title}</Text></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: GAP, overflow: 'hidden', backgroundColor: '#ffffff' },
  half: { justifyContent: 'flex-end' },
  shade: {
    position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingTop: 40,
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.6))',
  },
  header: {
    position: 'absolute', left: 0, right: 0, top: 0, padding: 12, paddingBottom: 40,
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0))',
  },
  text: { color: '#ffffff', textAlign: 'center' },
  title: { fontSize: 18, fontWeight: '600' },
  label: { fontSize: 16, fontVariant: ['tabular-nums'] },
});
