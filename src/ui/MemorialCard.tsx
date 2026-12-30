import type { Ref } from 'react';
import { Image, StyleSheet, View, type ViewInstance } from 'react-native';

import { PhotoCaption, type Caption } from './PhotoCaption.tsx';

type Props = Readonly<{
  photo: string;
  caption: Caption;
  width: number;
  height: number;
  ref?: Ref<ViewInstance>;
  onLoad?: () => void;
  onError?: () => void;
}>;

/** 共有する記念画像。文字サイズの設定によらず、同じ見た目になる。 */
export function MemorialCard({ photo, caption, width, height, ref, onLoad, onError }: Props) {
  return (
    <View ref={ref ?? null} collapsable={false} style={[styles.card, { width, height }]}>
      <Image
        accessible={false} source={{ uri: photo }} resizeMode="cover" style={StyleSheet.absoluteFill}
        onLoad={() => onLoad?.()} onError={() => onError?.()}
      />
      <PhotoCaption {...caption} fixedSize bottom={32} />
    </View>
  );
}

const styles = StyleSheet.create({ card: { overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: '#000000' } });
