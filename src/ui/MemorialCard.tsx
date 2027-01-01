import { StyleSheet, View } from 'react-native';

import { AnniversaryBackdrop, hasPhoto, type BackdropSource } from './AnniversaryBackdrop.tsx';
import type { ImageProps } from './ImageShare.tsx';
import { PhotoCaption, type Caption } from './PhotoCaption.tsx';

/** 共有する記念画像。 */
export function MemorialCard({ source, caption, width, height, ref, onReady, onError }: ImageProps & Readonly<{ source: BackdropSource; caption: Caption }>) {
  return (
    <View ref={ref ?? null} collapsable={false} style={[styles.card, { width, height }]}>
      <View style={StyleSheet.absoluteFill}>
        <AnniversaryBackdrop event={source} width={width} height={height} onReady={onReady} onError={onError} />
      </View>
      <PhotoCaption {...caption} onPhoto={hasPhoto(source)} bottom={32} />
    </View>
  );
}

const styles = StyleSheet.create({ card: { overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: '#000000' } });
