import type { Ref } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';

import type { Anniversary } from '../domain/anniversaries/index.ts';
import { AnniversaryBackdrop, hasPhoto } from './AnniversaryBackdrop.tsx';
import { PhotoCaption, type Caption } from './PhotoCaption.tsx';

type Props = Readonly<{
  event: Anniversary;
  caption: Caption;
  width: number;
  height: number;
  ref?: Ref<ViewInstance>;
  onReady?: () => void;
  onError?: () => void;
}>;

/** 共有する記念画像。文字サイズの設定によらず、同じ見た目になる。 */
export function MemorialCard({ event, caption, width, height, ref, onReady, onError }: Props) {
  return (
    <View ref={ref ?? null} collapsable={false} style={[styles.card, { width, height }]}>
      <View style={StyleSheet.absoluteFill}>
        <AnniversaryBackdrop event={event} width={width} height={height} onReady={onReady} onError={onError} />
      </View>
      <PhotoCaption {...caption} shaded={hasPhoto(event)} fixedSize bottom={32} />
    </View>
  );
}

const styles = StyleSheet.create({ card: { overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: '#000000' } });
